#include "session_routes.h"

void SessionRoutes::Observe(Session& session, bool host, const std::string& route) {
  const auto selected = route == "direct" ? Route::Direct : Route::Relay;
  auto& current = host ? session.host_route : session.guest_route;
  if (current == selected) return;
  current = selected;

  // Keep live display host-first, but only follow the first reporter for
  // counters. Two peers observing different paths are not a route change.
  const auto relay = host ? Tracking::HostRelay : Tracking::GuestRelay;
  if (!session.start_day ||
      (session.tracking != Tracking::FirstReport && session.tracking != relay))
    return;
  const auto it = daily_.find(session.start_day);
  if (it == daily_.end()) return;  // A session may outlive the retention window.
  auto& day = it->second;
  if (selected == Route::Relay) {
    day.Increment(session.kind, &Counts::initial_relay);
    session.tracking = relay;
  } else {
    day.Increment(session.kind, session.tracking == relay
                                    ? &Counts::relay_to_direct
                                    : &Counts::initial_direct);
    session.tracking = Tracking::Done;
  }
}

void SessionRoutes::InitCounts(int64_t started_at, int64_t by_kind_started_at,
                               const DailyCounts& counts) {
  std::lock_guard<std::mutex> lock(mutex_);
  started_at_ = started_at;
  by_kind_started_at_ = by_kind_started_at;
  daily_.clear();
  for (const auto& [day, entry] : counts) daily_[day] = {entry, false};
}

void SessionRoutes::PruneBefore(int64_t oldest_day) {
  std::lock_guard<std::mutex> lock(mutex_);
  daily_.erase(daily_.begin(), daily_.lower_bound(oldest_day));
}

SessionRoutes::History SessionRoutes::RecentCounts(int64_t today) const {
  std::lock_guard<std::mutex> lock(mutex_);
  History result{started_at_, by_kind_started_at_, {}};
  for (size_t i = 0; i < result.days.size(); ++i) {
    auto it = daily_.find(today - static_cast<int64_t>(i) * kDay);
    if (it != daily_.end()) result.days[i] = it->second.counts;
  }
  return result;
}

SessionRoutes::DailyCounts SessionRoutes::PendingCounts() const {
  DailyCounts pending;
  std::lock_guard<std::mutex> lock(mutex_);
  for (const auto& [day, entry] : daily_)
    if (entry.dirty) pending.emplace(day, entry.counts);
  return pending;
}

void SessionRoutes::MarkSaved(const DailyCounts& saved) {
  // SQLite writes run outside the routes lock. Keep newer observations dirty.
  std::lock_guard<std::mutex> lock(mutex_);
  for (const auto& [day, snapshot] : saved) {
    auto it = daily_.find(day);
    if (it != daily_.end() && it->second.counts == snapshot) it->second.dirty = false;
  }
}
