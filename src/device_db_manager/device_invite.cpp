#include "device_db_manager.h"

#include <memory>

namespace {
using Statement = std::unique_ptr<sqlite3_stmt, decltype(&sqlite3_finalize)>;

Statement Prepare(sqlite3* db, const char* sql) {
  sqlite3_stmt* stmt = nullptr;
  if (db) sqlite3_prepare_v2(db, sql, -1, &stmt, nullptr);
  return Statement(stmt, sqlite3_finalize);
}

void Bind(sqlite3_stmt* stmt, int index, const std::string& text) {
  sqlite3_bind_text(stmt, index, text.c_str(), -1, SQLITE_TRANSIENT);
}

std::string Text(sqlite3_stmt* stmt, int column) {
  return reinterpret_cast<const char*>(sqlite3_column_text(stmt, column));
}
}  // namespace

bool DeviceDBManager::StoreInvite(const std::string& device, const Invite& invite) {
  std::lock_guard lock(db_mutex_);
  auto stmt = Prepare(db_,
      "INSERT OR REPLACE INTO device_invites(device_id,id,mode,expires_at,salt,hash,remaining_uses) "
      "SELECT device_id,?2,?3,?4,?5,?6,?7 FROM devices WHERE device_id=?1;");
  if (!stmt) return false;
  Bind(stmt.get(), 1, device);
  Bind(stmt.get(), 2, invite.id);
  // Older servers treat this row as single-use if the service is downgraded.
  Bind(stmt.get(), 3, invite.mode == "limited" ? "once" : invite.mode);
  sqlite3_bind_int64(stmt.get(), 4, invite.expires_at);
  Bind(stmt.get(), 5, invite.verifier.salt);
  Bind(stmt.get(), 6, invite.verifier.hash);
  sqlite3_bind_int(stmt.get(), 7, invite.mode == "limited" ? invite.remaining_uses : 0);
  return sqlite3_step(stmt.get()) == SQLITE_DONE && sqlite3_changes(db_) == 1;
}

std::optional<DeviceDBManager::Invite> DeviceDBManager::ReadInvite(const std::string& device) {
  std::lock_guard lock(db_mutex_);
  auto stmt = Prepare(db_, "SELECT id,mode,expires_at,salt,hash,remaining_uses FROM device_invites "
                           "WHERE device_id=? AND expires_at>unixepoch();");
  if (!stmt) return {};
  Bind(stmt.get(), 1, device);
  if (sqlite3_step(stmt.get()) != SQLITE_ROW) return {};
  auto* row = stmt.get();
  auto mode = Text(row, 1);
  int remaining = -1;
  if (mode == "once") {
    remaining = sqlite3_column_int(row, 5);
    if (remaining > 0) mode = "limited";
    else remaining = 1;  // Original single-use record, including pre-migration rows.
  }
  return Invite{Text(row, 0), std::move(mode), sqlite3_column_int64(row, 2),
                {Text(row, 3), Text(row, 4)}, remaining};
}

std::optional<int> DeviceDBManager::UseInvite(const std::string& device, const Invite& invite) {
  std::lock_guard lock(db_mutex_);
  auto stmt = Prepare(db_, invite.remaining_uses > 0
      ? "UPDATE device_invites SET remaining_uses=max(remaining_uses-1,0) "
        "WHERE device_id=? AND id=? AND salt=? AND mode='once' AND expires_at>unixepoch() "
        "RETURNING remaining_uses;"
      : "SELECT -1 FROM device_invites WHERE device_id=? AND id=? AND salt=? "
        "AND mode!='once' AND expires_at>unixepoch();");
  if (!stmt) return {};
  Bind(stmt.get(), 1, device);
  Bind(stmt.get(), 2, invite.id);
  Bind(stmt.get(), 3, invite.verifier.salt);
  if (sqlite3_step(stmt.get()) != SQLITE_ROW) return {};
  const int remaining = sqlite3_column_int(stmt.get(), 0);
  if (sqlite3_step(stmt.get()) != SQLITE_DONE) return {};
  return remaining;
}

bool DeviceDBManager::RevokeInvite(const std::string& device, const std::string& id) {
  std::lock_guard lock(db_mutex_);
  auto stmt = Prepare(db_, "DELETE FROM device_invites WHERE device_id=? AND id=?;");
  if (!stmt) return false;
  Bind(stmt.get(), 1, device);
  Bind(stmt.get(), 2, id);
  return sqlite3_step(stmt.get()) == SQLITE_DONE;
}
