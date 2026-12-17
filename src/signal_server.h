/*
 * @Author: DI JUNKUN
 * @Date: 2025-06-26
 * Copyright (c) 2025 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _SIGNAL_SERVER_H_
#define _SIGNAL_SERVER_H_

#include <atomic>
#include <chrono>
#include <deque>
#include <functional>
#include <limits>
#include <map>
#include <memory>
#include <mutex>
#include <nlohmann/json.hpp>
#include <set>
#include <string>
#include <thread>
#include <vector>
#include <websocketpp/config/asio.hpp>
#include <websocketpp/http/constants.hpp>
#include <websocketpp/server.hpp>

#include "admin_auth.h"
#include "admin_controller.h"
#include "bounded_executor.h"
#include "device_db_manager.h"
#include "notification_service.h"
#include "presence_manager.h"
#include "resource_monitor.h"
#include "session_recovery.h"
#include "credential_queue.h"
#include "signal_negotiation.h"
#include "trusted_proxy.h"

using nlohmann::json;

struct SignalServerConfig : websocketpp::config::asio_tls {
  // WebSocket++ assembles larger messages across reads.
  static constexpr size_t connection_read_buffer_size = 4096;
  struct transport_config : websocketpp::config::asio_tls::transport_config {
    static const long timeout_socket_shutdown = 1500;
    static const long timeout_socket_post_init = 10000;
  };
  using transport_type =
      websocketpp::transport::asio::endpoint<transport_config>;
};
using server = websocketpp::server<SignalServerConfig>;
typedef websocketpp::lib::shared_ptr<websocketpp::lib::asio::ssl::context>
    context_ptr;

class SignalServer {
 public:
  explicit SignalServer(uint16_t port = 9090);
  SignalServer(uint16_t port, std::string certs_dir, std::string db_path);
  ~SignalServer();

  bool OnOpen(websocketpp::connection_hdl hdl);
  void OnHttp(websocketpp::connection_hdl hdl);
  context_ptr OnTlsInit(websocketpp::connection_hdl hdl);
  bool OnHeartbeat(websocketpp::connection_hdl hdl, std::string payload);

  void Run();
  void Stop();  // Thread safe; requests graceful transport shutdown.
  void SendMsg(websocketpp::connection_hdl hdl, json message,
               std::string login_rejection = {}, websocketpp::connection_hdl guest = {});
  void OnMessage(websocketpp::connection_hdl hdl, server::message_ptr msg);

 private:
  using Clock = std::chrono::steady_clock;
  struct ConnectionState {
    uint64_t id = 0;
    websocketpp::connection_hdl handle;
    std::string peer_address;    // TCP peer IP; immutable after accept.
    std::string source_address;  // Resolved client IP; immutable once published.
    std::string device_id;  // Accessed only on the network thread.
    std::string diagnostic_id;  // First valid client claim; network thread only.
    uint64_t diagnostic_sequence = 0;
    std::string last_login_rejection;  // Network thread, reported once at close.
    Clock::time_point accepted = Clock::now(), last_heartbeat = accepted;
    bool opened = false, authenticated = false, handshake_pending = true;
    std::atomic<int64_t> valid_signal_ms{0};
    int heartbeat_seconds = 0;
    uint64_t pending_probe = 0;
    Clock::time_point probe_sent{}, next_probe{};
    server::timer_ptr probe_timer;
    bool idle_failure_recorded = false;
    bool announcement_v2 = false;
    size_t announcement_page = 0;
    server::connection_ptr pending_http;  // Network thread; retains deferred HTTP.
    std::atomic<bool> alive{true};
    std::atomic<size_t> pending_messages{0};
    // Steady-clock epoch milliseconds; application worker publishes, I/O reads.
    std::atomic<int64_t> credential_deadline_ms{0};
    // Application worker only. Preserve message order across async hashing.
    bool credential_pending = false;
    std::deque<json> deferred_messages;
  };
  using Tcp = websocketpp::lib::asio::ip::tcp;
  using Hdl = websocketpp::connection_hdl;
  static constexpr size_t kAdminConnections = 16;
  struct AdminListener {
    server endpoint;
    std::unique_ptr<Tcp::acceptor> acceptor;
    std::thread thread;
    struct Client {
      server::connection_ptr connection;
      server::timer_ptr deadline;
      std::shared_ptr<std::atomic<bool>> alive;
    };
    std::map<Hdl, Client, std::owner_less<Hdl>> clients;  // Admin I/O thread only.
    bool accepting = false;
    Clock::time_point next_accept_warning{};
    std::mutex snapshot_mutex;
    AdminConnectionCapacity capacity;
  };
  static std::unique_ptr<Tcp::acceptor> OpenListener(
      server& endpoint, const Tcp::endpoint& address, int backlog);
  void PrepareAdminListener();
  void StartAdminListener();
  void AcceptAdmin();
  void OnAdminHttp(Hdl hdl);
  void FinishAdminHttp(Hdl hdl, const AdminHttpResponse& response);
  void StopAdminListener();
  AdminConnectionCapacity ConnectionCapacity() const;
  void PublishAdminCapacity();
  static std::string NormalizePeerAddress(
      const websocketpp::lib::asio::ip::address& address);
  std::string ResolveClientAddress(const std::string& peer_address,
                                   const server::connection_ptr& con);
  static AdminHttpRequest HttpRequest(const server::connection_ptr& con,
                                      std::string source);
  static void SetAdminResponse(server::connection_ptr con,
                               const AdminHttpResponse& response);
  enum class HttpRoute { PublicStats, SharedAdmin, DedicatedAdmin };
  bool SubmitHttp(AdminHttpRequest request, HttpRoute route,
                  std::function<bool()> alive,
                  std::function<void(AdminHttpResponse)> complete);
  std::unique_ptr<AdminListener> admin_listener_;
  void AcceptNext();
  bool HandshakeLimitReached();
  void RetryAccept();
  void WakeAccept();
  size_t ConfiguredConnectionLimit() const;
  size_t FileDescriptorCeiling() const;
  void ApplyConnectionLimit(int override_limit);
  size_t SourceTrackingLimit() const;
  bool AdmitSource(const std::string& address);
  void CompleteHandshake(const std::shared_ptr<ConnectionState>& state,
                         bool success);
  void ScheduleLoopMonitor();
  struct SourceActivity {
    Clock::time_point window = Clock::now(), last_seen = window;
    size_t active = 0, accepted = 0, succeeded = 0, failed = 0, rejected = 0;
  };
  std::map<std::string, SourceActivity> handshake_sources_;
  std::deque<int64_t> handshake_times_ms_;
  std::vector<int64_t> loop_delays_ms_;
  std::map<std::string, uint64_t> handshake_failure_reasons_;
  Clock::time_point heartbeat_grace_until_{};
  size_t max_source_handshakes_ = 16, source_handshakes_per_minute_ = 120;
  uint64_t source_rejections_ = 0, source_tracking_rejections_ = 0;
  uint64_t received_heartbeats_ = 0, probe_sequence_ = 0;
  uint64_t heartbeat_frame_bytes_ = 0, signaling_payload_bytes_ = 0;
  std::atomic<uint64_t> tls_handshake_bytes_{0};
  struct IdleFailures { int count = 0; Clock::time_point expires{}; };
  std::map<std::pair<std::string, std::string>, IdleFailures> idle_failures_;
  void RecordIdleFailure(ConnectionState& state);
  void SendProbe(ConnectionState& state);
  void ArmProbeTimer(const std::shared_ptr<ConnectionState>& state);
  bool accept_wake_pending_ = false;
  void RefreshFileDescriptorSample();
  int64_t EstimateFileDescriptors() const;
  bool FdSampleUnavailable(Clock::time_point now) const;
  bool FdLimitReached() const;
  std::string DescribeConnectionResources();
  void LogConnectionDiagnostics();
  void FinishConnection(server::connection_ptr con);
  void QueueSessionCleanup(websocketpp::connection_hdl hdl,
                           const std::shared_ptr<ConnectionState>& state);
  void CloseConnection(websocketpp::connection_hdl hdl, const char* reason,
                       websocketpp::close::status::value code);
  void ScheduleMaintenance();
  void ReloadTlsContext();
  void ProcessMessage(websocketpp::connection_hdl hdl, const json& message,
                      const std::shared_ptr<ConnectionState>& state);
  void DispatchMessage(websocketpp::connection_hdl hdl, json message,
                       const std::shared_ptr<ConnectionState>& state);
  bool SubmitCredentialWork(websocketpp::connection_hdl hdl,
                            const std::shared_ptr<ConnectionState>& state,
                            SignalNegotiation::CredentialWork work,
                            std::function<int()> admit,
                            std::function<void()> expire);
  void StartCredentialWork(websocketpp::connection_hdl hdl,
                           const std::shared_ptr<ConnectionState>& state,
                           SignalNegotiation::CredentialWork work, size_t worker);
  void FinishCredentialRequest(const std::shared_ptr<ConnectionState>& state);
  void ScheduleCredentialPump();
  void LogCredentialDiagnostics();
  void CompleteHttp(websocketpp::connection_hdl hdl,
                    AdminHttpResponse response);
  void WorkerFailed(std::exception_ptr error);
  void RequestBackpressureClose(websocketpp::connection_hdl hdl);
  void QueueAnnouncementNotifications();
  void ScheduleAnnouncementNotification();

  void ScheduleRuntimeHeartbeat();
  void ScheduleRecoveredSessionCleanup(Clock::time_point deadline);
  void ApplySettings(const std::string& group, const RuntimeSettings::State& state);
  void ScheduleRetentionCleanup();

  server server_;
  uint16_t port_;
  std::string certs_dir_;
  TrustedProxyResolver trusted_proxies_;  // Read-only after startup.
  std::atomic<int64_t> next_proxy_warning_ms_{
      std::numeric_limits<int64_t>::min()};
  // Only the network thread touches the endpoint and the connection map.
  std::map<websocketpp::connection_hdl, std::shared_ptr<ConnectionState>,
           std::owner_less<websocketpp::connection_hdl>>
      connections_;
  // Network thread only. Each connection occupies at most one delivery slot.
  std::map<uint64_t, std::shared_ptr<ConnectionState>> pending_announcements_;
  std::shared_ptr<const NotificationStore::Catalog> announcement_catalog_;
  uint64_t last_announcement_connection_ = 0;
  bool announcement_timer_pending_ = false;
  int announcement_interval_ms_;
  Clock::time_point fd_sampled_at_{};
  int64_t startup_open_fds_ = -1;  // Excludes signaling sockets, unlike live samples.
  int64_t fd_baseline_ = 0;  // Conservative non-connection offset for the estimate.
  bool fd_sample_pending_ = false;
  const std::string diagnostic_instance_;
  uint64_t next_connection_id_ = 1;
  size_t pending_cleanup_ = 0;
  size_t max_connections_ = 8192, environment_limit_ = 8192;
  static constexpr size_t kMaxConnections = 65536;
  size_t connection_ceiling_ = kMaxConnections;  // Network thread only.
  int override_limit_ = 0;
  ServerResourceMonitor resource_monitor_;  // Used only on the admin read worker.
  size_t fd_reserve_ = 256;
  size_t max_handshakes_ = 128;
  std::set<websocketpp::connection_hdl, std::owner_less<websocketpp::connection_hdl>>
      pending_handshakes_;
  static constexpr int kListenBacklog = 4096;
  const long heartbeat_timeout_ms_ = 30000, check_interval_ms_ = 5000;
  const long authentication_timeout_ms_ = 15000, http_timeout_ms_ = 10000;
  const long tls_reload_interval_ms_ = 30000;
  Clock::time_point next_tls_reload_{};
  Clock::time_point next_accept_warning_{}, next_preopen_warning_{};
  // Diagnostics are updated only on the network thread. Counters are cumulative.
  struct ConnectionDiagnostics {
    uint64_t accepted = 0, opened = 0, preopen_failed = 0;
    uint64_t accept_failed = 0, init_resource_failed = 0, loop_stalls = 0;
    uint64_t connection_limit_checks = 0, unopened_limit_checks = 0;
    uint64_t fd_limit_checks = 0, fd_sample_failed_checks = 0;
    uint64_t login_success = 0, authentication_failed = 0;
    uint64_t reconnect_success = 0, reconnect_failed = 0;
    uint64_t credential_busy = 0, authentication_throttled = 0;
    uint64_t authentication_timeouts = 0;
  } diagnostics_;
  Clock::time_point next_diagnostics_{}, next_admission_warning_{};
  Clock::time_point next_loop_warning_{};
  Clock::time_point admission_paused_since_{};
  bool admission_paused_ = false, admission_pause_logged_ = false;
  uint64_t admission_pause_checks_ = 0;
  FileDescriptorUsage fd_usage_;
  std::atomic<bool> stopping_{false};
  bool accept_pending_ = false, accept_retry_pending_ = false;
  bool runtime_job_pending_ = false, tls_job_pending_ = false;
  bool credential_pump_pending_ = false;  // I/O thread only.
  std::unique_ptr<RuntimeSettings> runtime_settings_;
  uint64_t retention_generation_ = 0;  // Network thread.
  Clock::time_point recovery_started_, recovery_cleanup_due_;  // Application worker.
  bool recovery_cleanup_done_ = false;
  bool metadata_cleanup_pending_ = false, log_cleanup_pending_ = false;
  Clock::time_point next_metadata_cleanup_{}, next_log_cleanup_{};
  context_ptr
      tls_context_;  // Published atomically; never mutate a live context.
  std::string tls_generation_;
  std::unique_ptr<websocketpp::lib::asio::signal_set> signals_;
  std::unique_ptr<websocketpp::lib::asio::ip::tcp::acceptor> acceptor_;
  std::exception_ptr worker_error_;
  std::mutex worker_error_mutex_;
  std::atomic<size_t> pending_sends_{0};
  std::mutex backpressure_mutex_;
  std::set<websocketpp::connection_hdl,
           std::owner_less<websocketpp::connection_hdl>>
      backpressure_connections_;
  bool backpressure_posted_ = false;
  std::unique_ptr<BoundedExecutor> application_worker_, admin_worker_,
      maintenance_worker_, fd_sampler_;
  std::vector<std::unique_ptr<BoundedExecutor>> credential_workers_;
  std::unique_ptr<CredentialQueue> credential_queue_;  // Application worker only.
  size_t credential_worker_count_ = 2;
  int credential_timeout_seconds_ = 600;
  Clock::time_point next_credential_diagnostics_{};
  size_t deferred_message_count_ = 0;  // Application worker; bounded globally.
  std::atomic<uint64_t> credential_work_us_{0}, credential_work_count_{0};

  std::shared_ptr<TransmissionManager> transmission_manager_;
  std::unique_ptr<DeviceDBManager> device_db_manager_;
  std::unique_ptr<SignalNegotiation> signal_negotiation_;
  std::unique_ptr<SessionRecovery> session_recovery_;
  std::unique_ptr<PresenceManager> presence_manager_;
  std::unique_ptr<NotificationService> notification_service_;
  std::unique_ptr<NotificationService> notification_read_service_;
  std::unique_ptr<AdminAuth> admin_auth_;
  std::unique_ptr<AdminController> admin_controller_;
  std::unique_ptr<DeviceDBManager> admin_read_db_;
  std::unique_ptr<AdminController> admin_read_controller_;
  // Split mode keeps public stats off the private read worker and its SQLite connection.
  std::unique_ptr<DeviceDBManager> public_stats_db_;
  std::unique_ptr<AdminController> public_stats_controller_;
  std::unique_ptr<BoundedExecutor> public_stats_worker_;
};

#endif
