/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-21
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _WAKE_ROUTER_H_
#define _WAKE_ROUTER_H_

#include <nlohmann/json.hpp>

#include "transmission_manager.h"

// Application worker only. A route is a short lease on a specific signed-in
// proxy connection. No LAN addresses, MACs or arbitrary payloads are routed.
class WakeRouter {
  using Hdl = websocketpp::connection_hdl;
  using Json = nlohmann::json;
  using Clock = std::chrono::steady_clock;
  using Send = std::function<void(Hdl, Json)>;
  struct Session {
    std::map<std::pair<std::string, std::string>, std::string> routes;
    Clock::time_point lease{}, next_update{}, next_request{};
    Hdl proxy;
    std::string request;
    Clock::time_point deadline{};
  };
  std::map<Hdl, Session, std::owner_less<Hdl>> sessions_;

 public:
  void Logout(Hdl handle) { sessions_.erase(handle); }
  bool Process(TransmissionManager& users, Hdl handle, const Json& message, const Send& send);
};

#endif
