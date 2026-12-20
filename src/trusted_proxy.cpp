#include "trusted_proxy.h"

#include <asio/ip/address.hpp>
#include <charconv>
#include <cstdlib>
#include <stdexcept>
#include <system_error>

namespace {

std::string_view TrimOws(std::string_view value) {
  while (!value.empty() && (value.front() == ' ' || value.front() == '\t')) {
    value.remove_prefix(1);
  }
  while (!value.empty() && (value.back() == ' ' || value.back() == '\t')) {
    value.remove_suffix(1);
  }
  return value;
}

std::string_view TrimConfigSpace(std::string_view value) {
  while (!value.empty() && (value.front() == ' ' || value.front() == '\t' ||
                            value.front() == '\r' || value.front() == '\n')) {
    value.remove_prefix(1);
  }
  while (!value.empty() && (value.back() == ' ' || value.back() == '\t' ||
                            value.back() == '\r' || value.back() == '\n')) {
    value.remove_suffix(1);
  }
  return value;
}

bool HasOnlyIpChars(std::string_view token, bool has_colon) {
  for (unsigned char c : token) {
    if (c >= '0' && c <= '9') continue;
    if (c == '.') continue;
    if (has_colon &&
        (c == ':' || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'))) {
      continue;
    }
    return false;
  }
  return true;
}

struct ParsedAddress {
  bool is_v6 = false;
  bool was_v4_mapped_v6 = false;
  std::array<uint8_t, 16> bytes{};
  std::string canonical;
};

std::optional<ParsedAddress> ParseStrictAddress(std::string_view token) {
  if (token.empty() || token.size() > TrustedProxyResolver::kMaxTokenLength) {
    return std::nullopt;
  }
  const bool has_colon = token.find(':') != std::string_view::npos;
  if (!HasOnlyIpChars(token, has_colon)) {
    return std::nullopt;
  }
  if (has_colon) {
    const size_t dot = token.find('.');
    if (dot != std::string_view::npos) {
      const size_t last_colon = token.rfind(':');
      if (last_colon == std::string_view::npos || last_colon > dot) {
        return std::nullopt;
      }
      const std::string_view embedded_v4 = token.substr(last_colon + 1);
      asio::error_code v4_ec;
      const auto parsed_v4 =
          asio::ip::make_address_v4(std::string(embedded_v4), v4_ec);
      if (v4_ec || parsed_v4.to_string() != embedded_v4) {
        return std::nullopt;
      }
    }
  }

  asio::error_code ec;
  auto address = asio::ip::make_address(std::string(token), ec);
  if (ec) {
    return std::nullopt;
  }

  ParsedAddress result;
  if (address.is_v6()) {
    const auto v6 = address.to_v6();
    if (v6.scope_id() != 0) {
      return std::nullopt;
    }
    if (v6.is_v4_mapped()) {
      const auto v4 = asio::ip::make_address_v4(asio::ip::v4_mapped, v6);
      const auto b = v4.to_bytes();
      for (size_t i = 0; i < 4; ++i) result.bytes[i] = b[i];
      result.is_v6 = false;
      result.was_v4_mapped_v6 = true;
      result.canonical = v4.to_string();
      return result;
    }
    const auto b = v6.to_bytes();
    for (size_t i = 0; i < 16; ++i) result.bytes[i] = b[i];
    result.is_v6 = true;
    result.canonical = v6.to_string();
    return result;
  }

  const auto v4 = address.to_v4();
  const auto canonical = v4.to_string();
  // Reject non-canonical IPv4 forms such as leading zeros or shorthand octets.
  if (has_colon || canonical != token) {
    return std::nullopt;
  }
  const auto b = v4.to_bytes();
  for (size_t i = 0; i < 4; ++i) result.bytes[i] = b[i];
  result.is_v6 = false;
  result.canonical = canonical;
  return result;
}

bool ParsePrefix(std::string_view text, uint8_t max_bits, uint8_t& out) {
  if (text.empty() || text.size() > 3) return false;
  if (text.size() > 1 && text.front() == '0') return false;
  unsigned int value = 0;
  const auto res = std::from_chars(text.data(), text.data() + text.size(), value);
  if (res.ec != std::errc{} || res.ptr != text.data() + text.size()) {
    return false;
  }
  if (value > max_bits) return false;
  out = static_cast<uint8_t>(value);
  return true;
}

void MaskBytes(uint8_t* bytes, size_t len, uint8_t prefix) noexcept {
  const size_t full_bytes = prefix / 8;
  const uint8_t rem_bits = prefix % 8;
  if (full_bytes >= len) return;
  size_t start_zero = full_bytes;
  if (rem_bits != 0) {
    const uint8_t mask = static_cast<uint8_t>(0xFFu << (8 - rem_bits));
    bytes[full_bytes] &= mask;
    start_zero = full_bytes + 1;
  }
  for (size_t i = start_zero; i < len; ++i) {
    bytes[i] = 0;
  }
}

std::string FormatNetwork(bool is_v6, const std::array<uint8_t, 16>& bytes,
                          uint8_t prefix) {
  if (!is_v6) {
    asio::ip::address_v4::bytes_type b{};
    for (size_t i = 0; i < 4; ++i) b[i] = bytes[i];
    const auto text = asio::ip::address_v4(b).to_string();
    return prefix == 32 ? text : text + "/" + std::to_string(prefix);
  }
  asio::ip::address_v6::bytes_type b{};
  for (size_t i = 0; i < 16; ++i) b[i] = bytes[i];
  const auto text = asio::ip::address_v6(b).to_string();
  return prefix == 128 ? text : text + "/" + std::to_string(prefix);
}

}  // namespace

TrustedProxyResolver TrustedProxyResolver::Parse(std::string_view spec) {
  TrustedProxyResolver resolver;
  spec = TrimConfigSpace(spec);
  if (spec.empty()) {
    return resolver;
  }

  size_t pos = 0;
  while (true) {
    const size_t comma = spec.find(',', pos);
    const std::string_view raw_entry =
        comma == std::string_view::npos ? spec.substr(pos)
                                        : spec.substr(pos, comma - pos);
    const std::string_view entry = TrimConfigSpace(raw_entry);
    if (entry.empty()) {
      throw std::invalid_argument(
          "CROSSDESK_TRUSTED_PROXIES contains an empty entry");
    }
    if (resolver.rules_.size() >= kMaxRules) {
      throw std::invalid_argument(
          "CROSSDESK_TRUSTED_PROXIES exceeds maximum of 256 entries");
    }

    const size_t slash = entry.find('/');
    const std::string_view addr_part =
        slash == std::string_view::npos ? entry : entry.substr(0, slash);
    const auto parsed = ParseStrictAddress(addr_part);
    if (!parsed) {
      throw std::invalid_argument(
          "Invalid IP address in CROSSDESK_TRUSTED_PROXIES: " +
          std::string(entry));
    }

    Rule rule;
    rule.is_v6 = parsed->is_v6;
    rule.network = parsed->bytes;

    if (slash == std::string_view::npos) {
      rule.prefix = rule.is_v6 ? 128 : 32;
    } else {
      const std::string_view prefix_part = entry.substr(slash + 1);
      if (parsed->was_v4_mapped_v6) {
        uint8_t v6_prefix = 0;
        if (!ParsePrefix(prefix_part, 128, v6_prefix)) {
          throw std::invalid_argument(
              "Invalid CIDR prefix in CROSSDESK_TRUSTED_PROXIES: " +
              std::string(entry));
        }
        if (v6_prefix <= 96) {
          throw std::invalid_argument(
              "CROSSDESK_TRUSTED_PROXIES must not include wildcard IPv4 "
              "networks: " +
              std::string(entry));
        }
        rule.is_v6 = false;
        rule.prefix = static_cast<uint8_t>(v6_prefix - 96);
      } else {
        const uint8_t max_bits = rule.is_v6 ? 128 : 32;
        if (!ParsePrefix(prefix_part, max_bits, rule.prefix)) {
          throw std::invalid_argument(
              "Invalid CIDR prefix in CROSSDESK_TRUSTED_PROXIES: " +
              std::string(entry));
        }
        if (rule.prefix == 0) {
          throw std::invalid_argument(
              "CROSSDESK_TRUSTED_PROXIES must not include wildcard /0 "
              "networks: " +
              std::string(entry));
        }
      }
    }

    MaskBytes(rule.network.data(), rule.is_v6 ? 16 : 4, rule.prefix);
    resolver.normalized_rules_.push_back(
        FormatNetwork(rule.is_v6, rule.network, rule.prefix));
    resolver.rules_.push_back(rule);

    if (comma == std::string_view::npos) break;
    pos = comma + 1;
  }

  return resolver;
}

TrustedProxyResolver TrustedProxyResolver::FromEnvironment() {
  const char* raw = std::getenv("CROSSDESK_TRUSTED_PROXIES");
  if (!raw) return TrustedProxyResolver{};
  return Parse(raw);
}

std::optional<std::string> TrustedProxyResolver::NormalizeAddress(
    std::string_view raw) {
  const auto parsed = ParseStrictAddress(raw);
  if (!parsed) return std::nullopt;
  return parsed->canonical;
}

std::string TrustedProxyResolver::Summary() const {
  std::string out;
  for (size_t i = 0; i < normalized_rules_.size(); ++i) {
    if (i > 0) out += ", ";
    out += normalized_rules_[i];
  }
  return out;
}

bool TrustedProxyResolver::MatchesRule(const Rule& rule, bool is_v6,
                                       const uint8_t* bytes) noexcept {
  if (rule.is_v6 != is_v6) return false;
  const size_t full_bytes = rule.prefix / 8;
  for (size_t i = 0; i < full_bytes; ++i) {
    if (rule.network[i] != bytes[i]) return false;
  }
  const uint8_t rem_bits = rule.prefix % 8;
  if (rem_bits != 0) {
    const uint8_t mask = static_cast<uint8_t>(0xFFu << (8 - rem_bits));
    if ((bytes[full_bytes] & mask) != rule.network[full_bytes]) return false;
  }
  return true;
}

bool TrustedProxyResolver::IsTrustedBytes(bool is_v6,
                                          const uint8_t* bytes) const noexcept {
  for (const auto& rule : rules_) {
    if (MatchesRule(rule, is_v6, bytes)) return true;
  }
  return false;
}

bool TrustedProxyResolver::IsTrusted(std::string_view peer_address) const {
  if (rules_.empty()) return false;
  const auto parsed = ParseStrictAddress(peer_address);
  if (!parsed) return false;
  return IsTrustedBytes(parsed->is_v6, parsed->bytes.data());
}

TrustedProxyResolver::ResolveResult TrustedProxyResolver::Resolve(
    std::string_view peer_address, std::string_view forwarded_for) const {
  const auto peer = ParseStrictAddress(peer_address);
  if (!peer) {
    return {std::string(peer_address), false};
  }
  if (rules_.empty() || !IsTrustedBytes(peer->is_v6, peer->bytes.data())) {
    return {peer->canonical, false};
  }
  if (forwarded_for.empty()) {
    return {peer->canonical, false};
  }

  size_t end = forwarded_for.size();
  size_t trusted_hops = 0;
  while (true) {
    const size_t comma = forwarded_for.rfind(',', end - 1);
    const size_t start = comma == std::string_view::npos ? 0 : comma + 1;
    const std::string_view token =
        TrimOws(forwarded_for.substr(start, end - start));
    const auto parsed = ParseStrictAddress(token);
    if (!parsed) {
      return {peer->canonical, true};
    }
    if (!IsTrustedBytes(parsed->is_v6, parsed->bytes.data())) {
      return {parsed->canonical, false};
    }
    ++trusted_hops;
    if (trusted_hops > kMaxTrustedHops) {
      return {peer->canonical, true};
    }
    if (comma == std::string_view::npos) {
      return {peer->canonical, false};
    }
    if (comma == 0) {
      return {peer->canonical, true};
    }
    end = comma;
  }
}
