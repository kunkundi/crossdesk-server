/**
 * Settings page module: sub-tab navigation (Access & auth, ICE / TURN, Admin preferences),
 * live signaling connection limit editor, browser refresh preferences, and runtime settings.
 */
export function createPage(ctx) {
  const { api, i18n, refreshPrefs, runtime, setMessage } = ctx;
  const { t } = i18n;

  const translations = {
    zh: {
      'Adjust connection admission, authentication queue and ICE configuration.': '调整连接准入、认证队列与 ICE 配置。',
      'Access & auth': '接入与认证',
      'Admin preferences': '管理偏好',
      'Maximum allowed': '允许的最大值',
      'Refresh preferences': '刷新偏好',
      'Refresh preferences apply to Overview and Server resources in this browser.': '设置保存在当前浏览器，同时用于运行概览和服务器资源页。',
      'Auto-refresh': '自动刷新',
      'Refresh interval': '刷新间隔',
      'Refresh preferences saved.': '刷新设置已保存。',
      'Unable to save refresh preferences in this browser.': '当前浏览器无法保存刷新设置。',
      'Update monitoring data while the page is visible. When this is off, use the Refresh button.': '页面可见时自动更新监控数据。关闭后，可点击「刷新」获取最新数据。',
      'Choose how often to fetch new data when auto-refresh is on. Shorter intervals send more requests.': '开启自动刷新后，每隔这段时间获取一次新数据。间隔越短，请求越频繁。',
      'Unable to load the connection limit. Reload this page to retry.': '未能读取连接上限，请重新加载此页后重试。',
      'Change connection limit': '调整连接上限',
      'This limit takes effect immediately. Existing signaling connections stay open, and new connections are admitted while the total is below the limit.': '限制本机可同时维持的信令连接数，修改后立即生效。已有连接保持在线，连接数低于上限时才接纳新连接。',
      'New connection limit': '新连接上限',
      'Apply limit': '立即应用',
      'Effective connection limit': '实际生效上限',
      'The configured limit of {configured} is capped by the file descriptor budget.': '配置值为 {configured}，进程的文件描述符预算限制了实际生效上限。',
      'Limit saved. Reload the page to verify the effective value.': '连接上限已保存，请重新加载此页以确认实际生效值。',
      'Connection limit saved.': '连接上限已生效。',
      'Unable to save the limit. Refresh and retry.': '未能保存连接上限，请刷新后重试。',
      'Enter a whole number from 1 to {ceiling}.': '请输入 1 至 {ceiling} 的整数。',
      'Lower the limit below the current connection count? Existing connections will stay online. New connections will wait.': '上限将低于当前连接数。已有连接会保持在线，新连接需要等待。是否继续？',
    },
  };

  let root = null;
  let activeScope = null;
  let currentCapacity = null;
  let savingCapacity = false;
  let capacitySerial = 0;
  let tabs = [];

  const $ = (id) => root?.querySelector(`#${id}`) || document.getElementById(id);

  function selectTab(active) {
    if (!tabs.length) return;
    for (const tab of tabs) {
      const selected = tab === active;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
      const panel = $(tab.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    }
  }

  function tabFromHash(hash) {
    const h = hash || window.location.hash;
    return tabs.find((tab) => '#' + tab.getAttribute('aria-controls') === h) || tabs[0];
  }

  function syncRefreshControls() {
    if (!root) return;
    const prefs = refreshPrefs.get();
    const autoInput = $('settings-auto-refresh');
    const intervalSelect = $('settings-refresh-interval');
    if (autoInput) autoInput.checked = prefs.enabled;
    if (intervalSelect) {
      intervalSelect.disabled = !prefs.enabled;
      intervalSelect.value = String(prefs.seconds);
    }
  }

  function renderCapacity(data) {
    currentCapacity = data;
    if (!root) return;
    const number = (value, digits = 0) => (Number.isFinite(value) ? value.toLocaleString(i18n.locale(), { maximumFractionDigits: digits }) : '—');
    const section = $('capacity-settings');
    if (!section) return;
    section.hidden = !data?.limit_ceiling;
    if (!data?.limit_ceiling) return;

    $('capacity-effective').textContent = number(data.connection_limit);
    const sources = { override: 'Admin override', environment: 'Environment variable', builtin: 'Built-in default' };
    $('capacity-source').textContent = t(sources[data.limit_source] || '—');
    $('capacity-startup').textContent = number(data.environment_limit);
    $('capacity-ceiling').textContent = number(data.limit_ceiling);
    const capped = data.connection_limit < data.configured_limit;
    $('capacity-fd-limit').classList.toggle('hidden', !capped);
    if (capped) {
      setMessage($('capacity-fd-limit'), 'The configured limit of {configured} is capped by the file descriptor budget.', {
        configured: number(data.configured_limit),
      });
    }
    const input = $('capacity-input');
    input.max = data.limit_ceiling;
    input.placeholder = data.configured_limit;
    $('capacity-default').disabled = savingCapacity || !data.limit_overridden;
  }

  async function loadCapacity() {
    if (!activeScope?.isActive() || savingCapacity) return;
    const serial = ++capacitySerial;
    try {
      const data = await api.request('/api/admin/capacity', { signal: activeScope.signal });
      if (serial !== capacitySerial || !activeScope?.isActive()) return;
      renderCapacity(data);
    } catch (error) {
      if (serial === capacitySerial && activeScope?.isActive() && !error.isUnauthorized && !error.isAbort) {
        setMessage('dashboard-error', 'Unable to load the connection limit. Reload this page to retry.');
      }
    }
  }

  async function saveCapacity(limit) {
    if (savingCapacity || !currentCapacity?.limit_ceiling || !root) return;
    savingCapacity = true;
    const serial = ++capacitySerial;
    const form = $('capacity-form');
    for (const control of form.elements) control.disabled = true;
    setMessage($('capacity-status'), '');
    let saved = false;
    try {
      const latest = await api.request('/api/admin/capacity');
      if (!latest || serial !== capacitySerial || !root) return;
      renderCapacity(latest);
      const next = Math.min(limit ?? latest.environment_limit, latest.limit_ceiling);
      if (
        next < latest.connections &&
        next < latest.connection_limit &&
        !window.confirm(t('Lower the limit below the current connection count? Existing connections will stay online. New connections will wait.'))
      ) {
        return;
      }
      await api.request('/api/admin/capacity', {
        method: 'POST',
        csrf: true,
        body: { max_connections: limit },
      });
      saved = true;
      if (serial !== capacitySerial || !root) return;
      form.reset();
      const active = await api.request('/api/admin/capacity');
      if (!active || serial !== capacitySerial || !root) return;
      renderCapacity(active);
      setMessage($('capacity-status'), 'Connection limit saved.');
    } catch (error) {
      if (serial !== capacitySerial || !root || error.isUnauthorized || error.isAbort) return;
      if (saved) {
        renderCapacity(null);
        setMessage('dashboard-error', 'Limit saved. Reload the page to verify the effective value.');
        return;
      }
      setMessage(
        $('capacity-status'),
        error.code === 'invalid_capacity' ? 'Enter a whole number from 1 to {ceiling}.' : 'Unable to save the limit. Refresh and retry.',
        { ceiling: currentCapacity?.limit_ceiling ?? '—' }
      );
    } finally {
      savingCapacity = false;
      if (root) {
        for (const control of form.elements) control.disabled = false;
        $('capacity-default').disabled = !currentCapacity?.limit_overridden;
      }
    }
  }

  function mount(sectionEl) {
    root = sectionEl;
    tabs = Array.from(root.querySelectorAll('.settings-tabs [role="tab"]'));
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => {
        selectTab(tab);
        window.history.replaceState(window.history.state, '', '#' + tab.getAttribute('aria-controls'));
      });
      tab.addEventListener('keydown', (event) => {
        const next = {
          ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        tabs[next].focus();
        tabs[next].click();
      });
    });

    const savePrefs = () => {
      const ok = refreshPrefs.save({
        enabled: $('settings-auto-refresh').checked,
        seconds: Number($('settings-refresh-interval').value),
      });
      setMessage($('settings-status'), ok ? 'Refresh preferences saved.' : 'Unable to save refresh preferences in this browser.');
    };
    $('settings-auto-refresh').addEventListener('change', savePrefs);
    $('settings-refresh-interval').addEventListener('change', savePrefs);

    $('capacity-form').addEventListener('submit', (event) => {
      event.preventDefault();
      void saveCapacity($('capacity-input').valueAsNumber);
    });
    $('capacity-default').addEventListener('click', () => void saveCapacity(null));

    syncRefreshControls();
    selectTab(tabFromHash());
  }

  async function bootstrapSession(signal) {
    return api.request('/api/admin/capacity', { signal, allowUnauthorized: true });
  }

  async function enter(scope, { hash, preloaded } = {}) {
    activeScope = scope;
    syncRefreshControls();
    selectTab(tabFromHash(hash));
    scope.on(window, 'hashchange', () => selectTab(tabFromHash()));

    const tasks = [runtime.loadForPage(root, scope)];
    if (preloaded) {
      renderCapacity(preloaded);
    } else {
      if (currentCapacity) renderCapacity(currentCapacity);
      tasks.push(loadCapacity());
    }
    await Promise.all(tasks);
  }

  function leave() {
    ++capacitySerial;
    activeScope = null;
  }

  function onRefreshPrefsChange() {
    syncRefreshControls();
  }

  function onLanguageChange() {
    renderCapacity(currentCapacity);
  }

  function onLogout() {
    ++capacitySerial;
    currentCapacity = null;
    savingCapacity = false;
    tabs = [];
    root = null;
    activeScope = null;
  }

  return {
    id: 'settings',
    translations,
    mount,
    bootstrapSession,
    enter,
    leave,
    onRefreshPrefsChange,
    onLanguageChange,
    onLogout,
    hasUnsavedChanges: () => Boolean($('capacity-input')?.value.trim()) || runtime.hasDirtyPanels(root),
  };
}
