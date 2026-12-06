/*
 * @Author: DI JUNKUN
 * @Date: 2026-12-06
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _SERVER_ACCESS_CONFIG_H_
#define _SERVER_ACCESS_CONFIG_H_

#include <cstddef>
#include <cstdint>
#include <memory>
#include <nlohmann/json.hpp>
#include <optional>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

struct evp_pkey_st;

class ServerAccessConfig {
 public:
  static constexpr size_t kMaxKeys = 32;
  static constexpr size_t kMaxLabelBytes = 64;

  struct KeyEntry {
    std::string label;
    std::string public_key;

    bool operator==(const KeyEntry& other) const {
      return label == other.label && public_key == other.public_key;
    }
  };

  struct GeneratedKeyPair {
    std::string private_key;  // "cdsk_" + 43-char Base64URL seed
    std::string public_key;   // 64-char lowercase hex Ed25519 public key
  };

  ServerAccessConfig() = default;
  explicit ServerAccessConfig(std::vector<KeyEntry> entries);

  static std::shared_ptr<ServerAccessConfig> FromEnvironment(
      const std::string& raw);
  static std::shared_ptr<ServerAccessConfig> FromJson(
      const nlohmann::json& value);

  bool IsEnabled() const noexcept { return !entries_.empty(); }
  size_t Size() const noexcept { return entries_.size(); }
  const std::vector<KeyEntry>& Entries() const noexcept { return entries_; }
  nlohmann::json ToJson() const;

  bool Contains(const std::string& public_key) const;
  bool IsAllowed(const std::string& verified_public_key) const {
    return !IsEnabled() ||
           (!verified_public_key.empty() && Contains(verified_public_key));
  }

  // Verify an Ed25519 signature over ["crossdesk.server-access.v1", id, public_key, nonce].
  bool VerifyAllowed(const std::string& id, const std::string& public_key,
                     const std::string& nonce,
                     const std::string& signature) const;
  static bool VerifySignature(const std::string& id,
                              const std::string& public_key,
                              const std::string& nonce,
                              const std::string& signature);

  static GeneratedKeyPair GenerateKeyPair();
  static std::optional<GeneratedKeyPair> ParseClientPrivateKey(
      std::string_view input);
  static std::optional<std::string> SignChallenge(
      std::string_view client_private_key, const std::string& id,
      const std::string& nonce);
  static bool IsCanonicalHex(std::string_view text, size_t byte_count);

 private:
  using KeyPtr = std::shared_ptr<evp_pkey_st>;
  std::vector<KeyEntry> entries_;
  std::unordered_map<std::string, KeyPtr> keys_;
};

#endif  // _SERVER_ACCESS_CONFIG_H_
