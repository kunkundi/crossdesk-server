/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-06
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#include "server_access_config.h"

#include <openssl/crypto.h>
#include <openssl/evp.h>

#include <algorithm>
#include <array>
#include <cctype>
#include <stdexcept>
#include <utility>

namespace {

constexpr char kPrivateKeyPrefix[] = "cdsk_";
constexpr char kBase64UrlAlphabet[] =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

std::string_view Trim(std::string_view text) {
  const auto first = text.find_first_not_of(" \t\r\n");
  if (first == std::string_view::npos) return {};
  const auto last = text.find_last_not_of(" \t\r\n");
  return text.substr(first, last - first + 1);
}

bool StartsWithIgnoreCase(std::string_view text, std::string_view prefix) {
  if (text.size() < prefix.size()) return false;
  for (size_t i = 0; i < prefix.size(); ++i) {
    if (std::tolower(static_cast<unsigned char>(text[i])) !=
        std::tolower(static_cast<unsigned char>(prefix[i]))) {
      return false;
    }
  }
  return true;
}

int HexNibble(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

template <size_t N>
bool DecodeHex(std::string_view text, std::array<unsigned char, N>& out,
               bool lowercase_only) {
  if (text.size() != N * 2) return false;
  for (size_t i = 0; i < N; ++i) {
    const char hi_char = text[2 * i];
    const char lo_char = text[2 * i + 1];
    if (lowercase_only &&
        ((hi_char >= 'A' && hi_char <= 'F') ||
         (lo_char >= 'A' && lo_char <= 'F'))) {
      return false;
    }
    const int hi = HexNibble(hi_char);
    const int lo = HexNibble(lo_char);
    if (hi < 0 || lo < 0) return false;
    out[i] = static_cast<unsigned char>((hi << 4) | lo);
  }
  return true;
}

std::string EncodeHex(const unsigned char* data, size_t size) {
  constexpr char kHex[] = "0123456789abcdef";
  std::string out;
  out.reserve(size * 2);
  for (size_t i = 0; i < size; ++i) {
    out.push_back(kHex[data[i] >> 4]);
    out.push_back(kHex[data[i] & 0x0f]);
  }
  return out;
}

std::string EncodeBase64Url32(const std::array<unsigned char, 32>& bytes) {
  std::string out;
  out.reserve(43);
  size_t i = 0;
  while (i + 3 <= bytes.size()) {
    const uint32_t triple = (static_cast<uint32_t>(bytes[i]) << 16) |
                            (static_cast<uint32_t>(bytes[i + 1]) << 8) |
                            static_cast<uint32_t>(bytes[i + 2]);
    out.push_back(kBase64UrlAlphabet[(triple >> 18) & 0x3f]);
    out.push_back(kBase64UrlAlphabet[(triple >> 12) & 0x3f]);
    out.push_back(kBase64UrlAlphabet[(triple >> 6) & 0x3f]);
    out.push_back(kBase64UrlAlphabet[triple & 0x3f]);
    i += 3;
  }
  // Remaining 2 bytes (32 % 3 == 2) -> 3 Base64URL characters without '='.
  const uint32_t rem = (static_cast<uint32_t>(bytes[30]) << 16) |
                       (static_cast<uint32_t>(bytes[31]) << 8);
  out.push_back(kBase64UrlAlphabet[(rem >> 18) & 0x3f]);
  out.push_back(kBase64UrlAlphabet[(rem >> 12) & 0x3f]);
  out.push_back(kBase64UrlAlphabet[(rem >> 6) & 0x3f]);
  return out;
}

int Base64Value(char c) {
  if (c >= 'A' && c <= 'Z') return c - 'A';
  if (c >= 'a' && c <= 'z') return c - 'a' + 26;
  if (c >= '0' && c <= '9') return c - '0' + 52;
  if (c == '-' || c == '+') return 62;
  if (c == '_' || c == '/') return 63;
  return -1;
}

bool DecodeBase64Seed32(std::string_view text,
                        std::array<unsigned char, 32>& out) {
  while (!text.empty() && text.back() == '=') text.remove_suffix(1);
  if (text.size() != 43) return false;
  size_t out_idx = 0;
  for (size_t i = 0; i < 40; i += 4) {
    const int a = Base64Value(text[i]);
    const int b = Base64Value(text[i + 1]);
    const int c = Base64Value(text[i + 2]);
    const int d = Base64Value(text[i + 3]);
    if (a < 0 || b < 0 || c < 0 || d < 0) return false;
    const uint32_t v = (static_cast<uint32_t>(a) << 18) |
                       (static_cast<uint32_t>(b) << 12) |
                       (static_cast<uint32_t>(c) << 6) |
                       static_cast<uint32_t>(d);
    out[out_idx++] = static_cast<unsigned char>((v >> 16) & 0xff);
    out[out_idx++] = static_cast<unsigned char>((v >> 8) & 0xff);
    out[out_idx++] = static_cast<unsigned char>(v & 0xff);
  }
  const int a = Base64Value(text[40]);
  const int b = Base64Value(text[41]);
  const int c = Base64Value(text[42]);
  // The low 2 bits of the 43rd character must be zero for canonical 32-byte encoding.
  if (a < 0 || b < 0 || c < 0 || (c & 0x03) != 0) return false;
  const uint32_t rem = (static_cast<uint32_t>(a) << 18) |
                       (static_cast<uint32_t>(b) << 12) |
                       (static_cast<uint32_t>(c) << 6);
  out[30] = static_cast<unsigned char>((rem >> 16) & 0xff);
  out[31] = static_cast<unsigned char>((rem >> 8) & 0xff);
  return true;
}

std::shared_ptr<EVP_PKEY> ParsePublicKeyHandle(std::string_view hex,
                                               std::string& canonical_hex) {
  if (StartsWithIgnoreCase(hex, kPrivateKeyPrefix)) {
    throw std::invalid_argument("private_access_key_rejected");
  }
  std::array<unsigned char, 32> raw{};
  if (!DecodeHex(hex, raw, false)) {
    throw std::invalid_argument("invalid_access_keys");
  }
  EVP_PKEY* pkey = EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, nullptr,
                                               raw.data(), raw.size());
  if (!pkey) {
    throw std::invalid_argument("invalid_access_keys");
  }
  canonical_hex = EncodeHex(raw.data(), raw.size());
  return std::shared_ptr<EVP_PKEY>(pkey, EVP_PKEY_free);
}

std::string ValidateLabel(std::string_view raw) {
  const auto trimmed = Trim(raw);
  if (trimmed.size() > ServerAccessConfig::kMaxLabelBytes) {
    throw std::invalid_argument("invalid_access_keys");
  }
  for (unsigned char c : trimmed) {
    if (c < 0x20 || c == 0x7f) {
      throw std::invalid_argument("invalid_access_keys");
    }
  }
  return std::string(trimmed);
}

ServerAccessConfig::KeyEntry ParseTextEntry(std::string_view item) {
  const auto trimmed = Trim(item);
  if (trimmed.empty()) {
    throw std::invalid_argument("invalid_access_keys");
  }
  if (StartsWithIgnoreCase(trimmed, kPrivateKeyPrefix)) {
    throw std::invalid_argument("private_access_key_rejected");
  }
  ServerAccessConfig::KeyEntry entry;
  const auto colon = trimmed.rfind(':');
  std::string_view key_part = trimmed;
  if (colon != std::string_view::npos) {
    const auto label_part = trimmed.substr(0, colon);
    key_part = Trim(trimmed.substr(colon + 1));
    if (StartsWithIgnoreCase(label_part, "cdsk") && key_part.size() != 64) {
      throw std::invalid_argument("private_access_key_rejected");
    }
    entry.label = ValidateLabel(label_part);
    if (entry.label.empty()) {
      throw std::invalid_argument("invalid_access_keys");
    }
  }
  ParsePublicKeyHandle(key_part, entry.public_key);
  return entry;
}

bool VerifyWithHandle(EVP_PKEY* key, const std::string& id,
                      const std::string& public_key, const std::string& nonce,
                      const std::string& signature) {
  if (!key || !ServerAccessConfig::IsCanonicalHex(public_key, 32) ||
      !ServerAccessConfig::IsCanonicalHex(nonce, 32)) {
    return false;
  }
  std::array<unsigned char, 64> raw_sig{};
  if (!DecodeHex(signature, raw_sig, true)) {
    return false;
  }
  std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)> ctx(
      EVP_MD_CTX_new(), EVP_MD_CTX_free);
  const auto transcript = nlohmann::json::array(
                              {"crossdesk.server-access.v1", id, public_key,
                               nonce})
                              .dump();
  return ctx &&
         EVP_DigestVerifyInit(ctx.get(), nullptr, nullptr, nullptr, key) == 1 &&
         EVP_DigestVerify(
             ctx.get(), raw_sig.data(), raw_sig.size(),
             reinterpret_cast<const unsigned char*>(transcript.data()),
             transcript.size()) == 1;
}

}  // namespace

ServerAccessConfig::ServerAccessConfig(std::vector<KeyEntry> entries) {
  if (entries.size() > kMaxKeys) {
    throw std::invalid_argument("invalid_access_keys");
  }
  entries_.reserve(entries.size());
  for (auto& entry : entries) {
    entry.label = ValidateLabel(entry.label);
    std::string canonical;
    auto handle = ParsePublicKeyHandle(Trim(entry.public_key), canonical);
    entry.public_key = std::move(canonical);
    if (!keys_.emplace(entry.public_key, std::move(handle)).second) {
      throw std::invalid_argument("duplicate_access_key");
    }
    entries_.push_back(std::move(entry));
  }
}

std::shared_ptr<ServerAccessConfig> ServerAccessConfig::FromEnvironment(
    const std::string& raw) {
  const auto trimmed = Trim(raw);
  if (trimmed.empty()) {
    return std::make_shared<ServerAccessConfig>();
  }
  if (trimmed.front() == '[') {
    const auto parsed = nlohmann::json::parse(trimmed, nullptr, false);
    if (parsed.is_discarded()) {
      throw std::invalid_argument("invalid_access_keys");
    }
    return FromJson(parsed);
  }
  std::vector<KeyEntry> entries;
  size_t start = 0;
  while (start <= trimmed.size()) {
    const auto comma = trimmed.find(',', start);
    const auto token = comma == std::string_view::npos
                           ? trimmed.substr(start)
                           : trimmed.substr(start, comma - start);
    entries.push_back(ParseTextEntry(token));
    if (comma == std::string_view::npos) break;
    start = comma + 1;
  }
  return std::make_shared<ServerAccessConfig>(std::move(entries));
}

std::shared_ptr<ServerAccessConfig> ServerAccessConfig::FromJson(
    const nlohmann::json& value) {
  if (!value.is_array() || value.size() > kMaxKeys) {
    throw std::invalid_argument("invalid_access_keys");
  }
  std::vector<KeyEntry> entries;
  entries.reserve(value.size());
  for (const auto& item : value) {
    if (item.is_string()) {
      entries.push_back(ParseTextEntry(item.get_ref<const std::string&>()));
      continue;
    }
    if (!item.is_object() || !item.contains("public_key") ||
        !item.at("public_key").is_string()) {
      throw std::invalid_argument("invalid_access_keys");
    }
    for (const auto& [field, _] : item.items()) {
      if (field != "public_key" && field != "label") {
        throw std::invalid_argument("invalid_access_keys");
      }
    }
    KeyEntry entry;
    if (item.contains("label")) {
      if (!item.at("label").is_string()) {
        throw std::invalid_argument("invalid_access_keys");
      }
      entry.label = item.at("label").get<std::string>();
    }
    entry.public_key = item.at("public_key").get<std::string>();
    entries.push_back(std::move(entry));
  }
  return std::make_shared<ServerAccessConfig>(std::move(entries));
}

nlohmann::json ServerAccessConfig::ToJson() const {
  auto out = nlohmann::json::array();
  for (const auto& entry : entries_) {
    out.push_back(
        {{"label", entry.label}, {"public_key", entry.public_key}});
  }
  return out;
}

bool ServerAccessConfig::Contains(const std::string& public_key) const {
  return keys_.find(public_key) != keys_.end();
}

bool ServerAccessConfig::VerifyAllowed(const std::string& id,
                                       const std::string& public_key,
                                       const std::string& nonce,
                                       const std::string& signature) const {
  if (!IsEnabled()) {
    return VerifySignature(id, public_key, nonce, signature);
  }
  const auto it = keys_.find(public_key);
  if (it == keys_.end()) return false;
  return VerifyWithHandle(it->second.get(), id, public_key, nonce, signature);
}

bool ServerAccessConfig::VerifySignature(const std::string& id,
                                         const std::string& public_key,
                                         const std::string& nonce,
                                         const std::string& signature) {
  std::array<unsigned char, 32> raw_key{};
  if (!DecodeHex(public_key, raw_key, true)) return false;
  std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> key(
      EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, nullptr, raw_key.data(),
                                  raw_key.size()),
      EVP_PKEY_free);
  return VerifyWithHandle(key.get(), id, public_key, nonce, signature);
}

ServerAccessConfig::GeneratedKeyPair ServerAccessConfig::GenerateKeyPair() {
  std::unique_ptr<EVP_PKEY_CTX, decltype(&EVP_PKEY_CTX_free)> ctx(
      EVP_PKEY_CTX_new_id(EVP_PKEY_ED25519, nullptr), EVP_PKEY_CTX_free);
  EVP_PKEY* raw_pkey = nullptr;
  if (!ctx || EVP_PKEY_keygen_init(ctx.get()) != 1 ||
      EVP_PKEY_keygen(ctx.get(), &raw_pkey) != 1 || !raw_pkey) {
    throw std::runtime_error("Failed to generate Ed25519 access keypair");
  }
  std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> pkey(raw_pkey,
                                                           EVP_PKEY_free);

  std::array<unsigned char, 32> seed{};
  std::array<unsigned char, 32> pub{};
  size_t seed_len = seed.size();
  size_t pub_len = pub.size();
  if (EVP_PKEY_get_raw_private_key(pkey.get(), seed.data(), &seed_len) != 1 ||
      seed_len != seed.size() ||
      EVP_PKEY_get_raw_public_key(pkey.get(), pub.data(), &pub_len) != 1 ||
      pub_len != pub.size()) {
    OPENSSL_cleanse(seed.data(), seed.size());
    throw std::runtime_error("Failed to export Ed25519 access keypair");
  }

  GeneratedKeyPair pair;
  pair.private_key = std::string(kPrivateKeyPrefix) + EncodeBase64Url32(seed);
  pair.public_key = EncodeHex(pub.data(), pub.size());
  OPENSSL_cleanse(seed.data(), seed.size());
  return pair;
}

std::optional<ServerAccessConfig::GeneratedKeyPair>
ServerAccessConfig::ParseClientPrivateKey(std::string_view input) {
  const auto trimmed = Trim(input);
  if (trimmed.empty()) return std::nullopt;

  std::array<unsigned char, 32> seed{};
  bool decoded = false;
  if (StartsWithIgnoreCase(trimmed, kPrivateKeyPrefix)) {
    decoded =
        DecodeBase64Seed32(trimmed.substr(sizeof(kPrivateKeyPrefix) - 1), seed);
  } else if (trimmed.size() == 64) {
    decoded = DecodeHex(trimmed, seed, false);
  }
  if (!decoded) {
    OPENSSL_cleanse(seed.data(), seed.size());
    return std::nullopt;
  }

  std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> pkey(
      EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, nullptr, seed.data(),
                                   seed.size()),
      EVP_PKEY_free);
  std::array<unsigned char, 32> pub{};
  size_t pub_len = pub.size();
  if (!pkey ||
      EVP_PKEY_get_raw_public_key(pkey.get(), pub.data(), &pub_len) != 1 ||
      pub_len != pub.size()) {
    OPENSSL_cleanse(seed.data(), seed.size());
    return std::nullopt;
  }

  GeneratedKeyPair pair;
  pair.private_key = std::string(kPrivateKeyPrefix) + EncodeBase64Url32(seed);
  pair.public_key = EncodeHex(pub.data(), pub.size());
  OPENSSL_cleanse(seed.data(), seed.size());
  return pair;
}

std::optional<std::string> ServerAccessConfig::SignChallenge(
    std::string_view client_private_key, const std::string& id,
    const std::string& nonce) {
  if (!IsCanonicalHex(nonce, 32)) return std::nullopt;
  const auto trimmed = Trim(client_private_key);
  std::array<unsigned char, 32> seed{};
  bool decoded = false;
  if (StartsWithIgnoreCase(trimmed, kPrivateKeyPrefix)) {
    decoded =
        DecodeBase64Seed32(trimmed.substr(sizeof(kPrivateKeyPrefix) - 1), seed);
  } else if (trimmed.size() == 64) {
    decoded = DecodeHex(trimmed, seed, false);
  }
  if (!decoded) {
    OPENSSL_cleanse(seed.data(), seed.size());
    return std::nullopt;
  }

  std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> pkey(
      EVP_PKEY_new_raw_private_key(EVP_PKEY_ED25519, nullptr, seed.data(),
                                   seed.size()),
      EVP_PKEY_free);
  OPENSSL_cleanse(seed.data(), seed.size());
  if (!pkey) return std::nullopt;

  std::array<unsigned char, 32> pub{};
  size_t pub_len = pub.size();
  if (EVP_PKEY_get_raw_public_key(pkey.get(), pub.data(), &pub_len) != 1 ||
      pub_len != pub.size()) {
    return std::nullopt;
  }
  const std::string pub_hex = EncodeHex(pub.data(), pub.size());
  const auto transcript = nlohmann::json::array(
                              {"crossdesk.server-access.v1", id, pub_hex, nonce})
                              .dump();

  std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)> ctx(
      EVP_MD_CTX_new(), EVP_MD_CTX_free);
  std::array<unsigned char, 64> sig{};
  size_t sig_len = sig.size();
  if (!ctx ||
      EVP_DigestSignInit(ctx.get(), nullptr, nullptr, nullptr, pkey.get()) !=
          1 ||
      EVP_DigestSign(
          ctx.get(), sig.data(), &sig_len,
          reinterpret_cast<const unsigned char*>(transcript.data()),
          transcript.size()) != 1 ||
      sig_len != sig.size()) {
    return std::nullopt;
  }
  return EncodeHex(sig.data(), sig.size());
}

bool ServerAccessConfig::IsCanonicalHex(std::string_view text,
                                        size_t byte_count) {
  return text.size() == byte_count * 2 &&
         std::all_of(text.begin(), text.end(), [](char c) {
           return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
         });
}
