/*
 * @Author: DI JUNKUN
 * @Date: 2025-06-26
 * Copyright (c) 2025 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _SIGNAL_NEGOTIATION_H_
#define _SIGNAL_NEGOTIATION_H_

#include <deque>
#include <map>
#include <mutex>
#include <set>
#include <nlohmann/json.hpp>
#include <string>
#include <unordered_map>
#include <utility>

#include "device_auth_limiter.h"
#include "device_db_manager.h"
#include "ice_server_config_issuer.h"
#include "transmission_manager.h"
#include "turn_credentials.h"

using nlohmann::json;
class SessionRecovery;
class PowerRouter;

class SignalNegotiation {
 public:
  static bool VerifyDeviceSignature(const std::string& public_key,
                                    const std::string& transcript,
                                    const std::string& signature);
  // Run computation on a credential worker; run its returned continuation on
  // the application worker after checking that the connection is still alive.
  using CredentialWork = std::function<std::function<void()>()>;
  // Admission is invoked only with a reserved execution slot, never on enqueue.
  // Expiry sends the original protocol's failure response for legacy clients.
  using CredentialDispatch = std::function<bool(
      CredentialWork, std::function<int()>, std::function<void()>)>;
  SignalNegotiation(
      std::shared_ptr<TransmissionManager> transmission_manager,
      DeviceDBManager* device_db,
      std::shared_ptr<TurnCredentialIssuer> turn_credential_issuer = nullptr,
      std::shared_ptr<IceServerConfigIssuer> ice_config_issuer = nullptr,
      std::shared_ptr<DeviceAuthLimiter> device_auth_limiter = nullptr,
      size_t source_credential_limit = 60);
  ~SignalNegotiation();

  PowerRouter& Power() { return *power_; }

  using SendLoginFailure = std::function<void(websocketpp::connection_hdl, json, const char*)>;
  void SetSendMsgCallback(
      std::function<void(websocketpp::connection_hdl, json)> send_msg,
      SendLoginFailure send_login_failure = {}) {
    send_msg_ = std::move(send_msg);
    send_login_failure_ = std::move(send_login_failure);
  }

  // Returns true for synchronous success. With a dispatcher, success is
  // reported by on_login after binding, never when work is merely queued.
  bool login_user(websocketpp::connection_hdl hdl, const json& j,
                  const std::string& source_address = "",
                  const CredentialDispatch& dispatch = {},
                  std::function<void()> on_login = {});
  bool leave_transmission(websocketpp::connection_hdl hdl, const json& j);
  bool disconnect_peer(websocketpp::connection_hdl hdl, const json& j);
  bool query_user_id_list(websocketpp::connection_hdl hdl, const json& j,
                          const std::string& source_address = "",
                          const CredentialDispatch& dispatch = {});
  bool join_transmission(websocketpp::connection_hdl hdl, const json& j,
                         const std::string& source_address = "",
                         const CredentialDispatch& dispatch = {});
  void TickJoinDeliveries(const std::function<void(websocketpp::connection_hdl)>& probe);
  void ForgetSignalingHandle(websocketpp::connection_hdl hdl);
  bool FirstFrame(websocketpp::connection_hdl guest, const json& report);
  void LogDeliveryDiagnostics();
  bool JoinReceipt(websocketpp::connection_hdl host, const json& receipt);
  bool offer(websocketpp::connection_hdl hdl, const json& j);
  bool session_route(websocketpp::connection_hdl hdl, const json& j);
  bool answer(websocketpp::connection_hdl hdl, const json& j);
  bool video_update(websocketpp::connection_hdl hdl, const json& j);
  bool new_candidate(websocketpp::connection_hdl hdl, const json& j);
  bool new_candidate_mid(websocketpp::connection_hdl hdl, const json& j);
  bool ManageInvite(websocketpp::connection_hdl hdl, const json& request,
                    const std::string& source, const CredentialDispatch& dispatch);
  bool change_password(websocketpp::connection_hdl hdl, const json& j,
                       const std::string& source_address = "",
                       const CredentialDispatch& dispatch = {});
  bool turn_credentials(websocketpp::connection_hdl hdl, const json& j);
  bool client_info(websocketpp::connection_hdl hdl, const json& j);
  bool revoke_reconnect_credential(websocketpp::connection_hdl hdl);
  void OnTemporaryControllerDisconnect(const std::string& user_id);
  void ForgetPasswordChangeResults(const std::string& device_id);
  void SetIceIssuer(std::shared_ptr<IceServerConfigIssuer> issuer) {
    ice_config_issuer_ = std::move(issuer);
  }
  void SetCredentialRate(size_t limit) { credential_work_limiter_.SetSourceLimit(limit); }
  void SetSessionRecovery(SessionRecovery* recovery) { recovery_ = recovery; }
  std::shared_ptr<DeviceAuthLimiter> AuthLimiter() const { return device_auth_limiter_; }

 private:
  friend class PowerRouter;
  std::unique_ptr<PowerRouter> power_;
  struct PasswordChangeResult {
    std::string password_fingerprint;
    json response;
  };

  bool IsAuthorizedPeerSignal(websocketpp::connection_hdl hdl,
                              const std::string& user_id,
                              const std::string& remote_user_id,
                              const std::string& transmission_id) const;
  bool AddTurnCredentials(json& message, const std::string& user_id) const;
  void AddLoginIceConfig(json& message, const json& request,
                         const std::string& user_id) const;
  void AddConnectionIceConfig(json& message, const std::string& user_id) const;
  void AuthenticateDevice(websocketpp::connection_hdl hdl,
                          const std::string& source_address,
                          const std::string& device_id,
                          const std::string& password, json failure,
                          DeviceAuthLimiter::Operation operation,
                          const CredentialDispatch& dispatch,
                          std::function<void(const std::optional<DeviceDBManager::Invite>&)> on_verified,
                          const std::string& bind_login_key = "",
                          bool temporary = false);
  bool CompleteLogin(websocketpp::connection_hdl hdl, const json& request,
                     const std::string& host_id,
                     const DeviceCredential& credential, bool registration,
                     std::optional<int64_t> reconnect_expires = std::nullopt,
                     const std::string& verified_login_key = "");
  void RegisterDevice(websocketpp::connection_hdl hdl,
                       const std::string& source, const std::string& kind,
                       json failure, const CredentialDispatch& dispatch,
                       std::function<void(const DeviceCredential&, bool)> finish,
                       const std::string& login_public_key = "");
  bool LoginWithKey(websocketpp::connection_hdl hdl, const json& request,
                    const std::string& source, const CredentialDispatch& dispatch,
                    std::function<void()> on_login);
  void RunCredentialWork(websocketpp::connection_hdl hdl,
                         const std::string& source_address, json failure,
                         CredentialWork work,
                         const CredentialDispatch& dispatch);

  std::shared_ptr<TransmissionManager> transmission_manager_;
  DeviceDBManager* device_db_manager_;
  std::shared_ptr<TurnCredentialIssuer> turn_credential_issuer_;
  std::shared_ptr<IceServerConfigIssuer> ice_config_issuer_;
  std::shared_ptr<DeviceAuthLimiter> device_auth_limiter_;
  CredentialWorkLimiter credential_work_limiter_;
  struct LoginChallenge {
    std::string id, public_key, nonce;
    std::chrono::steady_clock::time_point expires;
  };
  // Application-worker owned; challenges belong to connections, never to an ID.
  std::map<websocketpp::connection_hdl, LoginChallenge,
           std::owner_less<websocketpp::connection_hdl>> login_challenges_;
  std::chrono::steady_clock::time_point next_login_challenge_cleanup_{};
  CredentialWorkLimiter key_login_limiter_{DeviceAuthLimiter::Clock::now, 120};
  // Diagnostics are server-owned string literals, separate from the wire reply.
  bool SendFailure(websocketpp::connection_hdl hdl, json reply, const char* diagnostic);
  SendLoginFailure send_login_failure_;
  std::function<void(websocketpp::connection_hdl, json)> send_msg_;
  std::mutex password_change_mutex_;
  std::unordered_map<std::string, PasswordChangeResult>
      password_change_results_;
  std::deque<std::string> password_change_result_order_;
  struct Delivery {
    websocketpp::connection_hdl guest, host;
    std::string request_id, delivery_id;
    std::chrono::steady_clock::time_point started;
    enum class Status { Waiting, Checking, Received, TimedOut };
    Status status = Status::Waiting;
    bool first_frame = false;
  };
  using DeliveryKey = std::pair<std::string, std::string>;  // transmission, guest ID
  std::map<DeliveryKey, Delivery> deliveries_;  // Application worker only.
  // A late retry can arrive after a newer request superseded its delivery.
  struct InviteRequests {
    std::string generation;
    std::set<std::string> admitted;
  };
  std::map<websocketpp::connection_hdl, std::map<std::string, InviteRequests>,
           std::owner_less<websocketpp::connection_hdl>> invite_requests_;
  uint64_t delivery_sequence_ = 0, receipts_ = 0, delivery_timeouts_ = 0, first_frames_ = 0;
  std::vector<int64_t> frame_times_ms_, receipt_times_ms_;
  std::set<websocketpp::connection_hdl, std::owner_less<websocketpp::connection_hdl>> receipt_hosts_;
  void AddLoginCapabilities(websocketpp::connection_hdl hdl, const json& request, json& reply);
  bool AlreadyDelivered(const DeliveryKey& key, websocketpp::connection_hdl guest,
                        const std::string& request_id);
  bool ConfirmDelivery(const DeliveryKey& key, websocketpp::connection_hdl host,
                       const std::string& delivery_id);
  SessionRecovery* recovery_ = nullptr;
};

#endif
