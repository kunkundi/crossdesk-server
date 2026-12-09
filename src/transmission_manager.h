/*
 * @Author: DI JUNKUN
 * @Date: 2025-06-26
 * Copyright (c) 2025 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _TRANSMISSION_MANAGER_H_
#define _TRANSMISSION_MANAGER_H_

#include <atomic>
#include <chrono>
#include <cstddef>
#include <condition_variable>
#include <functional>
#include <map>
#include <mutex>
#include <set>
#include <string>
#include <thread>
#include <vector>
#include <websocketpp/server.hpp>

struct TransmissionSnapshot {
  std::string transmission_id;
  std::string host_id;
  std::vector<std::string> guest_ids;
  size_t participant_count = 0;
  bool active = false;
};

class TransmissionManager {
 public:
  explicit TransmissionManager(bool automatic_expiry = true);
  ~TransmissionManager();

  bool IsTransmissionExist(const std::string& transmission_id);
  bool ReleaseTransmission(const std::string& transmission_id);

  std::string IsHost(const std::string& user_id);
  std::string IsGuest(const std::string& user_id);
  bool IsHostOfTransmission(const std::string& user_id,
                            const std::string& transmission_id);

  std::vector<std::string> GetAllUserIdOfTransmission(
      const std::string& transmission_id);

  std::vector<TransmissionSnapshot> GetTransmissionSnapshots();
  // Apply active_only before counting and pagination to exclude waiting hosts.
  std::vector<TransmissionSnapshot> GetTransmissionSnapshots(
      size_t limit, size_t offset, const std::string& search,
      size_t* filtered_count, bool active_only = false);

  std::string GetHostIdOfTransmission(const std::string& transmission_id);

  bool BindHostToTransmission(const std::string& host_id,
                              const std::string& transmission_id);
  bool BindGuestToTransmission(const std::string& guest_id,
                               const std::string& transmission_id);
  bool BindGuestToTransmission(const std::string& guest_id,
                               const std::string& transmission_id,
                               websocketpp::connection_hdl hdl,
                               const std::function<bool()>& authorize = {});
  bool BindUserToWsHandle(const std::string& user_id,
                          websocketpp::connection_hdl hdl,
                          const std::string& verified_device_id = "");
  void SetRemoteControlSessionCallback(
      std::function<void(const std::string&, const std::string&,
                         const std::string&, bool)>
          callback);
  void SetSessionTimeoutCallback(
      std::function<void(websocketpp::connection_hdl, const std::string&)> callback);

  bool ReleaseGuestFromTransmission(const std::string& guest_id);
  bool ReleaseGuestFromTransmission(const std::string& guest_id,
                                    const std::string& transmission_id);
  bool DisconnectTransmission(const std::string& transmission_id);
  size_t PruneDisconnectedTransmissions();
  std::string ReleaseUserSession(websocketpp::connection_hdl hdl);
  std::string ReleaseUserFromWsHandle(websocketpp::connection_hdl hdl);
  void RemoveWsHandleLastActiveTime(websocketpp::connection_hdl hdl);

  websocketpp::connection_hdl GetWsHandle(const std::string& user_id);
  websocketpp::connection_hdl GetWsHandle(const std::string& user_id,
                                          const std::string& transmission_id);
  bool IsConnectionInTransmission(websocketpp::connection_hdl hdl,
                                  const std::string& transmission_id);
  std::string GetUserId(websocketpp::connection_hdl hdl);
  // Set only after device-key verification, never from a claimed C- alias.
  std::string GetVerifiedDeviceId(websocketpp::connection_hdl hdl);

  int UpdateWsHandleLastActiveTime(websocketpp::connection_hdl hdl);
  void ExpireInactiveSessions(std::chrono::steady_clock::time_point now =
                                 std::chrono::steady_clock::now());
  size_t GetActiveConnectionCount();

 private:
  // Nested mutations collect notifications; the outermost scope unlocks before
  // invoking database/user callbacks. Production mutations run on one worker.
  class StateLock {
   public:
    explicit StateLock(TransmissionManager& owner);
    ~StateLock() noexcept(false);
   private:
    int exceptions_;
    TransmissionManager& owner_;
    std::unique_lock<std::recursive_mutex> lock_;
  };
  void NotifyRemoteControl(const std::string& transmission_id,
                           const std::string& host_id,
                           const std::string& guest_id, bool started);
  void AliveChecker();
  bool ReleaseGuestRooms(const std::string& guest_id, websocketpp::connection_hdl only_handle);
  void EraseGuestRoom(const std::string& guest_id, const std::string& transmission_id);

 private:
  std::map<std::string, std::string> transmission_host_id_list_;
  std::map<std::string, std::vector<std::string>> transmission_guest_id_list_;
  // Reverse membership also covers restored rooms before a transport is bound.
  std::set<std::pair<std::string, std::string>> rooms_by_host_;
  // An empty handle records membership without granting a transport access.
  std::map<std::string, std::map<std::string, websocketpp::connection_hdl>>
      rooms_by_guest_;
  std::map<std::string, websocketpp::connection_hdl> user_id_ws_hdl_list_;
  // Only users with duplicate connections need an alternate route.
  std::map<std::string, std::set<websocketpp::connection_hdl,
                                 std::owner_less<websocketpp::connection_hdl>>>
      alternate_handles_;
  std::map<websocketpp::connection_hdl, std::string,
           std::owner_less<websocketpp::connection_hdl>>
      ws_hdl_user_id_list_;
  std::map<websocketpp::connection_hdl, std::string,
           std::owner_less<websocketpp::connection_hdl>>
      ws_hdl_verified_device_ids_;
  std::map<websocketpp::connection_hdl, std::chrono::steady_clock::time_point,
           std::owner_less<websocketpp::connection_hdl>>
      ws_hdl_last_active_time_map_;
  std::function<void(const std::string&, const std::string&,
                     const std::string&, bool)>
      remote_control_session_callback_;
  std::function<void(websocketpp::connection_hdl, const std::string&)>
      session_timeout_callback_;

  size_t lock_depth_ = 0;
  std::vector<std::function<void()>> pending_notifications_;
  std::thread ws_hdl_alive_checker_;
  std::recursive_mutex ws_hdl_alive_checker_mutex_;
  std::condition_variable_any ws_hdl_alive_checker_cv_;
  std::atomic<bool> exit_alive_checker_{false};
};

#endif
