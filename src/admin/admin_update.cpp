#include "admin_controller.h"
#include "log.h"

#include <array>
#include <cstdlib>
#include <filesystem>
#include <fstream>

namespace fs = std::filesystem;

AdminHttpResponse AdminController::HandleUpdate(
    const AdminHttpRequest& request, const std::string& running_version) {
  const bool post = request.method == "POST";
  if (!post && request.method != "GET") return ErrorResponse(405, "method_not_allowed");

  nlohmann::json command;
  const auto token = AdminAuth::ExtractCookie(request.cookie, "cd_admin_session");
  if (post) {
    if (!auth_->ValidateCsrf(token, request.csrf_token)) return ErrorResponse(403, "invalid_csrf");
    if (request.content_type != "application/json" && request.content_type != "application/json; charset=utf-8")
      return ErrorResponse(415, "json_required");
    if (request.body.size() > 4096) return ErrorResponse(413, "request_too_large");
    command = nlohmann::json::parse(request.body, nullptr, false);
    if (!command.is_object() || (command["action"] != "check" && command["action"] != "install"))
      return ErrorResponse(400, "invalid_request");
  }

#ifdef _WIN32
  const auto* dir = _wgetenv(L"CROSSDESK_UPDATE_DIR");
#else
  const auto* dir = std::getenv("CROSSDESK_UPDATE_DIR");
#endif
  if (!dir || !*dir) {
    return post ? ErrorResponse(503, "updates_disabled")
                : JsonResponse(200, {{"phase", "disabled"}});
  }
  const fs::path root(dir);
  const auto unavailable = [&] { return ErrorResponse(503, "updater_offline"); };
  std::error_code ec;
  const auto beat = fs::last_write_time(root / "heartbeat", ec);
  if (ec || fs::file_time_type::clock::now() - beat > std::chrono::seconds(30))
    return unavailable();

  std::ifstream file(root / "status.json", std::ios::binary);
  std::array<char, 4096> buffer;
  file.read(buffer.data(), buffer.size());
  if (!file.eof()) return unavailable();
  const auto size = file.gcount();
  file.close();
  auto state = nlohmann::json::parse(buffer.data(), buffer.data() + size, nullptr, false);
  if (!state.is_object() || !state["ticket"].is_string() || !state["phase"].is_string())
    return unavailable();
  const auto ticket = state["ticket"].get<std::string>();
  if (ticket.size() != 32 || ticket.find_first_not_of("0123456789abcdef") != std::string::npos)
    return unavailable();
  state.erase("ticket");
  const auto inbox = root / "requests";
  const auto check = inbox / (ticket + ".check");
  const auto install = inbox / (ticket + ".install");
  const auto pending = fs::exists(check, ec) || fs::exists(install, ec);
  if (ec) return unavailable();
  if (!post) {
    state["server_version"] = running_version;
    if (pending) state["phase"] = "queued";
    return JsonResponse(200, state);
  }
  const auto& phase = state["phase"];
  if (pending || (phase != "idle" && phase != "available" && phase != "current" &&
                  phase != "unversioned" && phase != "success" && phase != "failed" && phase != "rolled_back"))
    return ErrorResponse(409, "update_busy");
  const bool apply = command["action"] == "install";
  if (apply) {
    if (phase != "available" || !command["target"].is_string() ||
        command["target"] != state["target"] || command["image"] != state["image"] ||
        state["current"] != running_version)
      return ErrorResponse(409, "stale_update");
    if (!command["admin_password"].is_string() ||
        !auth_->Reauthenticate(token, command["admin_password"].get<std::string>()))
      return ErrorResponse(403, "reauthentication_failed");
  }
  // A request is a single atomic directory creation. Only the host worker can
  // publish a new ticket or choose the release associated with that ticket.
  if (!fs::create_directory(apply ? install : check, ec))
    return ec ? unavailable() : ErrorResponse(409, "update_busy");
  LOG_INFO("Admin [{}] requested server update action [{}]", auth_->Username(),
           apply ? "install" : "check");
  return JsonResponse(202, {{"phase", "queued"}});
}
