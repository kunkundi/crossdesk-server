/*
 * @Author: DI JUNKUN
 * @Date: 2025-09-08
 * Copyright (c) 2025 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _MAIN_H_
#define _MAIN_H_

#include <cstdint>
#include <iostream>
#include <stdexcept>
#include <string>

#include "log/log.h"
#include "server_access_config.h"
#include "signal_server.h"

#ifdef _WIN32
#include <windows.h>
#include <filesystem>
#include <system_error>
#endif

namespace {

uint16_t ParsePort(const std::string& port) {
  size_t parsed_len = 0;
  int value = 0;

  try {
    value = std::stoi(port, &parsed_len);
  } catch (const std::exception&) {
    throw std::invalid_argument("Invalid port: " + port);
  }

  if (parsed_len != port.size() || value < 1 || value > 65535) {
    throw std::out_of_range("Port must be an integer in range 1-65535: " +
                            port);
  }

  return static_cast<uint16_t>(value);
}

}  // namespace

int main(int argc, char* argv[]) {
  if (argc > 1 && std::string(argv[1]) == "--generate-access-key") {
    if (argc != 2) {
      std::cerr << "Usage: crossdesk_server --generate-access-key" << std::endl;
      return 1;
    }
    try {
      const auto pair = ServerAccessConfig::GenerateKeyPair();
      std::cout << "# Server configuration (.env or /admin/settings - public key only):\n"
                << "CROSSDESK_ACCESS_PUBLIC_KEYS=" << pair.public_key << "\n\n"
                << "# Client configuration (keep secret; distribute only to authorized clients):\n"
                << "CROSSDESK_ACCESS_KEY=" << pair.private_key << std::endl;
      return 0;
    } catch (const std::exception& e) {
      std::cerr << "Fatal error: " << e.what() << std::endl;
      return 1;
    }
  }

  std::string port = "9090";
  if (argc > 1) {
    port = argv[1];
  }

  try {
#ifdef _WIN32
    // Keep library paths relative (and ASCII) even in a Unicode install path.
    std::wstring executable(32768, L'\0');
    const DWORD length = GetModuleFileNameW(nullptr, executable.data(),
                                            static_cast<DWORD>(executable.size()));
    if (!length || length == executable.size())
      throw std::system_error(GetLastError(), std::system_category(),
                              "Locate crossdesk_server.exe");
    executable.resize(length);
    std::filesystem::current_path(std::filesystem::path(executable).parent_path());
    InitLogger("logs");
#else
    InitLogger("/var/log/crossdesk");
#endif
    SignalServer s(ParsePort(port));
    s.Run();
  } catch (std::exception& e) {
    std::cerr << "Fatal error: " << e.what() << std::endl;
    try {
      LOG_ERROR("Fatal error: {}", e.what());
    } catch (...) {
      // The logger itself may have failed to initialize its required file.
    }
    return 1;
  } catch (...) {
    std::cerr << "Unknown fatal error occurred" << std::endl;
    try {
      LOG_ERROR("Unknown fatal error occurred");
    } catch (...) {
    }
    return 1;
  }

  return 0;
}

#endif
