#include "device_db_manager.h"

#include <stdexcept>

#include "log.h"

namespace {
constexpr int64_t kDay = SessionRoutes::kDay;
constexpr const char* kCreateActivity =
    "CREATE TABLE IF NOT EXISTS daily_controller_activity ("
    "day_start INTEGER NOT NULL, device_id TEXT NOT NULL,"
    "kind TEXT NOT NULL CHECK(kind IN ('pc','mobile','web','cli')),"
    "PRIMARY KEY(day_start,device_id));";

int64_t Now() {
  return std::chrono::duration_cast<std::chrono::seconds>(
             std::chrono::system_clock::now().time_since_epoch()).count();
}

int64_t DayStart(int64_t now) {
  return SessionRoutes::DayStart(now);
}

class Statement {
 public:
  Statement(sqlite3* db, const char* sql) : db_(db) {
    if (sqlite3_prepare_v2(db, sql, -1, &stmt_, nullptr) != SQLITE_OK)
      throw std::runtime_error(sqlite3_errmsg(db));
  }
  ~Statement() { sqlite3_finalize(stmt_); }
  void Bind(int index, int64_t value) { sqlite3_bind_int64(stmt_, index, value); }
  void Bind(int index, const std::string& value) {
    sqlite3_bind_text(stmt_, index, value.c_str(), -1, SQLITE_TRANSIENT);
  }
  bool Row() {
    const int rc = sqlite3_step(stmt_);
    if (rc != SQLITE_ROW && rc != SQLITE_DONE)
      throw std::runtime_error(sqlite3_errmsg(db_));
    return rc == SQLITE_ROW;
  }
  void Reset() { sqlite3_reset(stmt_); }
  int64_t Number(int column) { return sqlite3_column_int64(stmt_, column); }
  std::string Text(int column) {
    const auto* text = sqlite3_column_text(stmt_, column);
    return text ? reinterpret_cast<const char*>(text) : "";
  }

 private:
  sqlite3* db_;
  sqlite3_stmt* stmt_ = nullptr;
};

void Exec(sqlite3* db, const char* sql) {
  if (sqlite3_exec(db, sql, nullptr, nullptr, nullptr) != SQLITE_OK)
    throw std::runtime_error(sqlite3_errmsg(db));
}
}  // namespace

void DeviceDBManager::InitDailyControllerActivity() {
  Exec(db_, "BEGIN IMMEDIATE;");
  try {
    Exec(db_,
        "CREATE TABLE IF NOT EXISTS controller_activity_tracking ("
        "id INTEGER PRIMARY KEY CHECK(id=1), started_at INTEGER NOT NULL);");
    Exec(db_, kCreateActivity);
    bool migrate = false;
    {
      Statement schema(db_, "SELECT sql FROM sqlite_master WHERE type='table' "
                            "AND name='daily_controller_activity';");
      migrate = schema.Row() && schema.Text(0).find("'cli'") == std::string::npos;
    }
    // SQLite cannot extend a CHECK constraint in place. Rebuild atomically,
    // retaining the tracking start time and all existing daily counts.
    if (migrate) {
      Exec(db_, "ALTER TABLE daily_controller_activity "
                "RENAME TO daily_controller_activity_legacy;");
      Exec(db_, kCreateActivity);
      Exec(db_, "INSERT INTO daily_controller_activity(day_start,device_id,kind) "
                "SELECT day_start,device_id,kind FROM daily_controller_activity_legacy;"
                "DROP TABLE daily_controller_activity_legacy;");
    }
    Exec(db_,
        "CREATE INDEX IF NOT EXISTS idx_daily_controller_device "
        "ON daily_controller_activity(device_id,day_start);"
        // A persisted row alone is not proof of activity after a restart.
        "UPDATE remote_control_sessions SET activity_confirmed=0;");
    Statement tracking(db_, "INSERT OR IGNORE INTO controller_activity_tracking "
                            "(id,started_at) VALUES (1,?);");
    tracking.Bind(1, Now());
    tracking.Row();
    Exec(db_, "COMMIT;");
  } catch (...) {
    sqlite3_exec(db_, "ROLLBACK;", nullptr, nullptr, nullptr);
    throw;
  }
}

void DeviceDBManager::RecordDailyControllerActivity(
    int64_t now, const std::string& transmission_id, const std::string& guest_id,
    std::string* joined_kind) {
  std::string sql =
      "INSERT INTO daily_controller_activity(day_start,device_id,kind) "
      "SELECT DISTINCT ?1,s.normalized_guest_id,"
      "CASE WHEN s.normalized_guest_id LIKE 'web-%' THEN 'web' "
      "WHEN s.normalized_guest_id LIKE 'cli-%' THEN 'cli' "
      "WHEN lower(p.client_platform) IN ('ios','android') THEN 'mobile' "
      "WHEN coalesce(p.client_platform,'')<>'' THEN 'pc' "
      // Login clears metadata before the client reports its platform. Preserve
      // the last known category across this gap, including at midnight.
      "ELSE coalesce((SELECT a.kind FROM daily_controller_activity a "
      "WHERE a.device_id=s.normalized_guest_id ORDER BY a.day_start DESC LIMIT 1),"
      "'pc') END "
      "FROM remote_control_sessions s LEFT JOIN device_presence p "
      "ON p.device_id=s.normalized_guest_id "
      "WHERE s.activity_confirmed=1 AND s.normalized_guest_id<>'' ";
  if (!transmission_id.empty())
    sql += "AND s.transmission_id=?2 AND s.guest_id=?3 ";
  sql += "ON CONFLICT(day_start,device_id) DO UPDATE SET kind=excluded.kind ";
  // A repeat join needs the controller kind even if today's row is unchanged.
  sql += joined_kind ? "RETURNING kind;" : "WHERE daily_controller_activity.kind<>excluded.kind;";
  Statement record(db_, sql.c_str());
  record.Bind(1, DayStart(now));
  if (!transmission_id.empty()) {
    record.Bind(2, transmission_id);
    record.Bind(3, guest_id);
  }
  while (record.Row()) {
    if (joined_kind) *joined_kind = record.Text(0);
  }
}

void DeviceDBManager::RefreshDailyControllerActivity(int64_t now) {
  const auto today = DayStart(now);
  if (today == activity_day_) return;
  const auto oldest = today - (SessionRoutes::kRetentionDays - 1) * kDay;
  Exec(db_, "BEGIN IMMEDIATE;");
  try {
    RecordDailyControllerActivity(now);
    Statement prune(db_, "DELETE FROM daily_controller_activity WHERE day_start<?;");
    prune.Bind(1, today - kDay);
    prune.Row();
    Statement routes(db_, "DELETE FROM daily_connection_stats WHERE day_start<?;");
    routes.Bind(1, oldest);
    routes.Row();
    Statement by_kind(db_, "DELETE FROM daily_connection_stats_by_kind WHERE day_start<?;");
    by_kind.Bind(1, oldest);
    by_kind.Row();
    Exec(db_, "COMMIT;");
    session_routes_->PruneBefore(oldest);
    activity_day_ = today;
  } catch (...) {
    sqlite3_exec(db_, "ROLLBACK;", nullptr, nullptr, nullptr);
    throw;
  }
}

void DeviceDBManager::UpdateDailyControllerKind(const std::string& device_id,
                                              const std::string& platform) {
  const auto id = device_id.rfind("C-", 0) == 0 ? device_id.substr(2) : device_id;
  Statement update(db_,
      "UPDATE daily_controller_activity SET kind="
      "CASE WHEN device_id LIKE 'web-%' THEN 'web' "
      "WHEN device_id LIKE 'cli-%' THEN 'cli' "
      "WHEN lower(?1) IN ('ios','android') THEN 'mobile' ELSE 'pc' END "
      "WHERE day_start=?2 AND device_id=?3;");
  update.Bind(1, platform);
  update.Bind(2, DayStart(Now()));
  update.Bind(3, id);
  update.Row();
}

nlohmann::json DeviceDBManager::GetDailyControllerStats() {
  std::lock_guard<std::recursive_mutex> lock(db_mutex_);
  const auto today = DayStart(Now());
  // One read snapshot; the reader never inserts records or performs maintenance.
  Statement query(db_,
      "SELECT t.started_at,a.day_start,a.kind,count(a.device_id) "
      "FROM controller_activity_tracking t LEFT JOIN daily_controller_activity a "
      "ON a.day_start IN (?1,?2) WHERE t.id=1 GROUP BY a.day_start,a.kind;");
  query.Bind(1, today);
  query.Bind(2, today - kDay);
  nlohmann::json result = {{"timezone", "Asia/Shanghai"},
                           {"started_at", nullptr},
                           {"today", nullptr}, {"yesterday", nullptr}};
  while (query.Row()) {
    if (result["started_at"].is_null()) {
      const auto started = query.Number(0);
      result["started_at"] = started;
      for (const auto& period : {"today", "yesterday"}) {
        const auto day = today - (std::string(period) == "yesterday" ? kDay : 0);
        if (started < day + kDay)
          result[period] = {{"pc", 0}, {"mobile", 0}, {"web", 0}, {"cli", 0},
                            {"partial", started > day}};
      }
    }
    const auto kind = query.Text(2);
    if (kind.empty()) continue;
    const auto period = query.Number(1) == today ? "today" : "yesterday";
    if (!result[period].is_null()) result[period][kind] = query.Number(3);
  }
  return result;
}

void DeviceDBManager::InitConnectionStats(int64_t now) {
  Exec(db_, "CREATE TABLE IF NOT EXISTS daily_connection_stats ("
            "day_start INTEGER PRIMARY KEY, total INTEGER NOT NULL,"
            "initial_direct INTEGER NOT NULL, initial_relay INTEGER NOT NULL,"
            "relay_to_direct INTEGER NOT NULL);");
  // Older daily totals cannot be attributed to a controller kind.
  Exec(db_, "CREATE TABLE IF NOT EXISTS daily_connection_stats_by_kind ("
            "day_start INTEGER NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('pc','mobile','web')),"
            "total INTEGER NOT NULL, initial_direct INTEGER NOT NULL, initial_relay INTEGER NOT NULL,"
            "relay_to_direct INTEGER NOT NULL, PRIMARY KEY(day_start,kind));");
  Statement start(db_, "UPDATE server_runtime SET "
                       "connection_stats_started_at=coalesce(nullif(connection_stats_started_at,0),?1),"
                       "connection_stats_by_kind_started_at=coalesce(nullif(connection_stats_by_kind_started_at,0),?1) "
                       "WHERE id=1;");
  start.Bind(1, now);
  start.Row();
  Statement tracking(db_, "SELECT connection_stats_started_at,connection_stats_by_kind_started_at "
                          "FROM server_runtime WHERE id=1;");
  if (!tracking.Row()) throw std::runtime_error("Missing connection stats start time");
  Statement query(db_, "SELECT day_start,'all',total,initial_direct,initial_relay,relay_to_direct "
                       "FROM daily_connection_stats WHERE day_start BETWEEN ?1 AND ?2 "
                       "UNION ALL "
                       "SELECT day_start,kind,total,initial_direct,initial_relay,relay_to_direct "
                       "FROM daily_connection_stats_by_kind WHERE day_start BETWEEN ?1 AND ?2;");
  query.Bind(1, DayStart(now) - (SessionRoutes::kRetentionDays - 1) * kDay);
  query.Bind(2, DayStart(now));
  SessionRoutes::DailyCounts counts;
  while (query.Row())
    counts[query.Number(0)][query.Text(1)] = {
        query.Number(2), query.Number(3), query.Number(4), query.Number(5)};
  session_routes_->InitCounts(tracking.Number(0), tracking.Number(1), counts);
}

void DeviceDBManager::FlushConnectionStats() {
  // One writer, absolute totals. Retrying a failed batch is idempotent.
  try {
    const auto pending = session_routes_->PendingCounts();
    if (pending.empty()) return;
    Exec(db_, "BEGIN IMMEDIATE;");
    try {
      Statement save_all(db_,
          "INSERT OR REPLACE INTO daily_connection_stats "
          "(day_start,total,initial_direct,initial_relay,relay_to_direct) "
          "VALUES (?1,?2,?3,?4,?5);");
      Statement save_kind(db_,
          "INSERT OR REPLACE INTO daily_connection_stats_by_kind "
          "(day_start,total,initial_direct,initial_relay,relay_to_direct,kind) "
          "VALUES (?1,?2,?3,?4,?5,?6);");
      for (const auto& [day, by_kind] : pending) {
        for (const auto& [kind, counts] : by_kind) {
          auto& save = kind == "all" ? save_all : save_kind;
          save.Bind(1, day);
          save.Bind(2, counts.total);
          save.Bind(3, counts.initial_direct);
          save.Bind(4, counts.initial_relay);
          save.Bind(5, counts.relay_to_direct);
          if (kind != "all") save.Bind(6, kind);
          save.Row();
          save.Reset();
        }
      }
      Exec(db_, "COMMIT;");
    } catch (...) {
      sqlite3_exec(db_, "ROLLBACK;", nullptr, nullptr, nullptr);
      throw;
    }
    session_routes_->MarkSaved(pending);
  } catch (const std::exception& error) {
    LOG_WARN("Failed to save connection statistics: {}", error.what());
  }
}

nlohmann::json DeviceDBManager::GetConnectionStats() const {
  const auto today = DayStart(Now());
  const auto history = session_routes_->RecentCounts(today);
  if (!history.started_at) return nullptr;
  const auto period = [&](const std::string& kind, int64_t started_at,
                          int first, int last) -> nlohmann::json {
    if (started_at >= today + (1 - first) * kDay) return nullptr;
    SessionRoutes::Counts sum;
    for (int i = first; i <= last; ++i) {
      const auto it = history.days[i].find(kind);
      if (it == history.days[i].end()) continue;
      const auto& day = it->second;
      sum.total += day.total;
      sum.initial_direct += day.initial_direct;
      sum.initial_relay += day.initial_relay;
      sum.relay_to_direct += day.relay_to_direct;
    }
    return {{"total", sum.total}, {"initial_direct", sum.initial_direct},
            {"initial_relay", sum.initial_relay}, {"relay_to_direct", sum.relay_to_direct},
            {"partial", started_at > today - last * kDay}};
  };
  const auto series = [&](const std::string& kind, int64_t started_at) {
    return nlohmann::json{{"started_at", started_at},
                          {"today", period(kind, started_at, 0, 0)},
                          {"yesterday", period(kind, started_at, 1, 1)},
                          {"last_7_days", period(kind, started_at, 0, 6)}};
  };
  auto result = series("all", history.started_at);
  result["timezone"] = "Asia/Shanghai";
  for (const auto* kind : {"pc", "mobile", "web"})
    result["by_kind"][kind] = series(kind, history.by_kind_started_at);
  return result;
}
