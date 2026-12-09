/**
 * Risk controls page module: manual restrictions, cooldown table with scoped polling,
 * and automatic password policy runtime settings.
 */
export function createPage(ctx) {
  const { api, i18n, runtime, setMessage } = ctx;
  const { t } = i18n;

  const translations = {
    zh: {
      'Restrict password attempts by source. Signature logins and existing sessions stay available.': '按来源限制密码尝试。签名登录与已有会话不受影响。',
      'Source → destination': '来源 → 连接目标',
      'Matching records': '匹配记录',
      'Restricted now': '正在限制',
      'Manual rules': '手动规则',
      'Add restriction': '添加限制',
      'Source IP': '来源 IP',
      'Target': '对象',
      'Duration': '限制时长',
      'Reason (optional)': '备注（可选）',
      'Controller ID or IP': '控制端 ID 或 IP 地址',
      '1 minute': '1 分钟',
      '15 minutes': '15 分钟',
      '1 hour': '1 小时',
      '4 hours': '4 小时',
      '24 hours': '24 小时',
      '7 days': '7 天',
      '30 days': '30 天',
      'Risk records': '风控记录',
      'Search controller, destination or IP': '搜索控制端、连接目标或 IP',
      'All types': '全部类型',
      'Rule source': '规则来源',
      'All records': '全部记录',
      'Automatic records': '自动记录',
      'Failures / threshold': '失败计数 / 阈值',
      'Remaining wait': '剩余等待',
      'Reason': '备注',
      'Device login': '设备登录',
      'Remote connection': '远程连接',
      'Member query': '成员查询',
      'Initial device key binding': '首次设备密钥绑定',
      'Unknown operation': '未知操作',
      'Password verification failed': '密码验证失败',
      'Password verification failed: {operations}': '密码验证失败：{operations}',
      'Manual restriction': '手动限制',
      'Automatic cooldown': '自动冷却',
      'Observing': '观察中',
      'Clear restriction': '解除限制',
      'Clear record': '清除记录',
      'No matching risk records': '暂无匹配的风控记录',
      'Restriction saved.': '限制已保存。',
      'Restriction cleared. New failures can trigger limits again.': '已解除该对象的限制。新的失败仍可能触发限流。',
      'Invalid controller ID or IP address.': '请输入有效的设备 ID 或 IP 地址。',
      'Invalid restriction duration or reason.': '限制时长或备注不符合要求。',
      'Unable to save the rule. The rule limit may have been reached.': '规则保存失败，可能已达到规则数量上限。',
      'Unable to load or update risk controls. Refresh and retry.': '风控数据加载或更新失败，请刷新后重试。',
      'Ends at {time}': '到期时间：{time}',
    },
  };

  let root = null;
  let activeScope = null;
  let riskItems = [];
  let riskOffset = 0;
  let riskTotal = 0;
  let riskSerial = 0;
  let riskBusy = false;
  let riskStale = true;
  let riskLoading = false;
  let riskReloadPending = false;
  let riskLoadError = false;
  let searchTimer = null;
  let pollTimer = null;

  const riskElement = (id) => root?.querySelector(`#risk-${id}`) || document.getElementById(`risk-${id}`);

  function riskWait(seconds) {
    if (!seconds) return '—';
    const units = i18n.getLanguage() === 'zh' ? ['天', '小时', '分钟', '秒'] : ['d', 'h', 'm', 's'];
    const sizes = [86400, 3600, 60, 1];
    const index = sizes.findIndex((size) => seconds >= size);
    return `${Math.ceil(seconds / sizes[index])} ${units[index]}`;
  }

  function riskReason(item) {
    const labels = {
      device_login: 'Device login',
      remote_connection: 'Remote connection',
      member_query: 'Member query',
      device_key_binding: 'Initial device key binding',
    };
    const operations = (item.operations || []).map((operation) => t(labels[operation] || 'Unknown operation'));
    const notes = [];
    if (item.failures > 0) {
      notes.push(
        operations.length
          ? t('Password verification failed: {operations}', { operations: operations.join(i18n.getLanguage() === 'zh' ? '、' : ', ') })
          : t('Password verification failed')
      );
    }
    if (item.reason) notes.push(item.reason);
    return notes.join('\n') || '—';
  }

  function renderRisk() {
    if (!root) return;
    const rows = riskElement('rows');
    const focused = document.activeElement?.dataset.riskKey;
    const headings = rows.closest('table').tHead.rows[0].cells;
    rows.replaceChildren();
    for (const item of riskItems) {
      const row = document.createElement('tr');
      const target = document.createElement('td');
      const name = document.createElement('span');
      name.className = 'risk-target';
      name.textContent = item.scope === 'pair' ? `${item.source} → ${item.destination}` : item.target;
      const kind = document.createElement('span');
      kind.className = 'risk-target-kind';
      kind.textContent = t((item.source_scope || item.scope) === 'ip' ? 'Source IP' : 'Controller ID');
      target.append(name, kind);
      row.append(target);

      const stateCell = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `risk-state${item.retry_after > 0 ? ' restricted' : ''}`;
      badge.textContent = t(item.manual ? 'Manual restriction' : item.retry_after > 0 ? 'Automatic cooldown' : 'Observing');
      stateCell.append(badge);
      row.append(stateCell);

      const failures = document.createElement('td');
      failures.textContent = `${item.failures} / ${item.threshold}`;
      row.append(failures);

      const remaining = document.createElement('td');
      remaining.textContent = riskWait(item.retry_after);
      if (item.expires_at) remaining.title = t('Ends at {time}', { time: new Date(item.expires_at * 1000).toLocaleString(i18n.locale()) });
      row.append(remaining);

      const reason = document.createElement('td');
      reason.className = 'risk-reason';
      reason.textContent = riskReason(item);
      row.append(reason);

      const actions = document.createElement('td');
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'danger';
      clear.dataset.riskKey = `${item.scope}:${item.target}`;
      clear.disabled = riskBusy || riskStale;
      clear.textContent = t(item.manual || item.retry_after > 0 ? 'Clear restriction' : 'Clear record');
      clear.addEventListener('click', () => void mutateRisk({ action: 'clear', scope: item.scope, target: item.target }));
      actions.append(clear);
      row.append(actions);

      Array.from(row.cells).forEach((cell, index) => {
        cell.dataset.label = headings[index].textContent;
      });
      rows.append(row);
    }
    if (!riskItems.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 6;
      cell.className = 'muted';
      cell.textContent = t('No matching risk records');
      row.append(cell);
      rows.append(row);
    }
    if (focused) {
      Array.from(rows.querySelectorAll('button'))
        .find((button) => button.dataset.riskKey === focused)
        ?.focus({ preventScroll: true });
    }
    riskElement('page-info').textContent = `${riskTotal ? riskOffset + 1 : 0}–${Math.min(riskOffset + 50, riskTotal)} / ${riskTotal}`;
    riskElement('prev').disabled = riskBusy || riskOffset === 0;
    riskElement('next').disabled = riskBusy || riskOffset + 50 >= riskTotal;
    riskElement('refresh').disabled = riskBusy;
  }

  function showRiskError(error) {
    const messages = {
      invalid_risk_target: 'Invalid controller ID or IP address.',
      invalid_risk_rule: 'Invalid restriction duration or reason.',
      risk_rule_not_saved: 'Unable to save the rule. The rule limit may have been reached.',
    };
    setMessage(riskElement('error'), messages[error.code] || 'Unable to load or update risk controls. Refresh and retry.');
  }

  async function loadRisk() {
    if (!activeScope?.isActive() || document.hidden || riskBusy) return;
    if (riskLoading) {
      riskReloadPending = true;
      return;
    }
    const serial = ++riskSerial;
    riskLoading = true;
    try {
      const params = new URLSearchParams({
        offset: riskOffset,
        search: riskElement('search').value.trim(),
        scope: riskElement('filter-scope').value,
        kind: riskElement('filter-kind').value,
      });
      const data = await api.request(`/api/admin/risk?${params}`, { signal: activeScope.signal });
      if (serial !== riskSerial || !activeScope?.isActive()) return;
      riskItems = data.items;
      riskTotal = data.total;
      riskOffset = data.offset;
      riskStale = false;
      for (const field of ['total', 'restricted', 'manual']) riskElement(field).textContent = data[field];
      if (riskLoadError) {
        setMessage(riskElement('error'), '');
        riskLoadError = false;
      }
      renderRisk();
    } catch (error) {
      if (serial === riskSerial && activeScope?.isActive() && !error.isUnauthorized && !error.isAbort) {
        riskLoadError = true;
        riskStale = true;
        showRiskError(error);
        renderRisk();
      }
    } finally {
      riskLoading = false;
      if (riskReloadPending && activeScope?.isActive()) {
        riskReloadPending = false;
        void loadRisk();
      }
    }
  }

  async function mutateRisk(body) {
    if (riskBusy || !root) return;
    riskBusy = true;
    riskLoadError = false;
    ++riskSerial;
    riskElement('form')
      .querySelectorAll('button,input,select')
      .forEach((element) => {
        element.disabled = true;
      });
    renderRisk();
    setMessage(riskElement('error'), '');
    setMessage(riskElement('status'), '');
    try {
      await api.request('/api/admin/risk', { method: 'POST', csrf: true, body });
      if (!root) return;
      if (body.action === 'restrict') {
        riskElement('target').value = '';
        riskElement('reason').value = '';
        riskOffset = 0;
      }
      setMessage(riskElement('status'), body.action === 'restrict' ? 'Restriction saved.' : 'Restriction cleared. New failures can trigger limits again.');
    } catch (error) {
      if (root && !error.isUnauthorized && !error.isAbort) showRiskError(error);
    } finally {
      riskBusy = false;
      riskStale = true;
      if (root) {
        riskElement('form')
          .querySelectorAll('button,input,select')
          .forEach((element) => {
            element.disabled = false;
          });
        renderRisk();
        void loadRisk();
      }
    }
  }

  function schedulePoll() {
    if (!activeScope) return;
    activeScope.clearTimer(pollTimer);
    pollTimer = null;
    if (document.hidden) return;
    pollTimer = activeScope.setInterval(() => void loadRisk(), 5000);
  }

  function mount(sectionEl) {
    root = sectionEl;
    riskElement('form').addEventListener('submit', (event) => {
      event.preventDefault();
      void mutateRisk({
        action: 'restrict',
        scope: riskElement('scope').value,
        target: riskElement('target').value.trim(),
        duration_seconds: Number(riskElement('duration').value),
        reason: riskElement('reason').value.trim(),
      });
    });
    riskElement('refresh').addEventListener('click', () => void loadRisk());
    riskElement('prev').addEventListener('click', () => {
      ++riskSerial;
      riskOffset = Math.max(0, riskOffset - 50);
      void loadRisk();
    });
    riskElement('next').addEventListener('click', () => {
      ++riskSerial;
      riskOffset += 50;
      void loadRisk();
    });
    riskElement('search').addEventListener('input', () => {
      ++riskSerial;
      activeScope?.clearTimer(searchTimer);
      searchTimer = activeScope?.setTimeout(() => {
        riskOffset = 0;
        void loadRisk();
      }, 250);
    });
    for (const id of ['filter-scope', 'filter-kind']) {
      riskElement(id).addEventListener('change', () => {
        ++riskSerial;
        riskOffset = 0;
        void loadRisk();
      });
    }
    renderRisk();
  }

  async function enter(scope) {
    activeScope = scope;
    schedulePoll();
    await Promise.all([loadRisk(), runtime.loadForPage(root, scope)]);
  }

  function leave() {
    ++riskSerial;
    riskReloadPending = false;
    activeScope = null;
    pollTimer = null;
    searchTimer = null;
  }

  function onVisibilityChange(hidden) {
    schedulePoll();
    if (!hidden) void loadRisk();
  }

  function onLanguageChange() {
    renderRisk();
  }

  function onLogout() {
    ++riskSerial;
    riskItems = [];
    riskOffset = 0;
    riskTotal = 0;
    riskStale = true;
    riskBusy = false;
    riskLoading = false;
    riskReloadPending = false;
    riskLoadError = false;
    root = null;
    activeScope = null;
  }

  return {
    id: 'risk',
    translations,
    mount,
    enter,
    leave,
    refresh: loadRisk,
    onVisibilityChange,
    onLanguageChange,
    onLogout,
    hasUnsavedChanges: () => runtime.hasDirtyPanels(root),
  };
}
