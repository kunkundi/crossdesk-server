#include "trusted_proxy.h"

#include <iostream>
#include <stdexcept>
#include <string>

namespace {

bool ThrowsInvalid(std::string_view spec) {
  try {
    (void)TrustedProxyResolver::Parse(spec);
    return false;
  } catch (const std::invalid_argument&) {
    return true;
  }
}

}  // namespace

int main() {
  int failures = 0;
  auto expect = [&failures](bool condition, const std::string& message) {
    if (!condition) {
      std::cerr << "FAIL: " << message << std::endl;
      ++failures;
    }
  };

  // 1. Default / empty configuration disables proxy parsing completely.
  {
    const auto empty = TrustedProxyResolver::Parse("   \t\n ");
    expect(empty.Empty() && empty.Size() == 0, "whitespace config stays empty");
    expect(!empty.IsTrusted("127.0.0.1"), "empty config trusts no peer");
    const auto res = empty.Resolve("127.0.0.1", "203.0.113.10");
    expect(res.address == "127.0.0.1" && !res.malformed_header,
           "empty config ignores X-Forwarded-For");
  }

  // 2. Startup validation fails fast on malformed or overly broad rules.
  expect(ThrowsInvalid(","), "reject standalone comma");
  expect(ThrowsInvalid("127.0.0.1,,::1"), "reject empty middle entry");
  expect(ThrowsInvalid("127.0.0.1,"), "reject trailing comma");
  expect(ThrowsInvalid("localhost"), "reject hostname");
  expect(ThrowsInvalid("127.0.0.999"), "reject out-of-range IPv4");
  expect(ThrowsInvalid("010.0.0.1"), "reject leading-zero IPv4");
  expect(ThrowsInvalid("127.1"), "reject shorthand IPv4");
  expect(ThrowsInvalid("127.0.0.1:8080"), "reject IPv4 with port");
  expect(ThrowsInvalid("[::1]"), "reject bracketed IPv6");
  expect(ThrowsInvalid("fe80::1%eth0"), "reject IPv6 zone ID");
  expect(ThrowsInvalid("10.0.0.0/0"), "reject IPv4 /0 wildcard");
  expect(ThrowsInvalid("0.0.0.0/0"), "reject 0.0.0.0/0 wildcard");
  expect(ThrowsInvalid("::/0"), "reject IPv6 /0 wildcard");
  expect(ThrowsInvalid("::ffff:0:0/96"), "reject IPv4-mapped /96 wildcard");
  expect(ThrowsInvalid("10.0.0.0/33"), "reject IPv4 prefix > 32");
  expect(ThrowsInvalid("2001:db8::/129"), "reject IPv6 prefix > 128");
  expect(ThrowsInvalid("10.0.0.0/08"), "reject leading zero in prefix");
  expect(ThrowsInvalid("10.0.0.0/8/16"), "reject duplicate slash");
  {
    std::string too_many;
    for (size_t i = 0; i < TrustedProxyResolver::kMaxRules + 1; ++i) {
      if (i > 0) too_many += ',';
      too_many += "10.0." + std::to_string(i / 256) + "." +
                  std::to_string(i % 256);
    }
    expect(ThrowsInvalid(too_many), "reject rule count above maximum");
  }

  // 3. Valid rules normalize hosts, CIDRs, and IPv4-mapped IPv6 entries.
  {
    const auto resolver = TrustedProxyResolver::Parse(
        "127.0.0.1, ::1, 172.16.5.9/12, ::ffff:10.1.2.3/104, 2001:0DB8::1/32");
    expect(resolver.Size() == 5, "parsed 5 trusted rules");
    expect(resolver.Summary() ==
               "127.0.0.1, ::1, 172.16.0.0/12, 10.0.0.0/8, 2001:db8::/32",
           "summary formats masked canonical networks: " + resolver.Summary());

    expect(resolver.IsTrusted("127.0.0.1"), "trusts exact IPv4");
    expect(resolver.IsTrusted("::ffff:127.0.0.1"),
           "trusts IPv4-mapped loopback");
    expect(resolver.IsTrusted("::1"), "trusts IPv6 loopback");
    expect(resolver.IsTrusted("172.31.255.254"), "trusts IPv4 CIDR upper bound");
    expect(!resolver.IsTrusted("172.32.0.1"), "rejects outside IPv4 CIDR");
    expect(resolver.IsTrusted("10.250.1.9"),
           "trusts normalized IPv4-mapped CIDR");
    expect(resolver.IsTrusted("2001:db8:abcd::9"), "trusts IPv6 CIDR");
    expect(!resolver.IsTrusted("2001:db9::1"), "rejects outside IPv6 CIDR");
    expect(!resolver.IsTrusted("unknown"), "never trusts unknown peer");

    // Direct untrusted connection cannot spoof X-Forwarded-For.
    const auto direct = resolver.Resolve("198.51.100.7", "203.0.113.1");
    expect(direct.address == "198.51.100.7" && !direct.malformed_header,
           "untrusted peer ignores XFF");

    // Standard single-hop reverse proxy.
    const auto single = resolver.Resolve("127.0.0.1", "203.0.113.50");
    expect(single.address == "203.0.113.50" && !single.malformed_header,
           "single hop resolves client IP");

    // Attacker spoofs left-hand IP; proxy appends real IP on the right.
    const auto spoofed =
        resolver.Resolve("127.0.0.1", "8.8.8.8, 198.51.100.1, 203.0.113.50");
    expect(spoofed.address == "203.0.113.50" && !spoofed.malformed_header,
           "right-to-left ignores client-spoofed left entries");

    // Multi-hop trusted chain (external client -> 10.0.0.5 -> 172.20.0.2 -> 127.0.0.1).
    const auto multi = resolver.Resolve(
        "127.0.0.1", "1.1.1.1, 203.0.113.77, 10.0.0.5, 172.20.0.2");
    expect(multi.address == "203.0.113.77" && !multi.malformed_header,
           "multi-hop skips consecutive trusted proxies");

    // Attacker prepends garbage or oversized prefix to the left; must NOT force
    // fallback to 127.0.0.1.
    const auto garbage_left =
        resolver.Resolve("127.0.0.1", "garbage-not-ip, , [bad], 203.0.113.88");
    expect(garbage_left.address == "203.0.113.88" &&
               !garbage_left.malformed_header,
           "malformed attacker prefix does not force fallback to proxy IP");

    std::string padded_left;
    for (int i = 0; i < 60; ++i) padded_left += "198.51.100.9, ";
    padded_left += "203.0.113.99";
    const auto long_left = resolver.Resolve("127.0.0.1", padded_left);
    expect(long_left.address == "203.0.113.99" && !long_left.malformed_header,
           "oversized attacker prefix does not force fallback to proxy IP");

    // IPv6 & IPv4-mapped client IP normalization.
    const auto mapped_client =
        resolver.Resolve("::1", "::ffff:192.0.2.42, ::ffff:10.0.0.8");
    expect(mapped_client.address == "192.0.2.42" &&
               !mapped_client.malformed_header,
           "normalizes IPv4-mapped client and proxy hops");

    const auto v6_client =
        resolver.Resolve("::1", "2001:0DB8:0000:0000:0000:0000:0000:0005, 127.0.0.1");
    expect(v6_client.address == "::1" && !v6_client.malformed_header,
           "2001:db8::/32 is trusted so all-trusted falls back cleanly");

    const auto v6_public = resolver.Resolve(
        "::1", "2001:0DB9:0000:0000:0000:0000:0000:0005, 2001:db8::9");
    expect(v6_public.address == "2001:db9::5" && !v6_public.malformed_header,
           "canonicalizes public IPv6 client address");

    // Missing header (e.g. local health check) falls back without warning.
    const auto missing = resolver.Resolve("127.0.0.1", "");
    expect(missing.address == "127.0.0.1" && !missing.malformed_header,
           "empty XFF falls back without malformed flag");

    // Whitespace-only or malformed rightmost hop falls back and flags warning.
    const auto blank = resolver.Resolve("127.0.0.1", "   ");
    expect(blank.address == "127.0.0.1" && blank.malformed_header,
           "whitespace-only XFF flags malformed");

    const auto trailing_comma = resolver.Resolve("127.0.0.1", "203.0.113.50, ");
    expect(trailing_comma.address == "127.0.0.1" &&
               trailing_comma.malformed_header,
           "trailing comma flags malformed");

    const auto bad_right = resolver.Resolve("127.0.0.1", "203.0.113.50, bad");
    expect(bad_right.address == "127.0.0.1" && bad_right.malformed_header,
           "malformed rightmost hop flags malformed");

    const auto bad_leading = resolver.Resolve("127.0.0.1", ", 10.0.0.5");
    expect(bad_leading.address == "127.0.0.1" && bad_leading.malformed_header,
           "leading comma before trusted hop flags malformed");

    const auto with_port =
        resolver.Resolve("127.0.0.1", "203.0.113.50:12345");
    expect(with_port.address == "127.0.0.1" && with_port.malformed_header,
           "IP:port in XFF is rejected");

    // Excess consecutive trusted hops cap.
    std::string many_trusted;
    for (size_t i = 0; i < TrustedProxyResolver::kMaxTrustedHops + 1; ++i) {
      if (i > 0) many_trusted += ", ";
      many_trusted += "10.0.0.1";
    }
    const auto excess = resolver.Resolve("127.0.0.1", many_trusted);
    expect(excess.address == "127.0.0.1" && excess.malformed_header,
           "excessive trusted proxy hops fall back and flag malformed");

    // NUL byte embedded in XFF must be rejected.
    std::string nul_xff("203.0.113.50", 12);
    nul_xff.push_back('\0');
    nul_xff += "ignored";
    const auto nul_res = resolver.Resolve("127.0.0.1", nul_xff);
    expect(nul_res.address == "127.0.0.1" && nul_res.malformed_header,
           "embedded NUL byte in XFF is rejected");
  }

  return failures == 0 ? 0 : 1;
}
