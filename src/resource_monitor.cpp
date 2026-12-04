#include "resource_monitor.h"

#include <ctime>
#include <fstream>
#include <sstream>
#include <utility>
#ifndef _WIN32
#include <sys/resource.h>
#endif
#ifdef __linux__
#include <cerrno>
#include <dirent.h>
#include <sys/stat.h>
#include <unistd.h>
#elif defined(__APPLE__)
#include <libproc.h>
#include <mach/mach.h>
#include <sys/sysctl.h>
#include <unistd.h>

#include <vector>
#endif

FileDescriptorUsage ReadFileDescriptorUsage() {
  FileDescriptorUsage usage;
#ifndef _WIN32
  rlimit limit{};
  if (getrlimit(RLIMIT_NOFILE, &limit) != 0) {
    usage.limit_query_failed = true;
    return usage;
  }
  usage.soft_limit = limit.rlim_cur == RLIM_INFINITY ? -1 : limit.rlim_cur;
#endif
#ifdef __linux__
  // Recent procfs reports the open descriptor count as the directory size.
  // Older kernels report zero; retain enumeration for those installations.
  struct stat info{};
  if (stat("/proc/self/fd", &info) == 0 && info.st_size > 0) {
    usage.open = info.st_size;
    return usage;
  }
  if (auto* directory = opendir("/proc/self/fd")) {
    int64_t count = 0;
    errno = 0;
    while (auto* entry = readdir(directory))
      if (entry->d_name[0] != '.') ++count;
    if (errno == 0) usage.open = count - 1;  // Exclude the directory FD.
    closedir(directory);
  }
#elif defined(__APPLE__)
  int size = proc_pidinfo(getpid(), PROC_PIDLISTFDS, 0, nullptr, 0);
  if (size > 0) {
    std::vector<proc_fdinfo> entries(size / sizeof(proc_fdinfo) + 64);
    int bytes = proc_pidinfo(getpid(), PROC_PIDLISTFDS, 0, entries.data(),
                             entries.size() * sizeof(proc_fdinfo));
    if (bytes > 0) usage.open = bytes / sizeof(proc_fdinfo);
  }
#endif
  return usage;
}

namespace {
using Clock = std::chrono::steady_clock;
using Json = nlohmann::json;

struct Counters {
  int64_t total = -1, idle = -1, process_us = -1, rx = -1, tx = -1;
  std::string interface;
};

#ifdef __linux__
// Measure the default interface instead of double-counting bridge/veth traffic.
std::string DefaultInterface() {
  std::ifstream routes("/proc/net/route");
  std::string line, best;
  int64_t best_metric = INT64_MAX;
  std::getline(routes, line);
  while (std::getline(routes, line)) {
    std::istringstream row(line);
    std::string name, destination, gateway, mask;
    unsigned flags;
    int64_t refs, use, metric;
    if (row >> name >> destination >> gateway >> std::hex >> flags >> std::dec
            >> refs >> use >> metric >> mask &&
        destination == "00000000" && mask == "00000000" && (flags & 1) &&
        metric < best_metric) {
      best = name;
      best_metric = metric;
    }
  }
  return best;
}

void ReadHostCounters(Counters& sample, Json& output) {
  std::ifstream cpu("/proc/stat");
  std::string cpu_name;
  int64_t user, nice, system, idle, wait, irq, softirq, steal;
  if (cpu >> cpu_name >> user >> nice >> system >> idle >> wait >> irq >> softirq >> steal &&
      cpu_name == "cpu") {
    sample.total = user + nice + system + idle + wait + irq + softirq + steal;
    sample.idle = idle + wait;
  }
  std::ifstream mem("/proc/meminfo");
  std::string line;
  while (std::getline(mem, line)) {
    std::istringstream field(line);
    std::string key;
    int64_t kb;
    if (!(field >> key >> kb)) continue;
    if (key == "MemTotal:") output["memory_total_bytes"] = kb * 1024;
    if (key == "MemAvailable:") {
      output["memory_available_bytes"] = kb * 1024;
      break;
    }
  }
  int64_t size, resident;
  const long page_size = sysconf(_SC_PAGESIZE);
  if (page_size > 0 && std::ifstream("/proc/self/statm") >> size >> resident)
    output["process_rss_bytes"] = resident * page_size;

  sample.interface = DefaultInterface();
  if (!sample.interface.empty()) {
    const auto path = "/sys/class/net/" + sample.interface + "/statistics/";
    int64_t rx, tx;
    if (std::ifstream(path + "rx_bytes") >> rx && std::ifstream(path + "tx_bytes") >> tx) {
      sample.rx = rx;
      sample.tx = tx;
      output["interface"] = sample.interface;
    }
  }
}
#elif defined(__APPLE__)
void ReadHostCounters(Counters& sample, Json& output) {
  const auto host = mach_host_self();
  host_cpu_load_info_data_t cpu{};
  mach_msg_type_number_t count = HOST_CPU_LOAD_INFO_COUNT;
  if (host_statistics(host, HOST_CPU_LOAD_INFO, reinterpret_cast<host_info_t>(&cpu),
                      &count) == KERN_SUCCESS) {
    sample.total = 0;
    for (auto ticks : cpu.cpu_ticks) sample.total += ticks;
    sample.idle = cpu.cpu_ticks[CPU_STATE_IDLE];
  }
  mach_port_deallocate(mach_task_self(), host);
  uint64_t total = 0;
  size_t len = sizeof(total);
  if (sysctlbyname("hw.memsize", &total, &len, nullptr, 0) == 0)
    output["memory_total_bytes"] = total;
  mach_task_basic_info_data_t task{};
  count = MACH_TASK_BASIC_INFO_COUNT;
  if (task_info(mach_task_self(), MACH_TASK_BASIC_INFO, reinterpret_cast<task_info_t>(&task),
                &count) == KERN_SUCCESS) output["process_rss_bytes"] = task.resident_size;
}
#endif
}  // namespace

nlohmann::json ServerResourceMonitor::Sample() {
  const auto now = Clock::now();
  const auto interval = now - previous_time_;
  if (previous_time_ != Clock::time_point{} && interval < std::chrono::seconds(4))
    return snapshot_;

  Counters current;
  auto data = Json::object();
#if defined(__linux__) || defined(__APPLE__)
  ReadHostCounters(current, data);
  rusage usage{};
  if (getrusage(RUSAGE_SELF, &usage) == 0) {
    current.process_us = (int64_t(usage.ru_utime.tv_sec) + usage.ru_stime.tv_sec) * 1000000 +
                         usage.ru_utime.tv_usec + usage.ru_stime.tv_usec;
  }
#endif
  if (previous_time_ != Clock::time_point{} && interval < std::chrono::seconds(30)) {
    const double seconds = std::chrono::duration<double>(interval).count();
    if (cpu_total_ >= 0 && current.total > cpu_total_ && current.idle >= cpu_idle_ &&
        current.idle - cpu_idle_ <= current.total - cpu_total_)
      data["host_cpu_percent"] = 100.0 * (1.0 - double(current.idle - cpu_idle_) /
                                                   (current.total - cpu_total_));
    if (process_us_ >= 0 && current.process_us >= process_us_)
      data["process_cpu_percent"] = (current.process_us - process_us_) / (10000.0 * seconds);
    if (rx_ >= 0 && current.rx >= rx_ && current.tx >= tx_ &&
        current.interface == interface_) {
      data["rx_bytes_per_second"] = (current.rx - rx_) / seconds;
      data["tx_bytes_per_second"] = (current.tx - tx_) / seconds;
    }
  }
  cpu_total_ = current.total;
  cpu_idle_ = current.idle;
  process_us_ = current.process_us;
  rx_ = current.rx;
  tx_ = current.tx;
  interface_ = current.interface;
  previous_time_ = now;
  data["sampled_at"] = std::time(nullptr);
  snapshot_ = std::move(data);
  return snapshot_;
}
