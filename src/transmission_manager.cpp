#include "transmission_manager.h"
#include "controller_identity.h"

#include <algorithm>
#include <chrono>
#include <exception>
#include <limits>
#include <memory>
#include <utility>

#include "log.h"

namespace {

bool HasConnectionOwner(websocketpp::connection_hdl hdl) {
  static const websocketpp::connection_hdl empty_hdl;
  std::owner_less<websocketpp::connection_hdl> less;
  return less(hdl, empty_hdl) || less(empty_hdl, hdl);
}

bool SameConnection(websocketpp::connection_hdl lhs,
                    websocketpp::connection_hdl rhs) {
  if (!HasConnectionOwner(lhs) || !HasConnectionOwner(rhs)) {
    return false;
  }

  std::owner_less<websocketpp::connection_hdl> less;
  return !less(lhs, rhs) && !less(rhs, lhs);
}

bool ContainsText(const std::string& value, const std::string& search) {
  return value.find(search) != std::string::npos;
}

bool TransmissionMatchesSearch(const std::string& transmission_id,
                               const std::string& host_id,
                               const std::vector<std::string>* guest_ids,
                               const std::string& search) {
  if (search.empty()) {
    return true;
  }
  if (ContainsText(transmission_id, search) || ContainsText(host_id, search)) {
    return true;
  }
  if (!guest_ids) {
    return false;
  }
  return std::any_of(guest_ids->begin(), guest_ids->end(),
                     [&search](const std::string& guest_id) {
                       return ContainsText(guest_id, search);
                     });
}

}  // namespace

TransmissionManager::TransmissionManager(bool automatic_expiry) {
  if (automatic_expiry)
    ws_hdl_alive_checker_ = std::thread(&TransmissionManager::AliveChecker, this);
}

TransmissionManager::StateLock::StateLock(TransmissionManager& owner)
    : exceptions_(std::uncaught_exceptions()),
      owner_(owner),
      lock_(owner.ws_hdl_alive_checker_mutex_) {
  ++owner_.lock_depth_;
}

TransmissionManager::StateLock::~StateLock() noexcept(false) {
  if (--owner_.lock_depth_ != 0) return;
  auto callbacks = std::move(owner_.pending_notifications_);
  owner_.pending_notifications_.clear();
  lock_.unlock();
  if (std::uncaught_exceptions() == exceptions_)
    for (auto& callback : callbacks) callback();
}

void TransmissionManager::NotifyRemoteControl(
    const std::string& transmission_id, const std::string& host_id,
    const std::string& guest_id, bool started) {
  auto callback = remote_control_session_callback_;
  if (callback) {
    pending_notifications_.push_back(
        [callback = std::move(callback), transmission_id, host_id, guest_id,
         started] { callback(transmission_id, host_id, guest_id, started); });
  }
}

TransmissionManager::~TransmissionManager() {
  exit_alive_checker_ = true;
  ws_hdl_alive_checker_cv_.notify_all();
  if (ws_hdl_alive_checker_.joinable()) {
    ws_hdl_alive_checker_.join();
  }
}

bool TransmissionManager::IsTransmissionExist(
    const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  return transmission_host_id_list_.count(transmission_id);
}

bool TransmissionManager::ReleaseTransmission(
    const std::string& transmission_id) {
  StateLock lock(*this);
  auto host_it = transmission_host_id_list_.find(transmission_id);
  std::string host_id =
      host_it != transmission_host_id_list_.end() ? host_it->second : "";
  auto guest_it = transmission_guest_id_list_.find(transmission_id);
  if (guest_it != transmission_guest_id_list_.end()) {
    for (const auto& guest_id : guest_it->second) {
      NotifyRemoteControl(transmission_id, host_id, guest_id, false);
      EraseGuestRoom(guest_id, transmission_id);
    }
    transmission_guest_id_list_.erase(guest_it);
  }
  rooms_by_host_.erase({host_id, transmission_id});
  transmission_host_id_list_.erase(transmission_id);
  return true;
}

std::string TransmissionManager::IsHost(const std::string& user_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto it = rooms_by_host_.lower_bound({user_id, {}});
  return it != rooms_by_host_.end() && it->first == user_id ? it->second : "";
}

std::string TransmissionManager::IsGuest(const std::string& user_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto it = rooms_by_guest_.find(user_id);
  return it != rooms_by_guest_.end() ? it->second.begin()->first : "";
}

bool TransmissionManager::IsHostOfTransmission(
    const std::string& user_id, const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto host_it = transmission_host_id_list_.find(transmission_id);
  if (host_it == transmission_host_id_list_.end()) {
    LOG_WARN("Transmission [{}] does not exist", transmission_id);
    return false;
  }
  return host_it->second == user_id;
}

std::vector<std::string> TransmissionManager::GetAllUserIdOfTransmission(
    const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  std::vector<std::string> result;
  auto host_it = transmission_host_id_list_.find(transmission_id);
  if (host_it != transmission_host_id_list_.end()) {
    result.push_back(host_it->second);
  }
  auto guest_it = transmission_guest_id_list_.find(transmission_id);
  if (guest_it != transmission_guest_id_list_.end()) {
    result.insert(result.end(), guest_it->second.begin(),
                  guest_it->second.end());
  }
  return result;
}

std::vector<TransmissionSnapshot> TransmissionManager::GetTransmissionSnapshots() {
  size_t ignored_count = 0;
  return GetTransmissionSnapshots((std::numeric_limits<size_t>::max)(), 0, "",
                                  &ignored_count);
}

std::vector<TransmissionSnapshot> TransmissionManager::GetTransmissionSnapshots(
    size_t limit, size_t offset, const std::string& search,
    size_t* filtered_count, bool active_only) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  std::vector<TransmissionSnapshot> result;
  if (limit > 0) {
    result.reserve((std::min)(limit, transmission_host_id_list_.size()));
  }

  size_t matched_count = 0;
  for (const auto& host_pair : transmission_host_id_list_) {
    auto guest_it = transmission_guest_id_list_.find(host_pair.first);
    const std::vector<std::string>* guest_ids =
        guest_it != transmission_guest_id_list_.end() ? &guest_it->second
                                                      : nullptr;
    const bool active = guest_ids && !guest_ids->empty();
    if (active_only && !active) {
      continue;
    }
    if (!TransmissionMatchesSearch(host_pair.first, host_pair.second,
                                   guest_ids, search)) {
      continue;
    }
    if (matched_count++ < offset) {
      continue;
    }
    if (result.size() >= limit) {
      continue;
    }

    TransmissionSnapshot snapshot;
    snapshot.transmission_id = host_pair.first;
    snapshot.host_id = host_pair.second;
    if (guest_ids) {
      snapshot.guest_ids = guest_it->second;
    }
    snapshot.participant_count = 1 + snapshot.guest_ids.size();
    snapshot.active = active;
    result.push_back(snapshot);
  }

  if (filtered_count) {
    *filtered_count = matched_count;
  }
  return result;
}

std::string TransmissionManager::GetHostIdOfTransmission(
    const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto host_it = transmission_host_id_list_.find(transmission_id);
  if (host_it != transmission_host_id_list_.end()) {
    return host_it->second;
  }

  return "";
}

bool TransmissionManager::BindHostToTransmission(
    const std::string& host_id, const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  if (IsTemporaryControllerId(host_id) ||
      IsTemporaryControllerId(transmission_id)) return false;
  if (!transmission_host_id_list_.count(transmission_id)) {
    transmission_host_id_list_[transmission_id] = host_id;
    rooms_by_host_.emplace(host_id, transmission_id);
    LOG_INFO("Bind host [{}] to transmission [{}]", host_id, transmission_id);
    return true;
  }
  LOG_WARN("Transmission [{}] already has host", transmission_id);
  return false;
}

bool TransmissionManager::BindGuestToTransmission(
    const std::string& guest_id, const std::string& transmission_id) {
  StateLock lock(*this);
  if (guest_id.empty() || transmission_id.empty()) {
    return false;
  }
  auto host_it = transmission_host_id_list_.find(transmission_id);
  if (host_it == transmission_host_id_list_.end()) {
    LOG_WARN("Transmission [{}] does not exist", transmission_id);
    return false;
  }
  if (host_it->second == guest_id) {
    return false;
  }

  auto& guests = transmission_guest_id_list_[transmission_id];
  if (std::find(guests.begin(), guests.end(), guest_id) != guests.end()) {
    return false;
  }
  guests.push_back(guest_id);
  rooms_by_guest_[guest_id].try_emplace(transmission_id);
  NotifyRemoteControl(transmission_id, host_it->second, guest_id, true);
  LOG_INFO("Bind guest [{}] to transmission [{}]", guest_id, transmission_id);
  return true;
}

bool TransmissionManager::BindUserToWsHandle(const std::string& user_id,
                                             websocketpp::connection_hdl hdl,
                                             const std::string& verified_device_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  if (user_id.empty() || hdl.expired()) {
    return false;
  }
  auto existing = ws_hdl_user_id_list_.find(hdl);
  if (existing != ws_hdl_user_id_list_.end() && existing->second != user_id)
    return false;  // A socket must not orphan its previous identity.
  auto [route, inserted] = user_id_ws_hdl_list_.try_emplace(user_id, hdl);
  if (!inserted && !SameConnection(route->second, hdl)) {
    auto& alternates = alternate_handles_[user_id];
    if (user_id.rfind("C-", 0) == 0) {
      // A second controller does not replace the original default route.
      alternates.insert(hdl);
    } else {
      alternates.erase(hdl);
      alternates.insert(route->second);
      route->second = hdl;
    }
  }
  ws_hdl_user_id_list_[hdl] = user_id;
  if (!verified_device_id.empty()) ws_hdl_verified_device_ids_[hdl] = verified_device_id;
  UpdateWsHandleLastActiveTime(hdl);
  return true;
}

bool TransmissionManager::BindGuestToTransmission(
    const std::string& guest_id, const std::string& transmission_id,
    websocketpp::connection_hdl hdl, const std::function<bool()>& authorize) {
  StateLock lock(*this);
  const auto connection = hdl.lock();
  if (guest_id.empty() || !connection || GetUserId(hdl) != guest_id ||
      !IsTransmissionExist(transmission_id) ||
      IsHostOfTransmission(guest_id, transmission_id) || (authorize && !authorize())) {
    return false;
  }

  const auto members = GetAllUserIdOfTransmission(transmission_id);
  if (std::find(members.begin(), members.end(), guest_id) == members.end() &&
      !BindGuestToTransmission(guest_id, transmission_id)) {
    return false;
  }
  // Rejoining with the room password transfers its grant, never other rooms.
  rooms_by_guest_.at(guest_id).at(transmission_id) = hdl;
  return true;
}

void TransmissionManager::SetRemoteControlSessionCallback(
    std::function<void(const std::string&, const std::string&,
                       const std::string&, bool)>
        callback) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  remote_control_session_callback_ = std::move(callback);
}

void TransmissionManager::SetSessionTimeoutCallback(
    std::function<void(websocketpp::connection_hdl, const std::string&)> callback) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  session_timeout_callback_ = std::move(callback);
}

bool TransmissionManager::ReleaseGuestFromTransmission(
    const std::string& guest_id) {
  StateLock lock(*this);
  return ReleaseGuestRooms(guest_id, {});
}

bool TransmissionManager::ReleaseGuestRooms(const std::string& guest_id,
                                            websocketpp::connection_hdl only_handle) {
  auto it = rooms_by_guest_.find(guest_id);
  if (it == rooms_by_guest_.end()) return false;
  // Each removal also erases its reverse entry.
  const bool all = !HasConnectionOwner(only_handle);
  std::vector<std::string> rooms;
  for (const auto& [room, handle] : it->second)
    if (all || SameConnection(handle, only_handle)) rooms.push_back(room);
  for (const auto& room : rooms) ReleaseGuestFromTransmission(guest_id, room);
  return !rooms.empty();
}

bool TransmissionManager::ReleaseGuestFromTransmission(
    const std::string& guest_id, const std::string& transmission_id) {
  StateLock lock(*this);
  auto guest_it = transmission_guest_id_list_.find(transmission_id);
  if (guest_it == transmission_guest_id_list_.end()) {
    return false;
  }

  auto& guests = guest_it->second;
  auto remove_begin = std::remove(guests.begin(), guests.end(), guest_id);
  if (remove_begin == guests.end()) {
    return false;
  }

  const auto host_id = GetHostIdOfTransmission(transmission_id);
  NotifyRemoteControl(transmission_id, host_id, guest_id, false);
  guests.erase(remove_begin, guests.end());
  EraseGuestRoom(guest_id, transmission_id);
  if (guests.empty()) {
    transmission_guest_id_list_.erase(guest_it);
  }
  return true;
}

void TransmissionManager::EraseGuestRoom(const std::string& guest_id,
                                         const std::string& transmission_id) {
  auto guest = rooms_by_guest_.find(guest_id);
  guest->second.erase(transmission_id);
  if (guest->second.empty()) rooms_by_guest_.erase(guest);
}

bool TransmissionManager::DisconnectTransmission(
    const std::string& transmission_id) {
  StateLock lock(*this);
  if (!IsTransmissionExist(transmission_id)) {
    return true;
  }
  return ReleaseTransmission(transmission_id);
}

size_t TransmissionManager::PruneDisconnectedTransmissions() {
  StateLock lock(*this);

  std::vector<std::string> disconnected_transmissions;
  for (const auto& host_pair : transmission_host_id_list_) {
    if (!user_id_ws_hdl_list_.count(host_pair.second)) {
      disconnected_transmissions.push_back(host_pair.first);
    }
  }

  size_t pruned_connections = 0;
  for (const auto& transmission_id : disconnected_transmissions) {
    auto guest_it = transmission_guest_id_list_.find(transmission_id);
    if (guest_it != transmission_guest_id_list_.end()) {
      pruned_connections += guest_it->second.size();
    }
    ReleaseTransmission(transmission_id);
  }

  std::vector<std::pair<std::string, std::string>> disconnected_guests;
  for (const auto& [room, guests] : transmission_guest_id_list_) {
    for (const auto& guest_id : guests) {
      const auto& handle = rooms_by_guest_.at(guest_id).at(room);
      const bool connected = HasConnectionOwner(handle)
          ? !handle.expired() && GetUserId(handle) == guest_id
          : user_id_ws_hdl_list_.count(guest_id) != 0;
      if (!connected) disconnected_guests.emplace_back(guest_id, room);
    }
  }
  for (const auto& guest : disconnected_guests) {
    if (ReleaseGuestFromTransmission(guest.first, guest.second)) {
      ++pruned_connections;
    }
  }

  return pruned_connections;
}

std::string TransmissionManager::ReleaseUserSession(
    websocketpp::connection_hdl hdl) {
  StateLock lock(*this);
  std::string user_id = ReleaseUserFromWsHandle(hdl);
  if (user_id.empty()) {
    return "";
  }

  ReleaseGuestRooms(user_id, hdl);
  if (user_id_ws_hdl_list_.count(user_id)) return "";

  if (ReleaseGuestFromTransmission(user_id)) {
    LOG_INFO("Guest [{}] disconnected, releasing it from transmission", user_id);
  }

  std::string transmission_id = IsHost(user_id);
  if (!transmission_id.empty()) {
    LOG_INFO("Host [{}] disconnected, releasing transmission [{}]", user_id,
             transmission_id);
    ReleaseTransmission(transmission_id);
    return user_id;
  }

  return user_id;
}

std::string TransmissionManager::ReleaseUserFromWsHandle(
    websocketpp::connection_hdl hdl) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  ws_hdl_last_active_time_map_.erase(hdl);
  ws_hdl_verified_device_ids_.erase(hdl);
  auto hdl_it = ws_hdl_user_id_list_.find(hdl);
  if (hdl_it == ws_hdl_user_id_list_.end()) {
    return "";
  }

  std::string user_id = hdl_it->second;
  ws_hdl_user_id_list_.erase(hdl_it);

  auto route = user_id_ws_hdl_list_.find(user_id);
  auto alternates = alternate_handles_.find(user_id);
  if (alternates == alternate_handles_.end()) {
    user_id_ws_hdl_list_.erase(route);
  } else {
    auto& handles = alternates->second;
    if (SameConnection(route->second, hdl)) {
      route->second = *handles.begin();
      handles.erase(handles.begin());
    } else {
      handles.erase(hdl);
    }
    if (handles.empty()) alternate_handles_.erase(alternates);
  }
  return user_id;
}

void TransmissionManager::RemoveWsHandleLastActiveTime(
    websocketpp::connection_hdl hdl) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  ws_hdl_last_active_time_map_.erase(hdl);
}

websocketpp::connection_hdl TransmissionManager::GetWsHandle(
    const std::string& user_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto it = user_id_ws_hdl_list_.find(user_id);
  if (it != user_id_ws_hdl_list_.end()) {
    return it->second;
  }

  return websocketpp::connection_hdl();
}

std::string TransmissionManager::GetUserId(websocketpp::connection_hdl hdl) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  auto it = ws_hdl_user_id_list_.find(hdl);
  if (it != ws_hdl_user_id_list_.end()) {
    return it->second;
  }
  return "";
}

std::string TransmissionManager::GetVerifiedDeviceId(websocketpp::connection_hdl hdl) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  const auto it = ws_hdl_verified_device_ids_.find(hdl);
  return it == ws_hdl_verified_device_ids_.end() ? "" : it->second;
}

websocketpp::connection_hdl TransmissionManager::GetWsHandle(
    const std::string& user_id, const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  if (user_id.empty() || transmission_id.empty()) {
    return {};
  }
  const auto host_it = transmission_host_id_list_.find(transmission_id);
  if (host_it == transmission_host_id_list_.end()) {
    return {};
  }
  if (host_it->second == user_id) {
    return GetWsHandle(user_id);
  }

  auto guest = rooms_by_guest_.find(user_id);
  if (guest == rooms_by_guest_.end()) return {};
  auto room = guest->second.find(transmission_id);
  if (room == guest->second.end() || GetUserId(room->second) != user_id)
    return {};
  return room->second;
}

bool TransmissionManager::IsConnectionInTransmission(
    websocketpp::connection_hdl hdl, const std::string& transmission_id) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  return !hdl.expired() &&
         SameConnection(hdl, GetWsHandle(GetUserId(hdl), transmission_id));
}

int TransmissionManager::UpdateWsHandleLastActiveTime(
    websocketpp::connection_hdl hdl) {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  // Only authenticated sessions belong in the presence watchdog. A late
  // heartbeat must not revive a session that has already been released.
  if (ws_hdl_user_id_list_.find(hdl) == ws_hdl_user_id_list_.end()) {
    return -1;
  }
  ws_hdl_last_active_time_map_[hdl] = std::chrono::steady_clock::now();
  return 0;
}

size_t TransmissionManager::GetActiveConnectionCount() {
  std::lock_guard<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
  size_t count = 0;
  for (const auto& host_pair : transmission_host_id_list_) {
    auto guest_it = transmission_guest_id_list_.find(host_pair.first);
    if (guest_it != transmission_guest_id_list_.end()) {
      count += guest_it->second.size();
    }
  }
  return count;
}

void TransmissionManager::AliveChecker() {
  while (!exit_alive_checker_) {
    std::unique_lock<std::recursive_mutex> lock(ws_hdl_alive_checker_mutex_);
    if (ws_hdl_alive_checker_cv_.wait_for(
            lock, std::chrono::seconds(5),
            [this]() { return exit_alive_checker_.load(); })) {
      break;
    }

    lock.unlock();
    ExpireInactiveSessions();
  }
}

void TransmissionManager::ExpireInactiveSessions(
    std::chrono::steady_clock::time_point now) {
  StateLock lock(*this);
  for (auto it = ws_hdl_last_active_time_map_.begin();
       it != ws_hdl_last_active_time_map_.end();) {
    auto hdl = it->first;
    if (hdl.expired() || now - it->second > std::chrono::seconds(30)) {
      it = ws_hdl_last_active_time_map_.erase(it);
      std::string user_id = ReleaseUserSession(hdl);
      if (session_timeout_callback_) {
        // Close every expired connection, including an old connection whose
        // device has another live session. Only the final session logs out.
        auto callback = session_timeout_callback_;
        pending_notifications_.push_back(
            [callback = std::move(callback), hdl, user_id] {
              callback(hdl, user_id);
            });
      }
    } else {
      ++it;
    }
  }
}
