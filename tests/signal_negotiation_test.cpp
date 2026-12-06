#include "signal_negotiation.h"

#include <chrono>
#include <filesystem>
#include <functional>
#include <iostream>
#include <memory>
#include <string>
#include <vector>

#include "device_db_manager.h"
#include "server_access_config.h"
#include "transmission_manager.h"

#include <openssl/evp.h>

int main() {
  int failures = 0;

  auto expect = [&failures](bool condition, const std::string& message) {
    if (!condition) {
      std::cerr << "FAIL: " << message << std::endl;
      ++failures;
    }
  };

  const auto db_path =
      std::filesystem::temp_directory_path() /
      ("crossdesk_signal_negotiation_test_" +
       std::to_string(std::chrono::steady_clock::now()
                          .time_since_epoch()
                          .count()) +
       ".db");

  {
    DeviceDBManager db(db_path.string());
    DeviceCredential offline_host = db.AddDevice("", "");
    expect(!offline_host.device_id.empty(), "test host device is registered");
    expect(!offline_host.password.empty(), "test host password is registered");

    auto transmission = std::make_shared<TransmissionManager>();
    auto turn_issuer = std::make_shared<TurnCredentialIssuer>(
        "test-turn-secret", "turn.example.com", 3478, 3600);
    SignalNegotiation negotiation(transmission, &db, turn_issuer);

    std::vector<json> sent_messages;
    auto requester_connection = std::make_shared<int>(1);
    websocketpp::connection_hdl requester_hdl(requester_connection);
    transmission->BindUserToWsHandle("C-controller", requester_hdl);
    negotiation.SetSendMsgCallback(
        [&](websocketpp::connection_hdl, json message) {
          sent_messages.push_back(message);
        });

    json request = {
        {"type", "join_transmission"},
        {"user_id", "C-controller"},
        {"transmission_id", offline_host.device_id + "@" +
                                offline_host.password},
    };

    negotiation.join_transmission(requester_hdl, request);

    expect(sent_messages.size() == 1,
           "offline host join sends one failure response to requester");
    if (!sent_messages.empty()) {
      expect(sent_messages[0].value("type", "") == "user_join_transmission",
             "offline host join response has user_join_transmission type");
      expect(sent_messages[0].value("status", "") == "failed",
             "offline host join response fails");
      expect(sent_messages[0].value("reason", "") == "Remote unavailable",
             "offline host join response reports remote unavailable");
    }

    sent_messages.clear();
    auto attacker_connection = std::make_shared<int>(2);
    websocketpp::connection_hdl attacker_hdl(attacker_connection);
    json login_with_wrong_password = {
        {"type", "login"},
        {"user_id", offline_host.device_id + "@attacker-password"},
    };

    negotiation.login_user(attacker_hdl, login_with_wrong_password);

    expect(sent_messages.size() == 1,
           "wrong device password login sends one response");
    if (!sent_messages.empty()) {
      expect(sent_messages[0].value("type", "") == "login",
             "wrong device password login response has login type");
      expect(sent_messages[0].value("status", "") == "fail",
             "wrong device password login fails");
      expect(sent_messages[0].value("reason", "") == "Authentication failed",
             "wrong device password login reports a generic reason");
    }
    expect(db.VerifyDevice(offline_host.device_id, offline_host.password) == 0,
           "wrong device password login does not replace original password");
    expect(db.VerifyDevice(offline_host.device_id, "attacker-password") != 0,
           "wrong device password is not accepted after failed login");

    sent_messages.clear();
    negotiation.change_password(
        attacker_hdl,
        {{"type", "change_password"}, {"new_password", "654321"}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "fail" &&
               sent_messages[0].value("reason", "") ==
                   "Missing or invalid request ID",
           "password change requires a request id");

    sent_messages.clear();
    negotiation.change_password(
        attacker_hdl,
        {{"type", "change_password"},
         {"request_id", "unauthenticated"},
         {"new_password", "654321"}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "fail" &&
               sent_messages[0].value("reason", "") == "Not authenticated",
           "unauthenticated connection cannot change a device password");
    expect(db.VerifyDevice(offline_host.device_id, offline_host.password) == 0,
           "unauthenticated password change leaves the password unchanged");

    sent_messages.clear();
    auto controller_connection = std::make_shared<int>(5);
    websocketpp::connection_hdl controller_hdl(controller_connection);
    transmission->BindUserToWsHandle("C-controller", controller_hdl);
    negotiation.change_password(
        controller_hdl,
        {{"type", "change_password"},
         {"request_id", "controller"},
         {"new_password", "654321"}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "fail",
           "temporary controller identity cannot change a device password");
    expect(db.VerifyDevice(offline_host.device_id, offline_host.password) == 0,
           "controller password change leaves the device password unchanged");

    sent_messages.clear();
    auto authenticated_connection = std::make_shared<int>(3);
    websocketpp::connection_hdl authenticated_hdl(authenticated_connection);
    json valid_login = {
        {"type", "login"},
        {"user_id", offline_host.device_id + "@" + offline_host.password},
    };
    negotiation.login_user(authenticated_hdl, valid_login);

    expect(sent_messages.size() == 1,
           "successful login sends one response");
    if (!sent_messages.empty()) {
      const json& response = sent_messages[0];
      expect(response.value("status", "") == "success",
             "valid device password login succeeds");
      expect(response.contains("turn") && response["turn"].is_object(),
             "successful login includes dynamic TURN credentials");
      if (response.contains("turn") && response["turn"].is_object()) {
        const json& turn = response["turn"];
        expect(turn.value("host", "") == "turn.example.com",
               "TURN response includes configured public host");
        expect(turn.value("port", 0) == 3478,
               "TURN response includes configured port");
        const std::string username = turn.value("username", "");
        expect(username.size() > offline_host.device_id.size() + 1 &&
                   username.substr(username.size() -
                                   offline_host.device_id.size() - 1) ==
                       ":" + offline_host.device_id,
               "TURN username is scoped to the authenticated device");
        expect(!turn.value("password", "").empty(),
               "TURN response includes a temporary password");
      }
    }

    sent_messages.clear();
    negotiation.turn_credentials(authenticated_hdl,
                                 {{"type", "turn_credentials"}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "success" &&
               sent_messages[0].contains("turn"),
           "authenticated client can explicitly refresh TURN credentials");

    sent_messages.clear();
    negotiation.change_password(
        authenticated_hdl,
        {{"type", "change_password"},
         {"request_id", "malformed"},
         {"new_password", "short"}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "fail",
           "authenticated client cannot set a malformed password");
    expect(db.VerifyDevice(offline_host.device_id, offline_host.password) == 0,
           "malformed password change leaves the password unchanged");

    sent_messages.clear();
    const std::string new_password = "654321";
    negotiation.change_password(
        authenticated_hdl,
        {{"type", "change_password"},
         {"request_id", "successful"},
         {"new_password", new_password}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("type", "") == "change_password" &&
               sent_messages[0].value("status", "") == "success" &&
               sent_messages[0].value("request_id", "") == "successful" &&
               sent_messages[0].value("user_id", "") == offline_host.device_id,
           "authenticated device can change its own password");
    expect(db.VerifyDevice(offline_host.device_id, offline_host.password) != 0,
           "old password is rejected after a successful password change");
    expect(db.VerifyDevice(offline_host.device_id, new_password) == 0,
           "new password is accepted after a successful password change");

    sent_messages.clear();
    auto relogin_connection = std::make_shared<int>(4);
    websocketpp::connection_hdl relogin_hdl(relogin_connection);
    negotiation.login_user(
        relogin_hdl,
        {{"type", "login"},
         {"user_id", offline_host.device_id + "@" + new_password}});
    expect(sent_messages.size() == 1 &&
               sent_messages[0].value("status", "") == "success",
           "device can log in again with its changed password");

    // --- Server Ed25519 access key admission tests ---
    const auto access_kp1 = ServerAccessConfig::GenerateKeyPair();
    const auto access_kp2 = ServerAccessConfig::GenerateKeyPair();
    negotiation.SetAccessConfig(
        ServerAccessConfig::FromEnvironment("team-a:" + access_kp1.public_key));

    // 1. All unauthenticated login flavors are blocked without touching TURN issuance.
    for (const std::string& blocked_id :
         {std::string(""), std::string("web"), std::string("cli"),
          std::string("C-unverified"),
          offline_host.device_id + "@" + new_password}) {
      sent_messages.clear();
      auto blocked_conn = std::make_shared<int>(100);
      websocketpp::connection_hdl blocked_hdl(blocked_conn);
      const bool ok = negotiation.login_user(
          blocked_hdl, {{"type", "login"}, {"user_id", blocked_id}},
          "198.51.100.10");
      expect(!ok && sent_messages.size() == 1 &&
                 sent_messages[0].value("status", "") == "fail" &&
                 sent_messages[0].value("error_code", "") ==
                     "SERVER_ACCESS_KEY_REQUIRED" &&
                 sent_messages[0].value("access_key_version", 0) == 1 &&
                 !sent_messages[0].contains("turn"),
             "access-protected server blocks unauthenticated login for [" +
                 blocked_id + "]");
    }

    // 2. 1-RTT access_key login for existing password device and web controller.
    {
      sent_messages.clear();
      auto ak_conn = std::make_shared<int>(101);
      websocketpp::connection_hdl ak_hdl(ak_conn);
      expect(!negotiation.login_user(
                 ak_hdl,
                 {{"type", "login"},
                  {"user_id", offline_host.device_id},
                  {"access_key",
                   {{"version", 1}, {"public_key", access_kp1.public_key}}}},
                 "198.51.100.11"),
             "Step 1 access_key login returns challenge");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("type", "") == "login_challenge" &&
                 sent_messages[0].value("access_key_version", 0) == 1 &&
                 !sent_messages[0].contains("password_required"),
             "Step 1 access_key-only challenge omits device_key fields");
      const std::string nonce = sent_messages[0].value("nonce", "");
      const auto sig = ServerAccessConfig::SignChallenge(
          access_kp1.private_key, offline_host.device_id, nonce);
      expect(sig.has_value(), "client signs access_key challenge");

      sent_messages.clear();
      expect(negotiation.login_user(
                 ak_hdl,
                 {{"type", "login"},
                  {"user_id", offline_host.device_id + "@" + new_password},
                  {"access_key",
                   {{"version", 1},
                    {"public_key", access_kp1.public_key},
                    {"nonce", nonce},
                    {"signature", *sig}}}},
                 "198.51.100.11"),
             "Step 2 access_key + password login succeeds");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("status", "") == "success" &&
                 sent_messages[0].value("access_key_version", 0) == 1 &&
                 sent_messages[0].contains("turn") &&
                 negotiation.VerifiedAccessKey(ak_hdl) == access_kp1.public_key,
             "Step 2 records verified access key and issues TURN credentials");
    }

    // 3. Combined 1-RTT device_key + access_key registration & anti-oracle check.
    {
      std::unique_ptr<EVP_PKEY_CTX, decltype(&EVP_PKEY_CTX_free)> kctx(
          EVP_PKEY_CTX_new_id(EVP_PKEY_ED25519, nullptr), EVP_PKEY_CTX_free);
      EVP_PKEY* raw_dev_key = nullptr;
      expect(kctx && EVP_PKEY_keygen_init(kctx.get()) == 1 &&
                 EVP_PKEY_keygen(kctx.get(), &raw_dev_key) == 1,
             "generate test Ed25519 device_key");
      std::unique_ptr<EVP_PKEY, decltype(&EVP_PKEY_free)> dev_key(
          raw_dev_key, EVP_PKEY_free);
      unsigned char dev_pub_raw[32]{};
      size_t dev_pub_len = sizeof(dev_pub_raw);
      EVP_PKEY_get_raw_public_key(dev_key.get(), dev_pub_raw, &dev_pub_len);
      constexpr char kHex[] = "0123456789abcdef";
      std::string dev_pub_hex;
      for (unsigned char b : dev_pub_raw) {
        dev_pub_hex.push_back(kHex[b >> 4]);
        dev_pub_hex.push_back(kHex[b & 0x0f]);
      }

      // Unknown access_kp2 must NOT leak password_required=true on legacy offline_host!
      sent_messages.clear();
      auto probe_conn = std::make_shared<int>(102);
      websocketpp::connection_hdl probe_hdl(probe_conn);
      negotiation.login_user(
          probe_hdl,
          {{"type", "login"},
           {"user_id", offline_host.device_id},
           {"device_key", {{"version", 1}, {"public_key", dev_pub_hex}}},
           {"access_key",
            {{"version", 1}, {"public_key", access_kp2.public_key}}}},
          "198.51.100.12");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("type", "") == "login_challenge" &&
                 sent_messages[0].value("password_required", true) == false,
             "unverified access_key suppresses SQLite password_required oracle");
      const std::string probe_nonce = sent_messages[0].value("nonce", "");
      const auto probe_access_sig = ServerAccessConfig::SignChallenge(
          access_kp2.private_key, offline_host.device_id, probe_nonce);
      const std::string probe_dev_transcript =
          json::array({"crossdesk.device-login.v1", offline_host.device_id,
                       dev_pub_hex, probe_nonce})
              .dump();
      std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)> mctx(
          EVP_MD_CTX_new(), EVP_MD_CTX_free);
      unsigned char dev_sig_raw[64]{};
      size_t dev_sig_len = sizeof(dev_sig_raw);
      EVP_DigestSignInit(mctx.get(), nullptr, nullptr, nullptr, dev_key.get());
      EVP_DigestSign(
          mctx.get(), dev_sig_raw, &dev_sig_len,
          reinterpret_cast<const unsigned char*>(probe_dev_transcript.data()),
          probe_dev_transcript.size());
      std::string probe_dev_sig;
      for (unsigned char b : dev_sig_raw) {
        probe_dev_sig.push_back(kHex[b >> 4]);
        probe_dev_sig.push_back(kHex[b & 0x0f]);
      }

      sent_messages.clear();
      negotiation.login_user(
          probe_hdl,
          {{"type", "login"},
           {"user_id", offline_host.device_id},
           {"device_key",
            {{"version", 1},
             {"public_key", dev_pub_hex},
             {"nonce", probe_nonce},
             {"signature", probe_dev_sig}}},
           {"access_key",
            {{"version", 1},
             {"public_key", access_kp2.public_key},
             {"nonce", probe_nonce},
             {"signature", *probe_access_sig}}}},
          "198.51.100.12");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("error_code", "") ==
                     "SERVER_ACCESS_KEY_INVALID",
             "unauthorized access_key fails Step 2 with SERVER_ACCESS_KEY_INVALID");

      // Now register a new device in 1-RTT using authorized access_kp1 + dev_key!
      sent_messages.clear();
      auto dual_conn = std::make_shared<int>(103);
      websocketpp::connection_hdl dual_hdl(dual_conn);
      negotiation.login_user(
          dual_hdl,
          {{"type", "login"},
           {"user_id", ""},
           {"device_key", {{"version", 1}, {"public_key", dev_pub_hex}}},
           {"access_key",
            {{"version", 1}, {"public_key", access_kp1.public_key}}}},
          "198.51.100.13");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("device_key_version", 0) == 1 &&
                 sent_messages[0].value("access_key_version", 0) == 1,
             "combined Step 1 issues single challenge for both keys");
      const std::string dual_nonce = sent_messages[0].value("nonce", "");
      const auto dual_access_sig = ServerAccessConfig::SignChallenge(
          access_kp1.private_key, "", dual_nonce);
      const std::string dual_dev_transcript =
          json::array({"crossdesk.device-login.v1", "", dev_pub_hex, dual_nonce})
              .dump();
      std::unique_ptr<EVP_MD_CTX, decltype(&EVP_MD_CTX_free)> mctx2(
          EVP_MD_CTX_new(), EVP_MD_CTX_free);
      dev_sig_len = sizeof(dev_sig_raw);
      EVP_DigestSignInit(mctx2.get(), nullptr, nullptr, nullptr, dev_key.get());
      EVP_DigestSign(
          mctx2.get(), dev_sig_raw, &dev_sig_len,
          reinterpret_cast<const unsigned char*>(dual_dev_transcript.data()),
          dual_dev_transcript.size());
      std::string dual_dev_sig;
      for (unsigned char b : dev_sig_raw) {
        dual_dev_sig.push_back(kHex[b >> 4]);
        dual_dev_sig.push_back(kHex[b & 0x0f]);
      }

      sent_messages.clear();
      expect(negotiation.login_user(
                 dual_hdl,
                 {{"type", "login"},
                  {"user_id", ""},
                  {"device_key",
                   {{"version", 1},
                    {"public_key", dev_pub_hex},
                    {"nonce", dual_nonce},
                    {"signature", dual_dev_sig}}},
                  {"access_key",
                   {{"version", 1},
                    {"public_key", access_kp1.public_key},
                    {"nonce", dual_nonce},
                    {"signature", *dual_access_sig}}}},
                 "198.51.100.13"),
             "combined 1-RTT device_key + access_key registration succeeds");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("status", "") == "success" &&
                 sent_messages[0].value("device_key_version", 0) == 1 &&
                 sent_messages[0].value("access_key_version", 0) == 1,
             "combined login reply acknowledges both key versions");
    }

    // 4. TOCTOU race check: revoking an access_key while Argon2 registration is
    // queued rejects CompleteLogin and rolls back the newly created device!
    {
      sent_messages.clear();
      auto race_conn = std::make_shared<int>(104);
      websocketpp::connection_hdl race_hdl(race_conn);
      negotiation.login_user(
          race_hdl,
          {{"type", "login"},
           {"user_id", ""},
           {"access_key",
            {{"version", 1}, {"public_key", access_kp1.public_key}}}},
          "198.51.100.14");
      const std::string race_nonce = sent_messages[0].value("nonce", "");
      const auto race_sig = ServerAccessConfig::SignChallenge(
          access_kp1.private_key, "", race_nonce);

      SignalNegotiation::CredentialWork captured_work;
      auto deferred_dispatch =
          [&](SignalNegotiation::CredentialWork work, std::function<int()> admit,
              std::function<void()>) {
            if (admit() != 0) return false;
            captured_work = std::move(work);
            return true;
          };
      sent_messages.clear();
      negotiation.login_user(
          race_hdl,
          {{"type", "login"},
           {"user_id", ""},
           {"access_key",
            {{"version", 1},
             {"public_key", access_kp1.public_key},
             {"nonce", race_nonce},
             {"signature", *race_sig}}}},
          "198.51.100.14", deferred_dispatch);
      expect(static_cast<bool>(captured_work),
             "async registration work is queued after Step 2 access verification");

      auto finish_continuation = captured_work();
      // Admin rotates from access_kp1 -> access_kp2 BEFORE continuation runs!
      negotiation.SetAccessConfig(
          ServerAccessConfig::FromEnvironment(access_kp2.public_key));
      finish_continuation();
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("status", "") == "fail" &&
                 sent_messages[0].value("error_code", "") ==
                     "SERVER_ACCESS_KEY_INVALID" &&
                 transmission->GetUserId(race_hdl).empty(),
             "revoked access_key is rejected at CompleteLogin binding boundary");
    }

    // 5. Per-IP brute-force cooldown isolates attacker IP without locking other IPs.
    {
      for (int attempt = 0; attempt < 10; ++attempt) {
        sent_messages.clear();
        auto bad_conn = std::make_shared<int>(200 + attempt);
        websocketpp::connection_hdl bad_hdl(bad_conn);
        negotiation.login_user(
            bad_hdl,
            {{"type", "login"},
             {"user_id", "web"},
             {"access_key",
              {{"version", 1}, {"public_key", access_kp1.public_key}}}},
            "198.51.100.99");
        const std::string n = sent_messages[0].value("nonce", "");
        const auto s =
            ServerAccessConfig::SignChallenge(access_kp1.private_key, "web", n);
        sent_messages.clear();
        negotiation.login_user(
            bad_hdl,
            {{"type", "login"},
             {"user_id", "web"},
             {"access_key",
              {{"version", 1},
               {"public_key", access_kp1.public_key},
               {"nonce", n},
               {"signature", *s}}}},
            "198.51.100.99");
      }
      sent_messages.clear();
      auto throttled_conn = std::make_shared<int>(250);
      websocketpp::connection_hdl throttled_hdl(throttled_conn);
      negotiation.login_user(
          throttled_hdl,
          {{"type", "login"},
           {"user_id", "web"},
           {"access_key",
            {{"version", 1}, {"public_key", access_kp2.public_key}}}},
          "198.51.100.99");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("error_code", "") ==
                     "AUTHENTICATION_THROTTLED" &&
                 sent_messages[0].value("retry_after", 0) > 0,
             "10 failed access_key checks throttle the attacker IP");

      // Another IP still succeeds with valid access_kp2!
      sent_messages.clear();
      auto clean_conn = std::make_shared<int>(251);
      websocketpp::connection_hdl clean_hdl(clean_conn);
      negotiation.login_user(
          clean_hdl,
          {{"type", "login"},
           {"user_id", "web"},
           {"access_key",
            {{"version", 1}, {"public_key", access_kp2.public_key}}}},
          "198.51.100.100");
      expect(sent_messages.size() == 1 &&
                 sent_messages[0].value("type", "") == "login_challenge",
             "throttled attacker IP does not block unrelated client IPs");
    }

  }

  std::filesystem::remove(db_path);

  if (failures > 0) {
    std::cerr << failures << " failure(s)" << std::endl;
    return 1;
  }

  return 0;
}
