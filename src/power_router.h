/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-22
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _POWER_ROUTER_H_
#define _POWER_ROUTER_H_

#include <chrono>
#include <map>
#include <optional>
#include <set>

#include "signal_negotiation.h"

// Owned by SignalNegotiation. All mutations, including credential completions,
// run on the application worker. No sockets or passwords are retained here.
class PowerRouter {
  using Hdl = websocketpp::connection_hdl;
  using Clock = std::chrono::steady_clock;
  enum class Phase {
    authenticating,
    resolving,
    preparing,
    challenged,
    committed,
    accepted
  };
  struct Route {
    Hdl client, host;
    json intent;
    Clock::time_point deadline;
    Phase phase = Phase::authenticating;
    std::string nonce;
    std::optional<DevicePasswordRecord> verifier;
  };
  struct Observation {
    Hdl client, last_host;
    std::string request, target, target_key;
    Clock::time_point deadline;
    bool reboot;
    bool saw_outage = false;
    std::optional<Clock::time_point> offline_since, online_since;
  };

 public:
  explicit PowerRouter(SignalNegotiation& owner);
  void Login(Hdl handle, const json& request, json& reply);
  void Presence(Hdl handle, const json& request, json& reply) const;
  void Logout(Hdl handle);
  void Tick();
  bool Process(Hdl handle, const json& j, const std::string& address,
               const SignalNegotiation::CredentialDispatch& dispatch);
  void Deny(Hdl handle, const json& failure);

 private:
  bool Current(Hdl handle, const std::string& id, const std::string& key) const;
  bool Live(const Route& route) const;
  void Prepare(const std::string& id);
  void Reject(const std::string& id, const std::string& code, int retry = 0);
  SignalNegotiation& owner_;
  std::string instance_;
  std::set<Hdl, std::owner_less<Hdl>> hosts_;
  std::map<std::string, Route> routes_;
  std::map<std::string, Observation> observations_;
};

#endif
