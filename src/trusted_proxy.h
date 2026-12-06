/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-06
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _TRUSTED_PROXY_H_
#define _TRUSTED_PROXY_H_

#include <array>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

class TrustedProxyResolver {
 public:
  static constexpr size_t kMaxRules = 256;
  static constexpr size_t kMaxTrustedHops = 16;
  static constexpr size_t kMaxTokenLength = 64;

  struct ResolveResult {
    std::string address;
    bool malformed_header = false;
  };

  TrustedProxyResolver() = default;

  // Parses comma-separated numeric IPv4/IPv6 addresses or CIDR blocks.
  // Throws std::invalid_argument on malformed entries, wildcard /0 networks,
  // or excess rule count. Empty or whitespace-only input disables proxy
  // resolution.
  static TrustedProxyResolver Parse(std::string_view spec);
  static TrustedProxyResolver FromEnvironment();

  // Normalizes a numeric IP string (unwrapping ::ffff:a.b.c.d to IPv4 and
  // rejecting scope/zone IDs, ports, or non-canonical IPv4 syntax).
  static std::optional<std::string> NormalizeAddress(std::string_view raw);

  bool Empty() const { return rules_.empty(); }
  size_t Size() const { return rules_.size(); }
  std::string Summary() const;

  bool IsTrusted(std::string_view peer_address) const;

  // Resolves the client IP from a trusted peer and its X-Forwarded-For header
  // by walking strictly from right to left. Falls back to the normalized
  // peer_address when proxy resolution is disabled, the peer is untrusted, or
  // the rightmost chain is absent, malformed, or entirely trusted.
  ResolveResult Resolve(std::string_view peer_address,
                        std::string_view forwarded_for) const;

 private:
  struct Rule {
    bool is_v6 = false;
    uint8_t prefix = 0;
    std::array<uint8_t, 16> network{};  // IPv4 uses bytes [0..3].
  };

  static bool MatchesRule(const Rule& rule, bool is_v6,
                          const uint8_t* bytes) noexcept;
  bool IsTrustedBytes(bool is_v6, const uint8_t* bytes) const noexcept;

  std::vector<Rule> rules_;
  std::vector<std::string> normalized_rules_;
};

#endif  // _TRUSTED_PROXY_H_
