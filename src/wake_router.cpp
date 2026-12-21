#include "wake_router.h"

#include <ctime>

#include "signal_negotiation.h"

namespace {
bool Device(const std::string& value) {
  return value.size() == 9 && value.find_first_not_of("0123456789") == value.npos;
}
bool Hex(const std::string& value, size_t size) {
  return value.size() == size && value.find_first_not_of("0123456789abcdefABCDEF") == value.npos;
}
}  // namespace

bool WakeRouter::Process(TransmissionManager& users, Hdl handle, const Json& j, const Send& send) {
  const auto type = j.at("type").get<std::string>();
  const auto id = users.GetUserId(handle);
  const bool verified = users.GetVerifiedDeviceId(handle) == id;
  if (!Device(id) || users.GetWsHandle(id).lock() != handle.lock() ||
      (!verified && type != "wake_device"))
    return false;
  const auto now = Clock::now();
  auto& session = sessions_[handle];
  if (type == "wake_routes") {
    const auto& routes = j.at("routes");
    if (!routes.is_array() || routes.size() > 64 || now < session.next_update) return false;
    session.next_update = now + std::chrono::seconds(1);
    decltype(session.routes) allowed;
    for (const auto& entry : routes) {
      const auto target = entry.at("target").get<std::string>();
      const auto controller = entry.at("controller").get<std::string>();
      if (!Device(target) || !Device(controller) || target == id || controller == id ||
          controller == target)
        return false;
      const auto key = entry.value("public_key", "");
      if ((!key.empty() && !Hex(key, 64)) ||
          !allowed.emplace(std::make_pair(target, controller), key).second)
        return false;
    }
    session.routes = std::move(allowed);
    session.lease = now + std::chrono::seconds(90);
    return true;
  }
  const auto request = j.at("request_id").get<std::string>();
  if (!Hex(request, 64)) return false;
  const auto reply = [&](Hdl to, const std::string& status) {
    send(to, {{"type", "wake_device_result"}, {"request_id", request}, {"status", status}});
  };
  if (type == "wake_device_result") {
    const auto controller = j.at("controller").get<std::string>();
    if (!Device(controller)) return false;
    const auto to = users.GetWsHandle(controller);
    auto found = sessions_.find(to);
    if (found == sessions_.end()) return false;
    auto& pending = found->second;
    if (pending.request != request || pending.proxy.lock() != handle.lock() || now >= pending.deadline)
      return false;
    pending.request.clear();
    reply(to, j.at("status") == "packet_sent" ? "packet_sent" : "failed");
    return true;
  }
  if (type != "wake_device" || now < session.next_request) return false;
  session.next_request = now + std::chrono::seconds(2);
  const auto proxy = j.at("proxy").get<std::string>();
  const auto target = j.at("target").get<std::string>();
  const auto signature = j.at("signature").get<std::string>();
  const auto expires = j.at("expires_at").get<int64_t>();
  const auto wall = std::time(nullptr);
  if (!Device(proxy) || !Device(target) || !Hex(signature, 128) ||
      !j.at("expires_at").is_number_integer() || expires < wall || expires > wall + 60 ||
      (session.request == request && now < session.deadline))
    return false;
  const auto to = users.GetWsHandle(proxy);
  const auto found = sessions_.find(to);
  if (found == sessions_.end() || now >= found->second.lease ||
      !found->second.routes.count({target, id}) || users.GetVerifiedDeviceId(to) != proxy) {
    reply(handle, "unavailable");
    return true;
  }
  // Mobile primary sessions use password login. Require a signature under
  // the pairing key pinned by the authenticated relay before forwarding.
  const auto& key = found->second.routes.at({target, id});
  const auto transcript = Json::array({"crossdesk.wake.v1", id, proxy, target, request, expires}).dump();
  if (key.empty() ? !verified : !SignalNegotiation::VerifyDeviceSignature(key, transcript, signature)) {
    reply(handle, "unavailable");
    return true;
  }
  session.proxy = to;
  session.request = request;
  session.deadline = now + std::chrono::seconds(15);
  send(to, {{"type", "wake_device_dispatch"},
            {"controller", id},
            {"target", target},
            {"proxy", proxy},
            {"request_id", request},
            {"expires_at", expires},
            {"signature", signature}});
  return true;
}
