#include "runtime_settings.h"

#include <openssl/sha.h>

#include <cstdlib>
#include <stdexcept>

#include "device_auth_limiter.h"

namespace {
using Json = nlohmann::json;
struct Field {
  const char* key;
  const char* group;
  const char* env;
  int fallback, minimum, maximum;
};

const Field fields[] = {
  {"max_handshakes", "admission", "CROSSDESK_MAX_HANDSHAKES", 128, 1, 4096},
  {"source_handshake_concurrency", "admission", "CROSSDESK_HANDSHAKE_SOURCE_CONCURRENCY", 16, 1, 4096},
  {"source_handshakes_per_minute", "admission", "CROSSDESK_HANDSHAKE_SOURCE_PER_MINUTE", 120, 20, 60000},
  {"announcement_interval_ms", "announcements", "CROSSDESK_ANNOUNCEMENT_INTERVAL_MS", 250, 10, 60000},
  {"auth_queue_capacity", "authentication", "CROSSDESK_AUTH_QUEUE_CAPACITY", 4096, 1, 16384},
  {"auth_source_capacity", "authentication", "CROSSDESK_AUTH_SOURCE_CAPACITY", 256, 1, 4096},
  {"auth_source_per_minute", "authentication", "CROSSDESK_AUTH_SOURCE_PER_MINUTE", 60, 1, 6000},
  {"auth_timeout_seconds", "authentication", "CROSSDESK_AUTH_TIMEOUT_SECONDS", 600, 15, 900},
  {"log_days", "retention", "CROSSDESK_LOG_RETENTION_DAYS", 185, 1, 3650},
  {"offline_days", "retention", "CROSSDESK_OFFLINE_RETENTION_DAYS", 180, 1, 3650},
  {"interval_seconds", "retention", "CROSSDESK_RETENTION_INTERVAL_SECONDS", 3600, 60, 86400},
  {"turn_ttl_seconds", "ice", "COTURN_CREDENTIAL_TTL_SECONDS", 3600, 60, 86400},
  {"source_failures", "risk", "CROSSDESK_RISK_SOURCE_FAILURES", DeviceAuthLimiter::kSourceFailures, 1, 1000},
  {"pair_failures", "risk", "CROSSDESK_RISK_PAIR_FAILURES", DeviceAuthLimiter::kTargetFailures, 1, 1000},
  {"initial_cooldown_seconds", "risk", "CROSSDESK_RISK_INITIAL_COOLDOWN_SECONDS", DeviceAuthLimiter::kInitialBackoff.count(), 1, 86400},
  {"max_cooldown_seconds", "risk", "CROSSDESK_RISK_MAX_COOLDOWN_SECONDS", DeviceAuthLimiter::kMaxBackoff.count(), 1, 86400},
  {"admin_session_hours", "session", "CROSSDESK_ADMIN_SESSION_HOURS", 8, 1, 168},
};

std::string Env(const char* name) {
  const auto* value = std::getenv(name);
  return value ? value : "";
}

int ReadNumber(const char* name, int fallback, int low, int high, bool& configured) {
  const auto raw = Env(name);
  char* end = nullptr;
  const long value = std::strtol(raw.c_str(), &end, 10);
  configured = !raw.empty() && *end == '\0' && value >= low && value <= high;
  return configured ? static_cast<int>(value) : fallback;
}

// A compact compare-and-swap token keeps large ICE lists out of the POST body twice.
std::string Revision(const Json& fields) {
  const auto data = fields.dump();
  unsigned char digest[SHA256_DIGEST_LENGTH];
  SHA256(reinterpret_cast<const unsigned char*>(data.data()), data.size(), digest);
  const char hex[] = "0123456789abcdef";
  std::string revision;
  for (const auto byte : digest) {
    revision += hex[byte >> 4];
    revision += hex[byte & 15];
  }
  return revision;
}
}  // namespace

RuntimeSettings::RuntimeSettings(DeviceDBManager& db, const RetentionPolicy& retention) : db_(db) {
  defaults_ = {{"offline_days", retention.offline_days}, {"log_days", retention.log_days},
               {"interval_seconds", retention.interval_seconds}};
  for (const auto& f : fields) {
    bool configured;
    if (defaults_.contains(f.key)) configured = !Env(f.env).empty();
    else defaults_[f.key] = ReadNumber(f.env, f.fallback, f.minimum, f.maximum, configured);
    sources_[f.key] = configured ? "environment" : "builtin";
  }
  const auto raw = Env("CROSSDESK_ICE_SERVERS");
  auto servers = Json::array();
  auto host = Env("COTURN_PUBLIC_HOST");
  if (host.empty()) host = Env("EXTERNAL_IP");
  default_turn_secret_ = Env("COTURN_AUTH_SECRET");
  if (!raw.empty()) {
    servers = Json::parse(raw, nullptr, false);
  } else if (!host.empty()) {
    if (host.find(':') != std::string::npos && host.front() != '[') host = "[" + host + "]";
    bool configured;
    const auto endpoint = host + ":" + std::to_string(ReadNumber("COTURN_PORT", 3478, 1, 65535, configured));
    servers.push_back({{"urls", {"stun:" + endpoint}}});
    if (!default_turn_secret_.empty())
      servers.push_back({{"urls", {"turn:" + endpoint + "?transport=udp", "turn:" + endpoint + "?transport=tcp"}}});
  }
  deployment_ice_ = std::make_shared<IceServerConfigIssuer>(servers, default_turn_secret_,
                                                            defaults_.at("turn_ttl_seconds").get<int>());
  defaults_["ice_servers"] = deployment_ice_->PublicServers();
  sources_["ice_servers"] = !raw.empty() || !host.empty() ? "environment" : "builtin";
  const auto raw_access = Env("CROSSDESK_ACCESS_PUBLIC_KEYS");
  deployment_access_ = ServerAccessConfig::FromEnvironment(raw_access);
  defaults_["access_public_keys"] = deployment_access_->ToJson();
  sources_["access_public_keys"] = !raw_access.empty() ? "environment" : "builtin";
  current_ = Build(db.ReadRuntimeOverrides());
}

std::shared_ptr<const RuntimeSettings::State> RuntimeSettings::Build(const Json& overrides) const {
  if (!overrides.is_object()) throw std::invalid_argument("invalid_settings");
  auto state = std::make_shared<State>();
  state->overrides = overrides;
  state->values = defaults_;
  for (const auto& [key, value] : overrides.items()) {
    if (!defaults_.contains(key)) throw std::invalid_argument("invalid_settings");
    state->values[key] = value;
  }
  const auto& v = state->values;
  auto describe = [&](const char* group, const char* key) -> Json& {
    auto& item = state->groups[group]["fields"][key];
    item = {{"value", v.at(key)}, {"default", defaults_.at(key)},
            {"source", overrides.contains(key) ? Json("override") : sources_.at(key)}};
    return item;
  };
  for (const auto& f : fields) {
    const auto& value = v.at(f.key);
    if (!value.is_number_integer() || value < f.minimum || value > f.maximum)
      throw std::invalid_argument("invalid_settings");
    auto& item = describe(f.group, f.key);
    item["min"] = f.minimum;
    item["max"] = f.maximum;
  }
  if (v.at("initial_cooldown_seconds") > v.at("max_cooldown_seconds"))
    throw std::invalid_argument("invalid_cooldown");
  const auto previous = Current();
  if (!overrides.contains("ice_servers") && !overrides.contains("turn_ttl_seconds")) {
    state->issuer = deployment_ice_;
  } else if (previous && previous->values.at("ice_servers") == v.at("ice_servers") &&
             previous->values.at("turn_ttl_seconds") == v.at("turn_ttl_seconds")) {
    state->issuer = previous->issuer;
  } else {
    state->issuer = std::make_shared<IceServerConfigIssuer>(
        v.at("ice_servers"), default_turn_secret_, v.at("turn_ttl_seconds").get<int>(), deployment_ice_.get());
  }
  state->values["ice_servers"] = state->issuer->PublicServers();
  if (overrides.contains("ice_servers")) state->overrides["ice_servers"] = v.at("ice_servers");
  describe("ice", "ice_servers");
  if (!overrides.contains("access_public_keys")) {
    state->access_config = deployment_access_;
  } else if (previous &&
             previous->values.at("access_public_keys") == v.at("access_public_keys")) {
    state->access_config = previous->access_config;
  } else {
    state->access_config = ServerAccessConfig::FromJson(v.at("access_public_keys"));
  }
  state->values["access_public_keys"] = state->access_config->ToJson();
  if (overrides.contains("access_public_keys"))
    state->overrides["access_public_keys"] = state->values["access_public_keys"];
  describe("access", "access_public_keys");
  state->retention = {v.at("log_days"), v.at("offline_days"), v.at("interval_seconds")};
  for (auto& group : state->groups)
    group["revision"] = Revision(group.at("fields"));
  return state;
}

std::pair<int, RuntimeSettings::Json> RuntimeSettings::Update(const Json& request, const Apply& apply) {
  const auto previous = Current();
  if (!request.is_object() || !request.contains("group") || !request.at("group").is_string() ||
      !request.contains("values") || !request.at("values").is_object() ||
      request.at("values").empty() || !request.contains("expected"))
    return {400, {{"error", "invalid_settings"}}};
  const auto group = request.at("group").get<std::string>();
  if (!previous->groups.contains(group)) return {400, {{"error", "invalid_settings"}}};
  const auto& current_group = previous->groups.at(group);
  if (request.at("expected") != current_group.at("revision"))
    return {409, {{"error", "stale_settings"}}};
  auto overrides = previous->overrides;
  for (const auto& [key, value] : request.at("values").items()) {
    if (!current_group.at("fields").contains(key)) return {400, {{"error", "invalid_settings"}}};
    if (value.is_null()) overrides.erase(key);
    else overrides[key] = value;
  }
  std::shared_ptr<const State> next;
  try {
    next = Build(overrides);
  } catch (const std::invalid_argument& error) {
    return {400, {{"error", group == "ice" ? "invalid_ice" : error.what()}}};
  } catch (const Json::exception&) {
    return {400, {{"error", "invalid_settings"}}};
  }
  if (next->retention.offline_days < previous->retention.offline_days &&
      (!request.contains("confirmed_offline_days") ||
       request.at("confirmed_offline_days") != next->retention.offline_days))
    return {409, {{"error", "retention_confirmation_required"}}};
  if (!db_.WriteRuntimeOverrides(next->overrides)) return {503, {{"error", "settings_unavailable"}}};
  apply(group, *next);
  std::atomic_store(&current_, next);
  return {200, next->groups.at(group)};
}
