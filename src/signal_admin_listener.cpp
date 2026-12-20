#include "signal_server.h"

#include <charconv>
#include <cstdlib>
#include <stdexcept>
#include <string_view>

#include "log.h"

namespace net = websocketpp::lib::asio;

std::unique_ptr<SignalServer::Tcp::acceptor> SignalServer::OpenListener(
    server& endpoint, const Tcp::endpoint& address, int backlog) {
  auto acceptor = std::make_unique<Tcp::acceptor>(endpoint.get_io_service());
  acceptor->open(address.protocol());
#ifdef _WIN32
  const BOOL exclusive = TRUE;
  if (setsockopt(acceptor->native_handle(), SOL_SOCKET, SO_EXCLUSIVEADDRUSE,
                 reinterpret_cast<const char*>(&exclusive),
                 sizeof(exclusive)) != 0)
    throw std::system_error(WSAGetLastError(), std::system_category(),
                            "Set exclusive listener address");
#else
  acceptor->set_option(Tcp::acceptor::reuse_address(true));
#endif
  acceptor->bind(address);
  acceptor->listen(backlog);
  return acceptor;
}

void SignalServer::PrepareAdminListener() {
  if (!admin_listener_) return;
  auto& listener = *admin_listener_;
  const std::string_view raw(std::getenv("CROSSDESK_ADMIN_PORT"));
  uint16_t port = 0;
  const auto parsed =
      std::from_chars(raw.data(), raw.data() + raw.size(), port);
  if (parsed.ec != std::errc{} || parsed.ptr != raw.data() + raw.size() ||
      !port || port == port_)
    throw std::invalid_argument(
        "CROSSDESK_ADMIN_PORT must be 1-65535 and differ from the signaling "
        "port");
  const char* bind = std::getenv("CROSSDESK_ADMIN_BIND");
  if (!bind || !*bind) bind = "127.0.0.1";
  net::error_code ec;
  const auto address = net::ip::make_address(bind, ec);
  if (ec)
    throw std::invalid_argument(
        "CROSSDESK_ADMIN_BIND must be a numeric IP address");

  auto& endpoint = listener.endpoint;
  endpoint.set_error_channels(websocketpp::log::elevel::none);
  endpoint.set_access_channels(websocketpp::log::alevel::none);
  endpoint.init_asio();
  endpoint.set_max_http_body_size(16 * 1024);
  endpoint.set_open_handshake_timeout(10000);
  endpoint.set_tls_init_handler([this](Hdl hdl) { return OnTlsInit(hdl); });
  endpoint.set_validate_handler([](Hdl) { return false; });  // HTTPS only.
  endpoint.set_http_handler([this](Hdl hdl) { OnAdminHttp(hdl); });
  try {
    listener.acceptor =
        OpenListener(endpoint, Tcp::endpoint(address, port), kAdminConnections);
  } catch (const std::system_error& error) {
    throw std::system_error(
        error.code(),
        "Cannot listen on CROSSDESK_ADMIN_BIND=" + std::string(bind) +
            " CROSSDESK_ADMIN_PORT=" + std::to_string(port));
  }
}

void SignalServer::StartAdminListener() {
  if (!admin_listener_) return;
  auto& listener = *admin_listener_;
  AcceptAdmin();
  LOG_INFO("Admin HTTPS listening on [{}]:{} with {} reserved connections",
           listener.acceptor->local_endpoint().address().to_string(),
           listener.acceptor->local_endpoint().port(), kAdminConnections);
  listener.thread = std::thread([this] {
    try {
      admin_listener_->endpoint.run();
      if (!stopping_)
        throw std::runtime_error("Admin event loop exited unexpectedly");
    } catch (...) {
      WorkerFailed(std::current_exception());
    }
  });
}

void SignalServer::AcceptAdmin() {
  auto& listener = *admin_listener_;
  if (stopping_ || listener.accepting ||
      listener.clients.size() >= kAdminConnections)
    return;
  listener.accepting = true;
  auto socket =
      std::make_shared<Tcp::socket>(listener.endpoint.get_io_service());
  listener.acceptor->async_accept(
      *socket, [this, socket](net::error_code error) {
        auto& listener = *admin_listener_;
        if (stopping_) return;
        if (error) {
          if (error == net::error::bad_descriptor || error == net::error::invalid_argument)
            throw std::system_error(error, "Invalid admin listener");
          if (Clock::now() >= listener.next_accept_warning) {
            LOG_WARN("Admin HTTPS accept failed: {}. Retrying in 500 ms", error.message());
            listener.next_accept_warning = Clock::now() + std::chrono::seconds(30);
          }
          // Back off on resource errors, without spinning or charging signaling
          // slots.
          listener.endpoint.set_timer(500, [this](net::error_code ec) {
            admin_listener_->accepting = false;
            if (!ec) AcceptAdmin();
          });
          return;
        }
        listener.accepting = false;
        auto con = listener.endpoint.get_connection();
        if (!con)
          throw std::runtime_error("Cannot initialize admin TLS connection");
        con->get_raw_socket() = std::move(*socket);
        listener.clients.emplace(
            con->get_handle(),
            AdminListener::Client{con, nullptr,
                                  std::make_shared<std::atomic<bool>>(true)});
        con->set_termination_handler([this](server::connection_ptr finished) {
          auto& clients = admin_listener_->clients;
          auto it = clients.find(finished->get_handle());
          if (it == clients.end()) return;
          *it->second.alive = false;
          if (it->second.deadline) it->second.deadline->cancel();
          clients.erase(it);
          AcceptAdmin();
        });
        con->start();
        AcceptAdmin();
      });
}

void SignalServer::OnAdminHttp(Hdl hdl) {
  auto& listener = *admin_listener_;
  auto& client = listener.clients.at(hdl);
  auto& con = client.connection;
  if (!AdminController::IsAdminRoute(con->get_resource())) {
    con->set_status(websocketpp::http::status_code::not_found);
    return;
  }
  net::error_code ec;
  const auto peer = con->get_raw_socket().remote_endpoint(ec);
  const auto peer_address =
      ec ? std::string("unknown") : NormalizePeerAddress(peer.address());
  auto request = HttpRequest(con, ResolveClientAddress(peer_address, con));
  {
    std::lock_guard<std::mutex> lock(listener.snapshot_mutex);
    request.capacity = listener.capacity;
  }
  con->defer_http_response();
  // Deferral cancels the handshake timeout. Bound both queue time and slow
  // writes.
  client.deadline = listener.endpoint.set_timer(
      http_timeout_ms_, [this, hdl](net::error_code ec) {
        if (ec) return;
        auto it = admin_listener_->clients.find(hdl);
        if (it == admin_listener_->clients.end()) return;
        *it->second.alive = false;
        it->second.connection->terminate(websocketpp::error::make_error_code(
            websocketpp::error::open_handshake_timeout));
      });
  if (!SubmitHttp(
          std::move(request), HttpRoute::DedicatedAdmin,
          [alive = client.alive] { return alive->load(); },
          [this, hdl](AdminHttpResponse response) {
            admin_listener_->endpoint.get_io_service().post(
                [this, hdl, response = std::move(response)] {
                  FinishAdminHttp(hdl, response);
                });
          })) {
    FinishAdminHttp(hdl, {503,
                          "application/json",
                          {{"Retry-After", "1"}},
                          "{\"error\":\"busy\"}"});
  }
}

void SignalServer::FinishAdminHttp(Hdl hdl, const AdminHttpResponse& response) {
  auto it = admin_listener_->clients.find(hdl);
  if (it == admin_listener_->clients.end() || !*it->second.alive) return;
  SetAdminResponse(it->second.connection, response);
  net::error_code ec;
  it->second.connection->send_http_response(ec);
  if (ec) it->second.connection->terminate(ec);
}

void SignalServer::StopAdminListener() {
  if (!admin_listener_ || !admin_listener_->thread.joinable()) return;
  admin_listener_->endpoint.get_io_service().post([this] {
    net::error_code ec;
    admin_listener_->acceptor->close(ec);
    for (auto& entry : admin_listener_->clients) {
      auto& client = entry.second;
      *client.alive = false;
      if (client.deadline) client.deadline->cancel();
      client.connection->get_raw_socket().close(ec);
      client.connection->terminate(
          websocketpp::error::make_error_code(websocketpp::error::general));
    }
  });
  admin_listener_->thread.join();
}
