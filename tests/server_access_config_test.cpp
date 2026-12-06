#include "server_access_config.h"

#include <iostream>
#include <stdexcept>
#include <string>

namespace {

template <typename Fn>
bool ExpectThrows(Fn&& fn, const std::string& expected_what) {
  try {
    fn();
  } catch (const std::invalid_argument& e) {
    return expected_what.empty() || std::string(e.what()) == expected_what;
  }
  return false;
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

  // 1. Keypair generation and client key round-trip.
  const auto kp1 = ServerAccessConfig::GenerateKeyPair();
  const auto kp2 = ServerAccessConfig::GenerateKeyPair();
  expect(kp1.private_key.rfind("cdsk_", 0) == 0 && kp1.private_key.size() == 48,
         "generated private key uses cdsk_ prefix and 43-char base64url seed");
  expect(ServerAccessConfig::IsCanonicalHex(kp1.public_key, 32),
         "generated public key is 64 lowercase hex chars");
  expect(kp1.public_key != kp2.public_key && kp1.private_key != kp2.private_key,
         "distinct generated keypairs differ");

  const auto parsed_kp1 = ServerAccessConfig::ParseClientPrivateKey(
      "  " + kp1.private_key + " \n");
  expect(parsed_kp1.has_value() && parsed_kp1->public_key == kp1.public_key &&
             parsed_kp1->private_key == kp1.private_key,
         "ParseClientPrivateKey derives matching public key from cdsk_ seed");
  expect(!ServerAccessConfig::ParseClientPrivateKey("cdsk_short").has_value(),
         "ParseClientPrivateKey rejects truncated cdsk_ key");

  // 2. Environment parsing: empty, labeled CSV, uppercase hex normalization, JSON.
  const auto open_cfg = ServerAccessConfig::FromEnvironment("   \t\n ");
  expect(!open_cfg->IsEnabled() && open_cfg->Size() == 0,
         "blank environment keeps access control disabled");
  expect(open_cfg->IsAllowed("") && open_cfg->IsAllowed(kp1.public_key),
         "disabled config allows both empty and verified keys");

  std::string upper_pk1 = kp1.public_key;
  for (char& c : upper_pk1) {
    if (c >= 'a' && c <= 'f') c = static_cast<char>(c - 'a' + 'A');
  }
  const auto csv_cfg = ServerAccessConfig::FromEnvironment(
      "office:" + upper_pk1 + ", " + kp2.public_key);
  expect(csv_cfg->IsEnabled() && csv_cfg->Size() == 2,
         "CSV environment enables access control with 2 keys");
  expect(csv_cfg->Contains(kp1.public_key) && csv_cfg->Contains(kp2.public_key),
         "CSV environment normalizes uppercase public key to lowercase hex");
  expect(csv_cfg->Entries()[0].label == "office" &&
             csv_cfg->Entries()[1].label.empty(),
         "CSV environment preserves optional label");
  expect(!csv_cfg->IsAllowed("") && csv_cfg->IsAllowed(kp1.public_key),
         "enabled config rejects empty key and allows configured key");

  const auto json_cfg = ServerAccessConfig::FromJson(csv_cfg->ToJson());
  expect(json_cfg->Entries() == csv_cfg->Entries(),
         "JSON serialization round-trips key entries");

  // 3. Fail-closed validation: reject private keys, duplicates, malformed entries, >32 keys.
  expect(ExpectThrows(
             [&] { ServerAccessConfig::FromEnvironment(kp1.private_key); },
             "private_access_key_rejected"),
         "environment parser rejects accidentally pasted cdsk_ private key");
  expect(ExpectThrows(
             [&] {
               ServerAccessConfig::FromJson(nlohmann::json::array(
                   {{{"label", "bad"}, {"public_key", kp1.private_key}}}));
             },
             "private_access_key_rejected"),
         "JSON parser rejects accidentally pasted cdsk_ private key");
  expect(ExpectThrows(
             [&] {
               ServerAccessConfig::FromEnvironment(kp1.public_key + "," +
                                                   upper_pk1);
             },
             "duplicate_access_key"),
         "duplicate public keys are rejected even with mixed case");
  expect(ExpectThrows(
             [] { ServerAccessConfig::FromEnvironment("1234abcd"); },
             "invalid_access_keys"),
         "truncated hex public key is rejected");
  expect(ExpectThrows(
             [&] { ServerAccessConfig::FromEnvironment(kp1.public_key + ","); },
             "invalid_access_keys"),
         "trailing empty CSV item is rejected");

  nlohmann::json too_many = nlohmann::json::array();
  for (size_t i = 0; i < ServerAccessConfig::kMaxKeys + 1; ++i) {
    const auto extra = ServerAccessConfig::GenerateKeyPair();
    too_many.push_back(extra.public_key);
  }
  expect(ExpectThrows([&] { ServerAccessConfig::FromJson(too_many); },
                      "invalid_access_keys"),
         "more than 32 public keys are rejected");

  // 4. Challenge signing, verification, domain separation, and revocation.
  const std::string nonce(64, 'a');
  const auto sig1 =
      ServerAccessConfig::SignChallenge(kp1.private_key, "123456789", nonce);
  expect(sig1.has_value() && ServerAccessConfig::IsCanonicalHex(*sig1, 64),
         "SignChallenge produces 128-char lowercase hex signature");

  const auto single_cfg = ServerAccessConfig::FromEnvironment(kp1.public_key);
  expect(single_cfg->VerifyAllowed("123456789", kp1.public_key, nonce, *sig1),
         "VerifyAllowed accepts valid signature from authorized key");
  expect(!single_cfg->VerifyAllowed("999999999", kp1.public_key, nonce, *sig1),
         "VerifyAllowed rejects tampered identity prefix");
  expect(!single_cfg->VerifyAllowed("123456789", kp1.public_key,
                                    std::string(64, 'b'), *sig1),
         "VerifyAllowed rejects mismatched nonce");

  const auto sig2 =
      ServerAccessConfig::SignChallenge(kp2.private_key, "123456789", nonce);
  expect(sig2.has_value(), "second key signs challenge");
  expect(!single_cfg->VerifyAllowed("123456789", kp2.public_key, nonce, *sig2),
         "VerifyAllowed rejects valid signature from unauthorized key");
  expect(open_cfg->VerifyAllowed("123456789", kp2.public_key, nonce, *sig2),
         "disabled config still verifies cryptographic signature self-consistency");

  return failures == 0 ? 0 : 1;
}
