#include "resource_monitor.h"
#ifndef _WIN32
#include <sys/resource.h>
#endif
#ifdef __linux__
#include <cerrno>
#include <dirent.h>
#include <sys/stat.h>
#elif defined(__APPLE__)
#include <libproc.h>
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
