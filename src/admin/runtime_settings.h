/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-06
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _RUNTIME_SETTINGS_H_
#define _RUNTIME_SETTINGS_H_

#include <functional>
#include <memory>
#include <string>
#include <utility>

#include "device_db_manager.h"
#include "ice_server_config_issuer.h"
#include "retention_policy.h"
#include "server_access_config.h"

// Immutable snapshots are shared by the admin reader and signaling writer.
// Only the signaling writer validates, persists and publishes an update.
class RuntimeSettings {
 public:
  using Json = nlohmann::json;
  struct State {
    Json values, groups, overrides;
    RetentionPolicy retention;
    std::shared_ptr<IceServerConfigIssuer> issuer;
    std::shared_ptr<const ServerAccessConfig> access_config;
  };
  using Apply = std::function<void(const std::string&, const State&)>;
  RuntimeSettings(DeviceDBManager& db, const RetentionPolicy& retention);
  std::shared_ptr<const State> Current() const { return std::atomic_load(&current_); }
  std::pair<int, Json> Update(const Json& request, const Apply& apply);

 private:
  std::shared_ptr<const State> Build(const Json& overrides) const;
  DeviceDBManager& db_;
  Json defaults_, sources_;
  std::string default_turn_secret_;
  std::shared_ptr<IceServerConfigIssuer> deployment_ice_;
  std::shared_ptr<const ServerAccessConfig> deployment_access_;
  std::shared_ptr<const State> current_;
};

#endif
