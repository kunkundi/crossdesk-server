/*
 * @Author: DI JUNKUN
 * @Date: 2026-09-14
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _RESOURCE_MONITOR_H_
#define _RESOURCE_MONITOR_H_

#include <chrono>
#include <cstdint>
#include <nlohmann/json.hpp>
#include <string>

struct FileDescriptorUsage {
  int64_t open = -1;
  int64_t soft_limit = -1;  // Unlimited or unsupported.
  bool limit_query_failed = false;
};

FileDescriptorUsage ReadFileDescriptorUsage();

// Accessed by one admin read worker. Rate counters are meaningful only across
// consecutive samples of the same CPU counters or network interface.
class ServerResourceMonitor {
 public:
  nlohmann::json Sample();

 private:
  std::chrono::steady_clock::time_point previous_time_{};
  int64_t cpu_total_ = -1, cpu_idle_ = -1, process_us_ = -1;
  int64_t rx_ = -1, tx_ = -1;
  std::string interface_;
  nlohmann::json snapshot_;
};

#endif
