/**
 * Server resources page module: CPU, memory, network throughput, signaling capacity.
 */
export function createPage(ctx) {
  const { api, i18n, refreshPrefs, setMessage } = ctx;

  const translations = {
    zh: {
      'CPU': 'CPU',
      'Host CPU': '整机 CPU',
      'Server process (100% per core)': '信令进程（单核 100%）',
      'Memory': '内存',
      'Host available / total': '主机可用 / 总量',
      'Server process RSS': '信令进程常驻内存',
      'Network': '网络',
      'Receive': '入站',
      'Transmit': '出站',
      'Signaling capacity': '信令容量',
      'Connections / limit': '当前连接 / 生效上限',
      'Open descriptors / limit': '打开的文件描述符 / 上限',
    },
  };

  let root = null;
  let activeScope = null;
  let currentResources = null;
  let refreshSerial = 0;
  let inFlight = false;
  let timer = null;

  const $ = (id) => root?.querySelector(`#${id}`) || document.getElementById(id);

  function renderResources(data) {
    currentResources = data;
    if (!root) return;
    const display = (id, text) => {
      const el = $(`resource-${id}`);
      if (el) el.textContent = text;
    };
    const number = (value, digits = 0) => (Number.isFinite(value) ? value.toLocaleString(i18n.locale(), { maximumFractionDigits: digits }) : '—');
    const unit = (value, scale, suffix, digits) => (Number.isFinite(value) ? number(value / scale, digits) + ' ' + suffix : '—');

    display('sampled', data?.sampled_at ? new Date(data.sampled_at * 1000).toLocaleTimeString(i18n.locale()) : '—');
    display('host-cpu', unit(data?.host_cpu_percent, 1, '%', 1));
    display('process-cpu', unit(data?.process_cpu_percent, 1, '%', 1));
    display('memory', unit(data?.memory_available_bytes, 2 ** 30, 'GiB', 2) + ' / ' + unit(data?.memory_total_bytes, 2 ** 30, 'GiB', 2));
    display('rss', unit(data?.process_rss_bytes, 2 ** 20, 'MiB', 0));
    display('interface', data?.interface || '');
    display('rx', unit(data?.rx_bytes_per_second, 125000, 'Mbps', 2));
    display('tx', unit(data?.tx_bytes_per_second, 125000, 'Mbps', 2));
    display('connections', number(data?.connections) + ' / ' + number(data?.connection_limit));
    display('fds', number(data?.fd_open) + ' / ' + number(data?.fd_limit));

    const meter = (id, percent) => {
      const bar = $(id);
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))}%`;
    };
    meter('resource-meter-cpu', data?.host_cpu_percent);
    meter('resource-meter-memory', data?.memory_total_bytes ? (1 - data.memory_available_bytes / data.memory_total_bytes) * 100 : 0);
    meter('resource-meter-connections', data?.connection_limit ? (data.connections / data.connection_limit) * 100 : 0);
  }

  async function refreshResources() {
    if (!activeScope?.isActive() || inFlight) return;
    const button = $('resource-refresh');
    inFlight = true;
    if (button) button.disabled = true;
    const serial = ++refreshSerial;
    try {
      const data = await api.request('/api/admin/resources', { signal: activeScope.signal });
      if (serial !== refreshSerial || !activeScope?.isActive()) return;
      renderResources(data);
      setMessage('resource-error', '');
    } catch (error) {
      if (serial === refreshSerial && activeScope?.isActive() && !error.isUnauthorized && !error.isAbort) {
        setMessage('resource-error', 'Connection error');
      }
    } finally {
      inFlight = false;
      if (serial === refreshSerial && button) button.disabled = false;
    }
  }

  function scheduleTimers() {
    if (!activeScope) return;
    activeScope.clearTimer(timer);
    timer = null;
    const prefs = refreshPrefs.get();
    refreshPrefs.renderStatus($('resource-refresh-status'), i18n);
    if (!prefs.enabled || document.hidden) return;
    timer = activeScope.setInterval(() => {
      if (!inFlight) void refreshResources();
    }, prefs.seconds * 1000);
  }

  function mount(sectionEl) {
    root = sectionEl;
    $('resource-refresh').addEventListener('click', () => void refreshResources());
  }

  async function bootstrapSession(signal) {
    return api.request('/api/admin/resources', { signal, allowUnauthorized: true });
  }

  async function enter(scope, { preloaded } = {}) {
    activeScope = scope;
    scheduleTimers();
    if (preloaded) {
      renderResources(preloaded);
      setMessage('resource-error', '');
      return;
    }
    if (currentResources) renderResources(currentResources);
    await refreshResources();
  }

  function leave() {
    ++refreshSerial;
    inFlight = false;
    activeScope = null;
    timer = null;
  }

  function onVisibilityChange(hidden) {
    scheduleTimers();
    if (!hidden && refreshPrefs.get().enabled) {
      void refreshResources();
    }
  }

  function onRefreshPrefsChange() {
    scheduleTimers();
  }

  function onLanguageChange() {
    if (!root) return;
    refreshPrefs.renderStatus($('resource-refresh-status'), i18n);
    renderResources(currentResources);
  }

  function onLogout() {
    ++refreshSerial;
    inFlight = false;
    currentResources = null;
    root = null;
    activeScope = null;
  }

  return {
    id: 'resources',
    translations,
    mount,
    bootstrapSession,
    enter,
    leave,
    refresh: refreshResources,
    onVisibilityChange,
    onRefreshPrefsChange,
    onLanguageChange,
    onLogout,
  };
}
