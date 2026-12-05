/*
 * @Author: DI JUNKUN
 * @Date: 2026-09-14
 * Copyright (c) 2026 by DI JUNKUN, All Rights Reserved.
 */

#ifndef _BOUNDED_EXECUTOR_H_
#define _BOUNDED_EXECUTOR_H_

#include <algorithm>
#include <condition_variable>
#include <deque>
#include <exception>
#include <functional>
#include <mutex>
#include <thread>
#include <utility>

// Signaling and lifecycle jobs keep their FIFO order on a single writer.
// An optional separate FIFO admits management work even when signaling is full.
class BoundedExecutor {
 public:
  BoundedExecutor(size_t capacity, size_t reserve,
                  std::function<void(std::exception_ptr)> on_error,
                  size_t admin_capacity = 0)
      : capacity_(capacity),
        peak_capacity_(capacity), reserve_(reserve),
        admin_capacity_(admin_capacity),
        on_error_(std::move(on_error)),
        thread_([this] { Run(); }) {}
  ~BoundedExecutor() { Stop(); }
  BoundedExecutor(const BoundedExecutor&) = delete;
  BoundedExecutor& operator=(const BoundedExecutor&) = delete;

  bool Submit(std::function<void()> job, bool lifecycle = false) {
    std::lock_guard<std::mutex> lock(mutex_);
    if (stopping_ || jobs_.size() >= (lifecycle ? peak_capacity_ + reserve_ : capacity_))
      return false;
    jobs_.push_back(std::move(job));
    cv_.notify_one();
    return true;
  }
  bool SubmitAdmin(std::function<void()> job) {
    std::lock_guard<std::mutex> lock(mutex_);
    if (stopping_ || admin_jobs_.size() >= admin_capacity_) return false;
    admin_jobs_.push_back(std::move(job));
    cv_.notify_one();
    return true;
  }
  // Existing owners can still require cleanup after admission is reduced.
  void SetCapacity(size_t capacity) {
    std::lock_guard<std::mutex> lock(mutex_);
    capacity_ = capacity;
    peak_capacity_ = std::max(peak_capacity_, capacity);
  }
  void GrowLifecycleReserve(size_t reserve) {
    std::lock_guard<std::mutex> lock(mutex_);
    if (reserve > reserve_) reserve_ = reserve;
  }
  void Stop() {
    {
      std::lock_guard<std::mutex> lock(mutex_);
      stopping_ = true;
    }
    cv_.notify_all();
    if (thread_.joinable()) thread_.join();
  }

 private:
  void Run() {
    bool prefer_admin = true;
    for (;;) {
      std::function<void()> job;
      {
        std::unique_lock<std::mutex> lock(mutex_);
        cv_.wait(lock, [this] {
          return stopping_ || !jobs_.empty() || !admin_jobs_.empty();
        });
        if (jobs_.empty() && admin_jobs_.empty()) return;
        const bool admin =
            !admin_jobs_.empty() && (prefer_admin || jobs_.empty());
        auto& queue = admin ? admin_jobs_ : jobs_;
        job = std::move(queue.front());
        queue.pop_front();
        prefer_admin = !admin;
      }
      try {
        job();
      } catch (...) {
        on_error_(std::current_exception());
      }
    }
  }
  size_t capacity_, peak_capacity_;
  size_t reserve_;
  const size_t admin_capacity_;
  std::function<void(std::exception_ptr)> on_error_;
  std::mutex mutex_;
  std::condition_variable cv_;
  std::deque<std::function<void()>> jobs_, admin_jobs_;
  bool stopping_ = false;
  std::thread thread_;
};

#endif
