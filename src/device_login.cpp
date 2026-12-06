#include "signal_negotiation.h"

#include <openssl/evp.h>
#include <openssl/rand.h>

#include <algorithm>
#include <array>
#include <memory>

#include "controller_identity.h"

namespace {
bool Hex(const std::string& text, size_t bytes) {
  return text.size() == bytes * 2 && std::all_of(text.begin(), text.end(),
      [](char c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'); });
}
std::string Nonce() {
  std::array<unsigned char, 32> bytes{};
  if (RAND_bytes(bytes.data(), bytes.size()) != 1) return {};
  constexpr char digits[] = "0123456789abcdef";
  std::string result;
  for (const auto byte : bytes) {
    result += digits[byte >> 4]; result += digits[byte & 15];
  }
  return result;
}
template <size_t N> std::array<unsigned char, N> Decode(const std::string& text) {
  std::array<unsigned char, N> bytes{};
  auto digit = [](char c) { return c <= '9' ? c - '0' : c - 'a' + 10; };
  for (size_t i = 0; i < N; ++i)
    bytes[i] = (digit(text[2 * i]) << 4) | digit(text[2 * i + 1]);
  return bytes;
}
bool Verify(const std::string& id, const std::string& public_key,
            const std::string& nonce, const std::string& signature) {
  if (!Hex(public_key, 32) || !Hex(signature, 64)) return false;
  const auto raw_key = Decode<32>(public_key);
  const auto raw_signature = Decode<64>(signature);
  std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> key(
      EVP_PKEY_new_raw_public_key(EVP_PKEY_ED25519, nullptr, raw_key.data(), raw_key.size()),
      EVP_PKEY_free);
  std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)> context(EVP_MD_CTX_new(), EVP_MD_CTX_free);
  const auto transcript = json::array({"crossdesk.device-login.v1", id, public_key, nonce}).dump();
  return key && context &&
      EVP_DigestVerifyInit(context.get(), nullptr, nullptr, nullptr, key.get()) == 1 &&
      EVP_DigestVerify(context.get(), raw_signature.data(), raw_signature.size(),
          reinterpret_cast<const unsigned char*>(transcript.data()), transcript.size()) == 1;
}

bool ParseProof(const json& proof, std::string& public_key, bool& has_signature,
                std::string& nonce, std::string& signature) {
  if (!proof.is_object() ||
      !proof.contains("version") || !proof.at("version").is_number_integer() ||
      proof.at("version") != 1 || !proof.contains("public_key") ||
      !proof.at("public_key").is_string()) {
    return false;
  }
  public_key = proof.at("public_key").get<std::string>();
  if (!Hex(public_key, 32)) return false;
  has_signature = proof.contains("signature");
  if (!has_signature) {
    return proof.size() == 2 && !proof.contains("nonce");
  }
  if (proof.size() != 4 || !proof.contains("nonce") ||
      !proof.at("nonce").is_string() || !proof.at("signature").is_string()) {
    return false;
  }
  nonce = proof.at("nonce").get<std::string>();
  signature = proof.at("signature").get<std::string>();
  return Hex(nonce, 32) && Hex(signature, 64);
}
}  // namespace

bool SignalNegotiation::LoginWithKey(websocketpp::connection_hdl hdl,
    const json& request, const std::string& source, const CredentialDispatch& dispatch,
    std::function<void()> on_login) {
  json failure{{"type", "login"}, {"user_id", ""}, {"status", "fail"},
               {"reason", "Authentication failed"}, {"error_code", "AUTHENTICATION_FAILED"}};
  auto reject = [&] { send_msg_(hdl, failure); return false; };
  try {
    const bool has_device_key = request.contains("device_key");
    const bool has_access_key = request.contains("access_key");
    if (!has_device_key && !has_access_key) return reject();
    if (AccessRequired() && !has_access_key) {
      failure["reason"] = "Server access key required";
      failure["error_code"] = "SERVER_ACCESS_KEY_REQUIRED";
      failure["access_key_version"] = 1;
      return reject();
    }

    const auto identity = request.at("user_id").get<std::string>();
    const auto at = identity.find('@');
    const auto id = identity.substr(0, at);
    const bool controller = id.rfind("C-", 0) == 0;
    const auto device_id = controller ? id.substr(2) : id;
    const auto password = at == std::string::npos ? "" : identity.substr(at + 1);
    if (id.size() > 128 || password.size() > 256 || identity.find('\0') != std::string::npos ||
        (controller && (device_id.empty() || device_id.rfind("C-", 0) == 0)) ||
        IsTemporaryControllerId(device_id) ||
        (has_device_key && IsTemporaryControllerRegistration(device_id)))
      return reject();

    std::string device_pk, device_nonce, device_sig;
    bool device_signed = false;
    if (has_device_key &&
        !ParseProof(request.at("device_key"), device_pk, device_signed,
                    device_nonce, device_sig)) {
      return reject();
    }

    std::string access_pk, access_nonce, access_sig;
    bool access_signed = false;
    if (has_access_key &&
        !ParseProof(request.at("access_key"), access_pk, access_signed,
                    access_nonce, access_sig)) {
      return reject();
    }

    if (has_device_key && has_access_key && device_signed != access_signed) {
      return reject();
    }
    const bool signed_step = has_device_key ? device_signed : access_signed;
    const std::string source_key = source.empty() ? "unknown" : source;
    const auto now = std::chrono::steady_clock::now();

    if (!signed_step) {
      if (at != std::string::npos || request.contains("reconnect_token")) {
        return reject();
      }
      if (has_access_key) {
        const int cooldown =
            access_key_limiter_.CooldownRemaining(source_key, source_key);
        if (cooldown > 0) {
          failure["reason"] = "Too many authentication attempts";
          failure["error_code"] = "AUTHENTICATION_THROTTLED";
          failure["retry_after"] = cooldown;
          return reject();
        }
      }
      const int retry = key_login_limiter_.Admit(source);
      if (retry) {
        failure["error_code"] = "CREDENTIAL_RATE_LIMITED";
        failure["retry_after"] = retry;
        return reject();
      }
      if (now >= next_login_challenge_cleanup_) {
        for (auto it = login_challenges_.begin(); it != login_challenges_.end();) {
          if (it->first.expired() || now >= it->second.expires) it = login_challenges_.erase(it);
          else ++it;
        }
        next_login_challenge_cleanup_ = now + std::chrono::seconds(1);
      }
      if (login_challenges_.size() >= 16384 && !login_challenges_.count(hdl))
        return reject();
      auto nonce = Nonce();
      if (nonce.empty()) return reject();
      login_challenges_[hdl] = {id, device_pk, access_pk, nonce,
                                now + std::chrono::seconds(10)};

      json challenge_reply = {{"type", "login_challenge"},
                              {"user_id", id},
                              {"nonce", nonce}};
      if (has_access_key) {
        challenge_reply["access_key_version"] = 1;
      }
      if (has_device_key) {
        challenge_reply["device_key_version"] = 1;
        // Skip SQLite lookups on unverified access keys to prevent device-ID
        // enumeration before Step 2 validates possession of an allowed key.
        bool password_required = false;
        if (!controller && !id.empty() &&
            (!AccessRequired() || access_config_->Contains(access_pk))) {
          const auto key = device_db_manager_->ReadLoginPublicKey(device_id);
          password_required = !key || key->empty();
        }
        challenge_reply["password_required"] = password_required;
      }
      send_msg_(hdl, std::move(challenge_reply));
      return false;
    }

    auto it = login_challenges_.find(hdl);
    if (it == login_challenges_.end()) return reject();
    auto challenge = std::move(it->second);
    login_challenges_.erase(it);  // Consume before verification, including failures.
    if (now >= challenge.expires || id != challenge.id ||
        device_pk != challenge.public_key ||
        access_pk != challenge.access_public_key) {
      return reject();
    }
    if (has_device_key && device_nonce != challenge.nonce) return reject();
    if (has_access_key && access_nonce != challenge.nonce) return reject();

    if (has_access_key) {
      const auto policy = access_config_;
      const auto check = access_key_limiter_.Verify(
          source_key, source_key, [&] {
            return policy ? policy->VerifyAllowed(id, access_pk, challenge.nonce,
                                                  access_sig)
                          : ServerAccessConfig::VerifySignature(
                                id, access_pk, challenge.nonce, access_sig);
          });
      if (check.retry_after > 0) {
        failure["reason"] = "Too many authentication attempts";
        failure["error_code"] = "AUTHENTICATION_THROTTLED";
        failure["retry_after"] = check.retry_after;
        return reject();
      }
      if (!check.authenticated) {
        failure["reason"] = "Invalid server access key";
        failure["error_code"] = "SERVER_ACCESS_KEY_INVALID";
        failure["access_key_version"] = 1;
        return reject();
      }
    }

    if (has_device_key) {
      if (!Verify(id, device_pk, challenge.nonce, device_sig)) return reject();
      auto completed = std::make_shared<bool>(false);
      auto finish = [this, hdl, request, id, device_pk, access_pk, completed,
                     on_login](const DeviceCredential& credential,
                               bool registration) {
        *completed = CompleteLogin(hdl, request, id, credential, registration,
                                   std::nullopt, device_pk, access_pk);
        if (*completed && on_login) on_login();
      };
      if (id.empty()) {
        if (!password.empty()) return reject();
        RegisterDevice(hdl, source, id, failure, dispatch, finish, device_pk);
      } else {
        const auto bound = device_db_manager_->ReadLoginPublicKey(device_id);
        if (!bound) return reject();
        if (!bound->empty()) {
          if (*bound != device_pk || !password.empty()) return reject();
          // No password hash, password failure counter or password worker queue.
          finish({id, "", false}, false);
        } else {
          // Controller connections may only reuse an already-bound identity.
          // Migration is performed by the owning device's normal login.
          if (controller) return reject();
          // Only the first binding uses legacy credentials. Never replace a key.
          AuthenticateDevice(hdl, source, id, password, failure,
              DeviceAuthLimiter::Operation::DeviceKeyBinding, dispatch,
              [id, finish] {
                finish({id, "", false}, false);
              }, device_pk);
        }
      }
      return *completed;
    }

    // Access-key-verified login without a device_key (mobile, Web, CLI, or legacy).
    const auto login_key = device_db_manager_->ReadLoginPublicKey(device_id);
    if (login_key && !login_key->empty()) {
      failure["reason"] = "Device key authentication required";
      failure["error_code"] = "DEVICE_KEY_REQUIRED";
      return reject();
    }

    auto completed = std::make_shared<bool>(false);
    auto finish = [this, hdl, request, id, access_pk, completed, on_login](
                      const DeviceCredential& credential, bool registration) {
      *completed = CompleteLogin(hdl, request, id, credential, registration,
                                 std::nullopt, "", access_pk);
      if (*completed && on_login) on_login();
    };
    if (request.contains("reconnect_token")) {
      const auto version = request.find("reconnect_version");
      std::optional<int64_t> expires;
      if (version != request.end() && version->is_number_integer() &&
          *version == 1 && request["reconnect_token"].is_string() &&
          at == std::string::npos) {
        expires = device_db_manager_->VerifyReconnectCredential(
            id, request["reconnect_token"].get<std::string>());
      }
      if (!expires) {
        failure["reconnect_rejected"] = true;
        return reject();
      }
      *completed = CompleteLogin(hdl, request, id, {id, "", false}, false,
                                 expires, "", access_pk);
      if (*completed && on_login) on_login();
    } else if (controller) {
      finish({id, "", false}, false);
    } else if (id.empty() || IsTemporaryControllerRegistration(id)) {
      if (!password.empty()) return reject();
      RegisterDevice(hdl, source, id, failure, dispatch, finish);
    } else {
      AuthenticateDevice(
          hdl, source, id, password, failure,
          DeviceAuthLimiter::Operation::DeviceLogin, dispatch,
          [finish, id] { finish({id, "", false}, false); });
    }
    return *completed;
  } catch (const std::exception&) {
    return reject();
  }
}
