/*
 * @Author: DI JUNKUN
 * @Date: 2026-11-25
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _SESSION_ROUTES_H_
#define _SESSION_ROUTES_H_

#include <array>
#include <cstdint>
#include <map>
#include <mutex>
#include <string>
#include <utility>

class SessionRoutes {
 public:
  struct Counts {
    int64_t total = 0, initial_direct = 0, initial_relay = 0, relay_to_direct = 0;
    bool operator==(const Counts& other) const {
      return total == other.total && initial_direct == other.initial_direct &&
             initial_relay == other.initial_relay && relay_to_direct == other.relay_to_direct;
    }
  };
  using CountsByKind = std::map<std::string, Counts>;
  using DailyCounts = std::map<int64_t, CountsByKind>;
  static constexpr int64_t kDay = 86400;
  static constexpr int64_t kRetentionDays = 90;
  static int64_t DayStart(int64_t now) {
    constexpr int64_t offset = 8 * 3600;
    return (now + offset) / kDay * kDay - offset;
  }

  // A restored generation is live for display only. Its previous reporting
  // endpoint and first route cannot be inferred from a replayed observation.
  void Begin(const std::string& transmission, const std::string& guest,
             const std::string& host, const std::string& generation,
             int64_t start_day = 0, const std::string& kind = {}) {
    std::lock_guard<std::mutex> lock(mutex_);
    auto& session = sessions_[{transmission, guest}];
    if (session.generation == generation) return;
    session = {host, generation, kind, start_day};
    if (start_day) daily_[start_day].Increment(kind, &Counts::total);
  }

  std::string Generation(const std::string& transmission,
                         const std::string& guest) const {
    std::lock_guard<std::mutex> lock(mutex_);
    auto it = sessions_.find({transmission, guest});
    return it == sessions_.end() ? std::string{} : it->second.generation;
  }

  void End(const std::string& transmission, const std::string& guest) {
    std::lock_guard<std::mutex> lock(mutex_);
    sessions_.erase({transmission, guest});
  }

  void Report(const std::string& transmission, const std::string& reporter,
              const std::string& peer, const std::string& generation,
              const std::string& route) {
    if (generation.size() != 32 || (route != "direct" && route != "relay")) return;
    std::lock_guard<std::mutex> lock(mutex_);
    auto as_host = sessions_.find({transmission, peer});
    if (as_host != sessions_.end() && as_host->second.host == reporter &&
        as_host->second.generation == generation) {
      Observe(as_host->second, true, route);
      return;
    }
    auto as_guest = sessions_.find({transmission, reporter});
    if (as_guest != sessions_.end() && as_guest->second.host == peer &&
        as_guest->second.generation == generation) {
      Observe(as_guest->second, false, route);
    }
  }

  std::string Get(const std::string& transmission, const std::string& guest,
                  const std::string& generation) const {
    std::lock_guard<std::mutex> lock(mutex_);
    auto it = sessions_.find({transmission, guest});
    if (it == sessions_.end() || it->second.generation != generation) {
      return "unknown";
    }
    const auto& session = it->second;
    const auto route = session.host_route != Route::Unknown
                           ? session.host_route : session.guest_route;
    if (route == Route::Unknown) return "unknown";
    return route == Route::Direct ? "direct" : "relay";
  }

  struct History {
    int64_t started_at, by_kind_started_at;
    std::array<CountsByKind, 7> days;
  };
  void InitCounts(int64_t started_at, int64_t by_kind_started_at, const DailyCounts& counts);
  void PruneBefore(int64_t oldest_day);
  History RecentCounts(int64_t today) const;
  DailyCounts PendingCounts() const;
  void MarkSaved(const DailyCounts& saved);

 private:
  enum class Route : uint8_t { Unknown, Direct, Relay };
  enum class Tracking : uint8_t { FirstReport, HostRelay, GuestRelay, Done };
  struct Session {
    std::string host, generation, kind;
    int64_t start_day = 0;
    Route host_route = Route::Unknown, guest_route = Route::Unknown;
    Tracking tracking = Tracking::FirstReport;
  };
  struct Day {
    CountsByKind counts;
    bool dirty = false;
    void Increment(const std::string& kind, int64_t Counts::*field) {
      ++(counts["all"].*field);
      if (kind == "pc" || kind == "mobile" || kind == "web") ++(counts[kind].*field);
      dirty = true;
    }
  };
  void Observe(Session& session, bool host, const std::string& route);
  mutable std::mutex mutex_;
  std::map<std::pair<std::string, std::string>, Session> sessions_;
  int64_t started_at_ = 0, by_kind_started_at_ = 0;
  std::map<int64_t, Day> daily_;
};

#endif
