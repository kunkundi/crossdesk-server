#include "power_router.h"

#include <openssl/rand.h>

#include <algorithm>
#include <utility>

#include "power_protocol.h"

namespace {
using namespace std::chrono_literals;
namespace p = crossdesk::power;
// Reject brief reconnects while Windows is still ending the old session.
constexpr auto kRebootTransition = 5s;
std::string RandomId() {
  unsigned char bytes[32];
  if (RAND_bytes(bytes, sizeof(bytes)) != 1) return {};
  std::string s;
  constexpr char digits[] = "0123456789abcdef";
  for (auto b : bytes) {
    s.push_back(digits[b >> 4]);
    s.push_back(digits[b & 15]);
  }
  return s;
}
bool Same(websocketpp::connection_hdl a, websocketpp::connection_hdl b) {
  return !a.owner_before(b) && !b.owner_before(a);
}
}  // namespace

PowerRouter::PowerRouter(SignalNegotiation& owner)
    : owner_(owner), instance_(RandomId()) {}

void PowerRouter::Login(Hdl h, const json& j, json& reply) {
  if (instance_.empty() || !p::Version(j, "power_v")) return;
  auto id = owner_.transmission_manager_->GetUserId(h);
  if (!p::Device(id) ||
      owner_.transmission_manager_->GetVerifiedDeviceId(h) != id)
    return;
  hosts_.insert(h);
  const auto now = Clock::now();
  for (auto& [_, o] : observations_) {
    if (!o.reboot || o.target != id) continue;
    o.last_host = h;
    // The new system may itself reconnect during startup. Preserve a
    // confirmed outage, but restart the online interval on each login.
    if (o.offline_since && now - *o.offline_since >= kRebootTransition)
      o.saw_outage = true;
    o.offline_since.reset();
    o.online_since = now;
  }
  reply["power_v"] = 1;
  reply["power_instance"] = instance_;
}

void PowerRouter::Presence(Hdl h, const json& j, json& reply) const {
  if (!hosts_.count(h) || !p::Version(j, "power_v") ||
      !p::Hex(p::Field(j, "probe_id")))
    return;
  reply["power_v"] = 1;
  reply["power_instance"] = instance_;
  reply["probe_id"] = j.at("probe_id");
}

bool PowerRouter::Current(Hdl h, const std::string& id,
                          const std::string& key) const {
  auto& users = *owner_.transmission_manager_;
  return !h.expired() && hosts_.count(h) && users.GetUserId(h) == id &&
         users.GetVerifiedDeviceId(h) == id && Same(users.GetWsHandle(id), h) &&
         owner_.device_db_manager_->ReadLoginPublicKey(id) == key;
}

bool PowerRouter::Live(const Route& r) const {
  const auto& m = r.intent;
  return Clock::now() < r.deadline &&
         Current(r.client, m.at("source"), m.at("source_key")) &&
         Current(r.host, m.at("target"), m.at("target_key")) && r.verifier &&
         r.verifier == owner_.device_db_manager_->ReadPassword(m.at("target"));
}

void PowerRouter::Reject(const std::string& id, const std::string& code,
                         int retry) {
  auto it = routes_.find(id);
  if (it == routes_.end()) return;
  auto h = it->second.client;
  auto reply = p::Error(it->second.intent.at("request_id"), code, retry);
  routes_.erase(it);
  if (hosts_.count(h)) owner_.send_msg_(h, std::move(reply));
}

void PowerRouter::Deny(Hdl h, const json& failure) {
  const auto id = p::Field(failure, "route_id");
  auto it = routes_.find(id);
  if (it == routes_.end() || !Same(it->second.client, h) ||
      it->second.phase != Phase::authenticating)
    return;
  auto code = p::Field(failure, "error_code");
  Reject(id,
         code == "AUTHENTICATION_FAILED"     ? "invalid_credentials"
         : code == "CREDENTIAL_SERVICE_BUSY" ? "busy"
                                             : "rate_limited",
         failure.value("retry_after", 0));
}

void PowerRouter::Prepare(const std::string& id) {
  const auto it = routes_.find(id);
  if (it == routes_.end() || it->second.phase != Phase::authenticating) return;
  auto& r = it->second;
  auto& j = r.intent;
  if (!hosts_.count(r.host))
    return Reject(id, r.host.expired() ? "offline" : "unsupported");
  const bool resolving = j.at("op") == "resolving";
  auto key = owner_.device_db_manager_->ReadLoginPublicKey(j.at("target"));
  if (!key || !p::Hex(*key) || *key == j.at("source_key"))
    return Reject(id, "unavailable");
  if (!resolving && j.at("target_key") != *key)
    return Reject(id, "identity_changed");
  if (resolving) j["target_key"] = *key;
  r.verifier = owner_.device_db_manager_->ReadPassword(j.at("target"));
  if (!Live(r)) return Reject(id, "unavailable");
  if (resolving) {
    r.phase = Phase::resolving;
    owner_.send_msg_(r.client, p::Resolved(j));
    return;
  }
  r.phase = Phase::preparing;
  owner_.send_msg_(r.host, j);
}

void PowerRouter::Logout(Hdl h) {
  if (!hosts_.erase(h)) return;
  for (auto it = routes_.begin(); it != routes_.end();) {
    auto& r = it->second;
    if (Same(r.client, h) || Same(r.host, h))
      it = routes_.erase(it);
    else
      ++it;
  }
  for (auto it = observations_.begin(); it != observations_.end();) {
    if (Same(it->second.client, h))
      it = observations_.erase(it);
    else {
      auto& o = it->second;
      if (Same(o.last_host, h)) {
        o.offline_since = Clock::now();
        o.online_since.reset();
      }
      ++it;
    }
  }
}

void PowerRouter::Tick() {
  const auto now = Clock::now();
  for (auto it = routes_.begin(); it != routes_.end();) {
    if (now >= it->second.deadline) {
      auto id = it++->first;
      Reject(id, "expired");
    } else
      ++it;
  }
  for (auto it = observations_.begin(); it != observations_.end();)
    if (now >= it->second.deadline)
      it = observations_.erase(it);
    else
      ++it;
}

bool PowerRouter::Process(
    Hdl h, const json& j, const std::string& address,
    const SignalNegotiation::CredentialDispatch& dispatch) {
  if (!hosts_.count(h) || !p::Version(j) || p::Field(j, "type") != "power")
    return false;
  auto& users = *owner_.transmission_manager_;
  const auto op = p::Field(j, "op"), req = p::Field(j, "request_id");
  auto id = p::Field(j, "route_id");
  if (!p::Hex(req)) return false;
  if (op == "open" || op == "resolve") {
    if (!p::Initial(j, false) || j.at("channel") != instance_ ||
        !Current(h, j.at("source"), j.at("source_key")))
      return false;
    const auto target = p::Field(j, "target");
    unsigned source_count = 0, target_count = 0;
    for (const auto& [_, r] : routes_) {
      if (Same(r.client, h)) {
        if (r.intent.at("request_id") == req) return false;
        ++source_count;
      }
      if (r.intent.at("target") == target) ++target_count;
    }
    if (routes_.size() >= 1024 || source_count >= 4 || target_count >= 2) {
      owner_.send_msg_(h, p::Error(req, "busy", 1));
      return true;
    }
    if (!SignalNegotiation::VerifyDeviceSignature(
            j.at("source_key"),
            p::Transcript(j, op == "resolve" ? "resolve" : "intent"),
            j.at("intent_sig")))
      return false;
    id = RandomId();
    if (id.empty() || routes_.count(id)) return false;
    auto prepare = j;
    prepare.erase("password");
    prepare["op"] = op == "resolve" ? "resolving" : "prepare";
    prepare["route_id"] = id;
    routes_.emplace(id, Route{h, users.GetWsHandle(target), std::move(prepare),
                              Clock::now() + 15s});
    owner_.AuthenticateDevice(
        h, address, target, j.at("password"), p::Frame("error", req, id),
        DeviceAuthLimiter::Operation::RemoteConnection, dispatch,
        [this, id](const auto&) { Prepare(id); });
    return true;
  }
  if (op == "observe" && p::Exact(j, {"route_id"})) {
    auto it = observations_.find(id);
    if (it == observations_.end()) return false;
    const auto& o = it->second;
    if (!Same(h, o.client) || o.request != req || Clock::now() >= o.deadline)
      return false;
    auto host = users.GetWsHandle(o.target);
    if (o.reboot && o.saw_outage && o.online_since &&
        Clock::now() - *o.online_since >= kRebootTransition &&
        Same(o.last_host, host) && Current(host, o.target, o.target_key)) {
      auto reply = p::Frame("observed", req, id);
      reply["state"] = "online_same_key";
      owner_.send_msg_(h, std::move(reply));
      observations_.erase(it);
    } else if (o.offline_since && host.expired()) {
      auto reply = p::Frame("observed", req, id);
      reply["state"] = "offline";
      owner_.send_msg_(h, std::move(reply));
      if (!o.reboot) observations_.erase(it);
    }
    return true;
  }
  if (op == "cancel" && p::Exact(j, {})) {
    for (const auto& [key, r] : routes_)
      if (Same(r.client, h) && r.intent.at("request_id") == req) {
        id = key;
        break;
      }
  }
  auto it = routes_.find(id);
  if (it == routes_.end()) return false;
  auto& r = it->second;
  const auto& m = r.intent;
  if (m.at("request_id") != req) return false;
  const bool source = Same(h, r.client);
  if (!source && !Same(h, r.host)) return false;
  if (op == "cancel" && source && r.phase < Phase::committed &&
      (p::Exact(j, {}) || p::Exact(j, {"route_id"}))) {
    if (r.phase >= Phase::preparing)
      owner_.send_msg_(r.host, p::Frame("cancel", req, id));
    routes_.erase(it);
    return true;
  }
  if (!Live(r)) {
    Reject(id, "expired");
    return true;
  }
  if (r.phase == Phase::resolving) {
    if (!source) return false;
    auto prepared = m;
    if (!p::Authorize(prepared, j, false) ||
        !SignalNegotiation::VerifyDeviceSignature(
            prepared.at("source_key"), p::Transcript(prepared, "intent"),
            prepared.at("intent_sig")))
      return false;
    r.intent = std::move(prepared);
    r.phase = Phase::preparing;
    owner_.send_msg_(r.host, r.intent);
    return true;
  }
  bool complete = false;
  if (!source && op == "challenge" && r.phase == Phase::preparing &&
      p::Exact(j, {"route_id", "nonce", "host_sig"}) &&
      p::Hex(p::Field(j, "nonce"))) {
    auto nonce = p::Field(j, "nonce");
    if (!SignalNegotiation::VerifyDeviceSignature(
            m.at("target_key"), p::Transcript(m, "challenge", id, nonce),
            j.at("host_sig")))
      return false;
    r.nonce = nonce;
    r.phase = Phase::challenged;
  } else if (source && op == "commit" && r.phase == Phase::challenged &&
             p::Exact(j, {"route_id", "commit_sig"})) {
    if (!SignalNegotiation::VerifyDeviceSignature(
            m.at("source_key"), p::Transcript(m, "commit", id, r.nonce),
            j.at("commit_sig")))
      return false;
    r.phase = Phase::committed;
  } else if (!source && p::ValidStatus(j) && r.phase != Phase::authenticating) {
    const auto status = p::Field(j, "state");
    if (!SignalNegotiation::VerifyDeviceSignature(
            m.at("target_key"),
            p::Transcript(m, "result", id, r.nonce, status, j.at("code")),
            j.at("result_sig")))
      return false;
    if (status == "accepted" && r.phase == Phase::committed)
      r.phase = Phase::accepted;
    else if (status == "rejected" && r.phase < Phase::accepted)
      complete = true;
    else if (r.phase == Phase::accepted && status != "accepted" &&
             status != "rejected") {
      complete = true;
      if (status == "submitted" && observations_.size() < 1024 &&
          std::count_if(observations_.begin(), observations_.end(),
                        [&](const auto& o) {
                          return Same(o.second.client, r.client);
                        }) < 4)
        observations_[id] = {
            r.client,
            r.host,
            req,
            m.at("target"),
            m.at("target_key"),
            Clock::now() + (m.at("action") == "reboot" ? 180s : 60s),
            m.at("action") == "reboot", false, {}, {}};
    } else
      return false;
  } else
    return false;
  owner_.send_msg_(source ? r.host : r.client, j);
  if (complete) routes_.erase(it);
  return true;
}
