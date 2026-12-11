#include "signal_server.h"

#include <iostream>
#include <string>

namespace {

std::string NormalizeAddress(const websocketpp::lib::asio::ip::address& addr) {
  namespace net = websocketpp::lib::asio;
  if (addr.is_v6() && addr.to_v6().is_v4_mapped()) {
    return net::ip::make_address_v4(net::ip::v4_mapped, addr.to_v6())
        .to_string();
  }
  return addr.to_string();
}

}  // namespace

int main() {
  namespace net = websocketpp::lib::asio;
  int failures = 0;
  auto expect = [&failures](bool condition, const std::string& message) {
    if (!condition) {
      std::cerr << "FAIL: " << message << std::endl;
      ++failures;
    }
  };

  server endpoint;
  endpoint.set_error_channels(websocketpp::log::elevel::none);
  endpoint.set_access_channels(websocketpp::log::alevel::none);
  endpoint.init_asio();

  auto acceptor = SignalServer::OpenDefaultListener(endpoint, 0, 16);
  const auto bound = acceptor->local_endpoint();
  expect(bound.port() != 0, "ephemeral port assigned");

  // 1. IPv4 loopback must always connect, even on a dual-stack [::] socket.
  {
    SignalServer::Tcp::socket client(endpoint.get_io_service());
    SignalServer::Tcp::socket accepted(endpoint.get_io_service());
    net::error_code connect_ec;
    net::error_code accept_ec;
    acceptor->async_accept(accepted, [&](net::error_code ec) { accept_ec = ec; });
    client.async_connect(
        SignalServer::Tcp::endpoint(net::ip::make_address_v4("127.0.0.1"),
                                    bound.port()),
        [&](net::error_code ec) { connect_ec = ec; });
    endpoint.get_io_service().run();
    endpoint.get_io_service().restart();
    expect(!connect_ec, "IPv4 client connects to default listener: " +
                            connect_ec.message());
    expect(!accept_ec, "default listener accepts IPv4 client: " +
                           accept_ec.message());
    if (!accept_ec) {
      const auto peer = NormalizeAddress(accepted.remote_endpoint().address());
      expect(peer == "127.0.0.1",
             "IPv4 peer normalizes cleanly to 127.0.0.1, got: " + peer);
    }
  }

  // 2. When bound to IPv6, IPv6 loopback must also connect on the same socket.
  if (bound.address().is_v6()) {
    SignalServer::Tcp::socket client(endpoint.get_io_service());
    SignalServer::Tcp::socket accepted(endpoint.get_io_service());
    net::error_code connect_ec;
    net::error_code accept_ec;
    acceptor->async_accept(accepted, [&](net::error_code ec) { accept_ec = ec; });
    client.async_connect(
        SignalServer::Tcp::endpoint(net::ip::make_address_v6("::1"),
                                    bound.port()),
        [&](net::error_code ec) { connect_ec = ec; });
    endpoint.get_io_service().run();
    endpoint.get_io_service().restart();
    expect(!connect_ec, "IPv6 client connects to dual-stack listener: " +
                            connect_ec.message());
    expect(!accept_ec, "dual-stack listener accepts IPv6 client: " +
                           accept_ec.message());
    if (!accept_ec) {
      const auto peer = NormalizeAddress(accepted.remote_endpoint().address());
      expect(peer == "::1", "IPv6 peer reports ::1, got: " + peer);
    }
  }

  return failures == 0 ? 0 : 1;
}
