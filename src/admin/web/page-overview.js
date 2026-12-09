/**
 * Overview page module: client metrics, device presence table, active sessions.
 */
export function createPage(ctx) {
  const { api, i18n, dom, format, refreshPrefs, setMessage, updateServerVersion } = ctx;
  const { t, translateElements } = i18n;
  const { appendText, labelCell, appendEmptyRow, appendDetailItem, appendDetailGroup, syncSelectValue, patchListNode, reconcileListRows } = dom;
  const { formatTime, formatDuration, platformLabel, displayControllerId, routeLabel } = format;

  const translations = {
    zh: {
      'Connection type': '连接类型',
      'Route': '连接类型',
      'Uptime': '本次在线',
      'Expand details': '展开详情',
      'Collapse details': '收起详情',
      'No active connection': '无活动连接',
      'Platform': '平台',
      'Version': '版本',
      'Client platform': '客户端平台',
      'Client version': '客户端版本',
      'All platforms': '全部平台',
      'All versions': '全部版本',
      'Filters': '筛选',
      'Filters ({count})': '筛选（{count}）',
      'Sort by': '排序',
      'Connection': '在线信息',
      'Control activity': '控制活动',
      'Controlled activity': '被控活动',
      'Host / session': '被控端 / 会话',
      '{count} participants': '{count} 位参与者',
      '{count} controllers': '{count} 个控制端',
      'A live view of your clients and remote connections.': '实时掌握客户端在线状态与远程连接情况。',
      'PC clients online': '当前在线的电脑客户端',
      'Mobile clients online': '当前在线的 iOS 和安卓客户端',
      'Browser clients online': '当前在线的浏览器客户端',
      'Remote control connections': '当前进行中的远程控制连接',
      'Find clients and inspect their connection activity.': '筛选客户端，查看在线时长与远程连接详情。',
      'Inspect participants and manage ongoing remote sessions.': '查看会话参与者，管理正在进行的远程会话。',
      'No matching clients': '没有符合条件的客户端',
      'Try another device ID, client category, platform, version or status filter.': '请尝试其他设备 ID、客户端类型、平台、版本或状态筛选。',
      'No active sessions': '暂无活动会话',
      'Remote sessions will appear here when a connection starts.': '建立远程连接后，会话将显示在这里。',
      'No matching sessions': '没有匹配的会话',
      'Try another session or device ID.': '请尝试其他会话或设备 ID。',
      'Refresh lists': '刷新列表',
      'Online devices': '在线设备',
      'PC clients': '电脑客户端',
      'Mobile clients': '移动客户端',
      'Web clients': '网页客户端',
      'CLI clients': 'CLI 客户端',
      'CLI client': 'CLI 客户端',
      'CLI': '命令行端',
      'Active sessions': '活动会话',
      'Client overview': '客户端概览',
      'Beijing time · resets at 00:00': '北京时间 · 每日 00:00 划分',
      'Counting rules': '统计口径',
      'Online now': '当前在线',
      'Active today': '今日日活',
      'Active yesterday': '昨日日活',
      'Current connections': '当前远控连接',
      'Daily activity counts controllers that successfully joined a remote session, including connections continuing past midnight. Merely being online does not count.': '日活统计成功加入远控会话的控制端，跨天持续中的连接计入新一天，仅在线不计入。',
      'PC and mobile controllers count once per device per day. Web and CLI controllers count once per temporary ID; obtaining a new ID can count again. These are client counts, not unique people.': '电脑和移动控制端按设备每天去重；网页和 CLI 控制端按临时 ID 去重，取得新 ID 后可以再次计入。统计的是客户端数量，不等同于实际人数。',
      'Disconnecting does not remove daily activity. Unavailable history is shown as —; collection-day totals are partial. Today and yesterday are retained.': '断开连接后保留当日日活。没有采集记录的日期显示 —，首次采集当天为部分数据。仅保留今日和昨日记录。',
      'Collection started at {time} today · partial data': '今日 {time} 开始采集 · 首日为部分数据',
      'Yesterday contains partial data from the first collection day.': '昨日为首次采集当天，数据不完整。',
      'Recovering: {count}': '恢复中：{count}',
      'Client Presence': '设备在线状态',
      'Search device ID': '搜索设备 ID',
      'Client category': '客户端类型',
      'PC': '电脑',
      'Mobile': '移动端',
      'Web': '网页端',
      'Device sort': '设备排序',
      'Online since': '上线时间',
      'Current online': '本次在线',
      'Toggle sort order': '切换排序方向',
      'ASC': '升序',
      'DESC': '降序',
      'Ascending': '升序',
      'Descending': '降序',
      'Devices per page': '每页设备数',
      'Sessions per page': '每页会话数',
      '10 / page': '10 条 / 页',
      '50 / page': '50 条 / 页',
      '100 / page': '100 条 / 页',
      '200 / page': '200 条 / 页',
      'Device filters': '设备筛选',
      'Controlled': '被控中',
      'Devices currently being controlled; each device is counted once': '正在被控制的设备，每台设备只计一次',
      'Detail': '详情',
      'Search session or device ID': '搜索会话或设备 ID',
      'Transmission': '会话',
      'Participants': '参与者',
      'Web client': '网页客户端',
      'PC client': '电脑客户端',
      'Mobile client': '移动客户端',
      'Remote': '远控中',
      'Hide': '收起',
      'Details': '详情',
      'Current control': '本次控制',
      'Current controlled': '本次被控',
      'Last offline time': '最近离线时间',
      'Active session': '活动会话',
      'Controlling': '正在控制',
      'Controlled by': '控制方',
      'Disconnect session': '断开会话',
      'Disconnect session {id}': '断开会话 {id}',
      'Controlled device': '被控设备',
      'Connected': '已连接',
      'Recovering': '恢复中',
      '{count} of {total} recovering': '{total} 个控制端中有 {count} 个恢复中',
      'No controllers connected': '暂无控制端连接',
      'Session ID: {id}': '会话 ID：{id}',
      'Route unreported': '线路未上报',
      'Failed to disconnect session': '断开会话失败',
      'controlling {count}': '控制 {count} 台',
      'controlled by {count}': '被 {count} 台控制',
      'host {id}': '被控端 {id}',
      'Disconnect all controllers from {host} (session {id})? Devices will stay online.': '确定断开所有控制端与被控设备 {host} 的连接（会话 {id}）？设备将保持在线。',
    },
  };

  const state = {
    devices: {
      limit: 10,
      offset: 0,
      total: 0,
      search: '',
      filter: 'online',
      kind: 'pc',
      platform: '',
      version: '',
      sort: 'status',
      order: 'desc',
    },
    sessions: { limit: 10, offset: 0, total: 0, search: '' },
  };

  let root = null;
  let activeScope = null;
  let sessionTemplate = null;
  const expandedDevices = new Set();
  const disconnectingSessions = new Set();
  let currentDevices = [];
  let devicesCapturedAt = 0;
  let currentSessions = [];
  let deviceKindCounts = null;
  let deviceClientFilters = { platforms: [], versions: [] };
  let lastRefreshAt = 0;
  let listRefreshSerial = 0;
  let listRefreshInFlight = false;
  let listRefreshPending = false;
  let listTimer = null;
  let durationTimer = null;
  let deviceSearchTimer = null;
  let sessionSearchTimer = null;
  let stale = true;

  const $ = (id) => root?.querySelector(`#${id}`) || document.getElementById(id);

  function updateRefreshTime() {
    const el = $('last-refresh');
    if (!el) return;
    el.textContent = lastRefreshAt ? new Date(lastRefreshAt).toLocaleTimeString(i18n.locale()) : t('never');
  }

  function setDurationDataset(cell, kind, device, base, capturedAt, running, rate) {
    const isRunning = typeof running === 'boolean' ? running : device.online;
    cell.dataset.duration = kind;
    cell.dataset.online = device.online ? '1' : '0';
    cell.dataset.running = isRunning ? '1' : '0';
    cell.dataset.base = String(base || 0);
    cell.dataset.capturedAt = String(capturedAt);
    cell.dataset.rate = String(rate || 1);
  }

  function sessionSummary(device) {
    const targets = Array.isArray(device.active_control_targets) ? device.active_control_targets : [];
    const controlledBy = Array.isArray(device.active_controlled_by) ? device.active_controlled_by : [];
    const controlling = Number(device.active_control_count) || targets.length;
    const controlled = Number(device.active_controlled_count) || controlledBy.length;
    const parts = [];
    if (controlling > 0) {
      const activity = t('controlling {count}', { count: controlling });
      const counts = new Map();
      for (const { route } of device.control_routes || []) {
        const label = routeLabel(route);
        counts.set(label, (counts.get(label) || 0) + 1);
      }
      const routes = [...counts].map(([label, count]) => (count > 1 ? `${label} ×${count}` : label));
      parts.push(routes.length ? `${activity} (${routes.join(', ')})` : activity);
    }
    if (controlled > 0) parts.push(t('controlled by {count}', { count: controlled }));
    return parts.join(' · ') || '-';
  }

  function peerList(peers, routes) {
    if (routes?.length) return routes.map(({ peer_id, route }) => `${peer_id} (${routeLabel(route)})`).join('\n');
    return Array.isArray(peers) && peers.length ? peers.join('\n') : '-';
  }

  function activeDuration(value, activeCount) {
    return Number(activeCount) > 0 ? formatDuration(value) : '-';
  }

  function syncListScroll(kind, body) {
    const { total, ...query } = state[kind];
    const key = JSON.stringify(query);
    if (body.dataset.query !== key) {
      const wrap = body.closest('.table-wrap');
      if (wrap) wrap.scrollTop = 0;
      body.dataset.query = key;
    }
  }

  function updateLiveDurations(target = root) {
    if (!target || (target === root && document.hidden)) return;
    const now = Math.floor(Date.now() / 1000);
    const enabled = refreshPrefs.get().enabled;
    target.querySelectorAll('[data-duration]').forEach((cell) => {
      if (cell.dataset.running !== '1') return;
      const base = Number(cell.dataset.base) || 0;
      const capturedAt = Number(cell.dataset.capturedAt) || now;
      const rate = Number(cell.dataset.rate) || 1;
      const elapsed = enabled ? now - capturedAt : 0;
      const value = formatDuration(base + rate * elapsed);
      if (cell.textContent !== value) cell.textContent = value;
    });
  }

  function renderDevices(devices, capturedAt = devicesCapturedAt) {
    currentDevices = devices;
    devicesCapturedAt = capturedAt;
    const body = $('devices');
    if (!body) return;
    syncListScroll('devices', body);
    const fragment = document.createDocumentFragment();
    if (!devices.length) {
      appendEmptyRow(fragment, 6, 'No matching clients', 'Try another device ID, client category, platform, version or status filter.');
      reconcileListRows(body, fragment);
      return;
    }
    devices.forEach((device) => {
      const activeSessions = Number(device.active_session_count) || 0;
      const isExpanded = expandedDevices.has(device.id);
      const row = document.createElement('tr');
      row.dataset.rowKey = `device:${device.id}`;
      row.className = isExpanded ? 'device-row expanded' : 'device-row';

      const clientCell = document.createElement('td');
      labelCell(clientCell, 'Client');
      appendText(clientCell, 'div', device.id, 'device-id');
      const clientMeta = document.createElement('div');
      clientMeta.className = 'client-meta';
      const platform = ['web', 'cli'].includes(device.kind) ? device.kind : device.client_platform;
      appendText(
        clientMeta,
        'span',
        device.kind === 'cli'
          ? t('CLI client')
          : device.kind === 'web'
            ? t('Web client')
            : platformLabel(platform) || t(device.kind === 'mobile' ? 'Mobile client' : 'PC client')
      );
      if (device.client_version) appendText(clientMeta, 'span', device.client_version);
      clientCell.appendChild(clientMeta);
      row.appendChild(clientCell);

      const statusCell = document.createElement('td');
      labelCell(statusCell, 'State');
      const presence = appendText(statusCell, 'span', t(device.online ? 'Online' : 'Offline'), 'presence-state');
      presence.dataset.state = device.online ? 'online' : 'offline';
      if (activeSessions > 0) appendText(statusCell, 'span', sessionSummary(device), 'session-summary');
      row.appendChild(statusCell);

      const connectionCell = document.createElement('td');
      connectionCell.className = 'connection-cell';
      labelCell(connectionCell, 'Route');
      const routes = [];
      const addRoute = (route) => {
        if ((route === 'direct' || route === 'relay') && !routes.includes(route)) routes.push(route);
      };
      for (const { route } of device.control_routes || []) addRoute(route);
      for (const { route } of device.controlled_by_routes || []) addRoute(route);
      if (!routes.length) {
        const empty = appendText(connectionCell, 'span', '—', 'conn-empty');
        empty.title = t('No active connection');
      } else {
        routes.sort((a, b) => (a === b ? 0 : a === 'direct' ? -1 : 1));
        const stack = document.createElement('div');
        stack.className = 'conn-stack';
        for (const route of routes) {
          appendText(stack, 'span', routeLabel(route), route === 'direct' ? 'badge blue' : 'badge slate');
        }
        connectionCell.appendChild(stack);
      }
      row.appendChild(connectionCell);

      const currentCell = appendText(row, 'td', device.online ? formatDuration(device.online_duration_seconds) : '-');
      labelCell(currentCell, 'Uptime');
      setDurationDataset(currentCell, 'current', device, device.online_duration_seconds, capturedAt);

      const lastSeenCell = labelCell(document.createElement('td'), 'Last seen');
      if (device.updated_at) {
        const date = new Date(device.updated_at * 1000);
        const time = appendText(
          lastSeenCell,
          'time',
          date.toLocaleTimeString(i18n.locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
        );
        time.dateTime = date.toISOString();
        time.title = formatTime(device.updated_at);
        appendText(lastSeenCell, 'span', date.toLocaleDateString(i18n.locale()), 'subline');
      } else {
        lastSeenCell.textContent = '-';
      }
      row.appendChild(lastSeenCell);

      const detailCell = document.createElement('td');
      detailCell.className = 'detail-action';
      labelCell(detailCell, 'Detail');
      const detailButton = document.createElement('button');
      detailButton.type = 'button';
      detailButton.dataset.deviceId = device.id;
      detailButton.setAttribute('aria-expanded', String(isExpanded));
      detailButton.setAttribute('aria-label', `${t(isExpanded ? 'Collapse details' : 'Expand details')} · ${device.id}`);
      detailButton.textContent = t(isExpanded ? 'Collapse details' : 'Expand details');
      detailButton.addEventListener('click', (event) => {
        const opening = !expandedDevices.has(device.id);
        if (opening) expandedDevices.add(device.id);
        else expandedDevices.delete(device.id);
        renderDevices(currentDevices);
        if (opening) {
          const detailsRow = event.currentTarget.closest('tr')?.nextElementSibling;
          detailsRow?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
      detailCell.appendChild(detailButton);
      row.appendChild(detailCell);
      fragment.appendChild(row);

      if (isExpanded) {
        const detailsRow = document.createElement('tr');
        detailsRow.dataset.rowKey = `details:${device.id}`;
        detailsRow.className = 'details-row';
        const detailsCell = document.createElement('td');
        detailsCell.colSpan = 6;
        const details = document.createElement('div');
        details.className = 'device-details';
        const connection = appendDetailGroup(details, 'Connection');
        const currentOnline = appendDetailItem(connection, 'Current online', device.online ? formatDuration(device.online_duration_seconds) : '-');
        setDurationDataset(currentOnline, 'current-online', device, device.online_duration_seconds, capturedAt);
        appendDetailItem(connection, 'Online since', formatTime(device.online_since));
        appendDetailItem(connection, 'Last offline time', formatTime(device.online ? 0 : device.updated_at));
        const activeControlCount = Number(device.active_control_count) || 0;
        const activeControlledCount = Number(device.active_controlled_count) || 0;
        const controlling = appendDetailGroup(details, 'Control activity');
        const currentControl = appendDetailItem(controlling, 'Current control', activeDuration(device.current_control_seconds, activeControlCount));
        setDurationDataset(currentControl, 'current-control', device, device.current_control_seconds, capturedAt, activeControlCount > 0, activeControlCount);
        appendDetailItem(controlling, 'Controlling', peerList(device.active_control_targets, device.control_routes), 'peer-list');
        const controlled = appendDetailGroup(details, 'Controlled activity');
        const currentControlled = appendDetailItem(controlled, 'Current controlled', activeDuration(device.current_controlled_seconds, activeControlledCount));
        setDurationDataset(currentControlled, 'current-controlled', device, device.current_controlled_seconds, capturedAt, activeControlledCount > 0, activeControlledCount);
        appendDetailItem(controlled, 'Controlled by', peerList(device.active_controlled_by, device.controlled_by_routes), 'peer-list');
        detailsCell.appendChild(details);
        detailsRow.appendChild(detailsCell);
        fragment.appendChild(detailsRow);
      }
    });
    updateLiveDurations(fragment);
    reconcileListRows(body, fragment);
  }

  function renderSessions(sessions) {
    currentSessions = sessions;
    const body = $('sessions');
    if (!body || !sessionTemplate) return;
    syncListScroll('sessions', body);
    const fragment = document.createDocumentFragment();
    if (!sessions.length) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.dataset.rowKey = 'empty';
      appendText(empty, 'span', t(state.sessions.search ? 'No matching sessions' : 'No active sessions'), 'empty-title');
      appendText(
        empty,
        'span',
        t(state.sessions.search ? 'Try another session or device ID.' : 'Remote sessions will appear here when a connection starts.'),
        'empty-hint'
      );
      fragment.appendChild(empty);
    }
    translateElements(sessionTemplate);
    for (const session of sessions) {
      const row = sessionTemplate.cloneNode(true);
      row.dataset.rowKey = `session:${session.transmission_id}`;
      const guests = session.guest_ids || [];
      const recovering = session.recovering_count || 0;
      const status = row.querySelector('.session-state');
      if (recovering > 0) {
        status.dataset.state = 'recovering';
        status.textContent = recovering < guests.length ? t('{count} of {total} recovering', { count: recovering, total: guests.length }) : t('Recovering');
      } else if (guests.length && session.active !== false) {
        status.dataset.state = 'connected';
        status.textContent = t('Connected');
      } else {
        status.textContent = t('No controllers connected');
      }
      row.querySelector('.session-controller-label').textContent = guests.length > 1 ? t('{count} controllers', { count: guests.length }) : t('Controller');
      const controllers = row.querySelector('.session-controllers');
      for (const guest of guests) {
        const peer = document.createElement('li');
        appendText(peer, 'span', displayControllerId(guest), 'device-id');
        const route = session.guest_routes?.[guest];
        const reported = route === 'direct' || route === 'relay';
        appendText(peer, 'span', reported ? routeLabel(route) : t('Route unreported'), 'session-route');
        controllers.appendChild(peer);
      }
      row.querySelector('.session-host').textContent = session.host_id;
      if (session.transmission_id !== session.host_id) {
        row.querySelector('.session-reference').textContent = t('Session ID: {id}', { id: session.transmission_id });
      }
      const button = row.querySelector('button');
      button.setAttribute('aria-label', t('Disconnect session {id}', { id: session.transmission_id }));
      button.dataset.id = session.transmission_id;
      button.dataset.host = session.host_id;
      button.disabled = disconnectingSessions.has(session.transmission_id) || recovering > 0;
      fragment.appendChild(row);
    }
    reconcileListRows(body, fragment);
  }

  function buildOverviewUrl() {
    const params = new URLSearchParams();
    params.set('device_limit', state.devices.limit);
    params.set('device_offset', state.devices.offset);
    params.set('device_filter', state.devices.filter);
    params.set('device_kind', state.devices.kind);
    if (state.devices.platform) params.set('device_platform', state.devices.platform);
    if (state.devices.version) params.set('device_version', state.devices.version);
    params.set('device_sort', state.devices.sort);
    params.set('device_order', state.devices.order);
    params.set('session_limit', state.sessions.limit);
    params.set('session_offset', state.sessions.offset);
    if (state.devices.search) params.set('device_search', state.devices.search);
    if (state.sessions.search) params.set('session_search', state.sessions.search);
    return `/api/admin/overview?${params.toString()}`;
  }

  function syncPage(pageState, pageData) {
    if (!pageData) return false;
    pageState.limit = pageData.limit;
    pageState.offset = pageData.offset;
    pageState.total = pageData.total;
    if (pageState.total > 0 && pageState.offset >= pageState.total && pageState.limit > 0) {
      pageState.offset = Math.floor((pageState.total - 1) / pageState.limit) * pageState.limit;
      return true;
    }
    return false;
  }

  function updateFilterSummary() {
    const count =
      Number(Boolean(state.devices.platform)) +
      Number(Boolean(state.devices.version)) +
      Number(state.devices.sort !== 'status' || state.devices.order !== 'desc');
    setMessage('device-filter-toggle', count ? 'Filters ({count})' : 'Filters', { count });
    $('device-filter-toggle')?.classList.toggle('has-filters', count > 0);
  }

  function updatePager(kind) {
    const page = state[kind];
    const prefix = kind === 'devices' ? 'device' : 'session';
    const start = page.total === 0 ? 0 : Math.min(page.offset + 1, page.total);
    const end = Math.min(page.offset + page.limit, page.total);
    const info = $(`${prefix}-page-info`);
    if (info) info.textContent = t('{start}-{end} of {total}', { start, end, total: page.total });
    const prev = $(`${prefix}-prev`);
    const next = $(`${prefix}-next`);
    if (prev) prev.disabled = page.offset === 0;
    if (next) next.disabled = page.offset + page.limit >= page.total;
    syncSelectValue($(`${prefix}-limit`), String(page.limit));
    if (kind === 'devices') {
      syncSelectValue($('device-kind'), page.kind);
      syncSelectValue($('device-sort'), page.sort);
      const orderBtn = $('device-order');
      if (orderBtn) {
        orderBtn.textContent = t(page.order === 'asc' ? 'ASC' : 'DESC');
        orderBtn.title = t(page.order === 'asc' ? 'Ascending' : 'Descending');
      }
      updateFilterSummary();
    }
  }

  function applyDeviceCounts(counts) {
    if (counts) {
      ['all', 'online', 'offline', 'active'].forEach((filter) => {
        const el = $(`device-count-${filter}`);
        if (el) el.textContent = Number(counts[filter]) || 0;
      });
    }
    root?.querySelectorAll('[data-device-filter]').forEach((button) => {
      const active = button.dataset.deviceFilter === state.devices.filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function applyDeviceKindCounts(counts) {
    const kindSelect = $('device-kind');
    if (!kindSelect) return;
    if (counts) deviceKindCounts = counts;
    const current = deviceKindCounts;
    const labels = { pc: t('PC'), mobile: t('Mobile'), web: t('Web'), cli: t('CLI') };
    Array.from(kindSelect.options).forEach((option) => {
      const value = option.value;
      const count = current && Object.prototype.hasOwnProperty.call(current, value) ? Number(current[value]) || 0 : null;
      const text = count === null ? labels[value] : `${labels[value]} ${count}`;
      if (option.firstChild && option.firstChild.data !== text) option.firstChild.data = text;
    });
    syncSelectValue(kindSelect, state.devices.kind);
  }

  function applyDeviceClientFilters(options) {
    if (options) deviceClientFilters = options;
    for (const [field, values, label] of [
      ['platform', deviceClientFilters.platforms, 'All platforms'],
      ['version', deviceClientFilters.versions, 'All versions'],
    ]) {
      const select = $(`device-${field}`);
      if (!select) continue;
      const selected = state.devices[field];
      const choices = Array.from(new Set([...(values || []), selected].filter(Boolean)));
      choices.sort((a, b) => (field === 'version' ? b.localeCompare(a, 'en', { numeric: true }) : a.localeCompare(b, 'en')));
      const fragment = document.createDocumentFragment();
      const all = appendText(fragment, 'option', t(label));
      all.value = '';
      for (const value of choices) {
        const option = appendText(fragment, 'option', field === 'platform' ? platformLabel(value) : value);
        option.value = value;
      }
      const next = select.cloneNode(false);
      next.appendChild(fragment);
      patchListNode(select, next);
      syncSelectValue(select, selected);
    }
    updateFilterSummary();
  }

  function setMetric(id, value) {
    const element = $(id);
    if (!element) return;
    const text = String(value ?? '—');
    element.textContent = text;
    element.style.setProperty('--metric-digits', Math.max(3, text.length));
    element.title = text;
  }

  function applyStats(stats) {
    if (!stats) return;
    if (stats.server_version) updateServerVersion(stats.server_version);
    setMetric('metric-devices', stats.online_pc_client_count ?? stats.online_device_count);
    setMetric('metric-mobile', stats.online_mobile_client_count ?? 0);
    setMetric('metric-web', stats.online_web_client_count);
    setMetric('metric-cli', stats.online_cli_client_count ?? 0);
    setMetric('metric-sessions', stats.active_connection_count);
    const daily = stats.daily_active_controllers;
    for (const kind of ['pc', 'mobile', 'web', 'cli']) {
      for (const period of ['today', 'yesterday']) {
        setMetric(`metric-${kind}-${period}`, daily?.[period]?.[kind]);
      }
    }
    const coverage = $('daily-coverage');
    if (coverage) {
      coverage.classList.toggle('hidden', !daily?.today?.partial && !daily?.yesterday?.partial);
      if (daily?.today?.partial) {
        const time = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Shanghai',
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(new Date(daily.started_at * 1000));
        setMessage('daily-coverage', 'Collection started at {time} today · partial data', { time });
      } else if (daily?.yesterday?.partial) {
        setMessage('daily-coverage', 'Yesterday contains partial data from the first collection day.');
      }
    }
    const recovery = $('recovery-count');
    if (recovery) {
      setMessage('recovery-count', 'Recovering: {count}', { count: stats.recovering_connection_count || 0 });
      recovery.classList.toggle('hidden', !stats.recovering_connection_count);
    }
    lastRefreshAt = Date.now();
    updateRefreshTime();
  }

  function applyOverviewData(data) {
    setMessage('refresh-error', '');
    applyStats(data.stats);
    if (data.devices_page?.kind) state.devices.kind = data.devices_page.kind;
    const reloadDevices = syncPage(state.devices, data.devices_page);
    const reloadSessions = syncPage(state.sessions, data.sessions_page);
    if (reloadDevices || reloadSessions) {
      listRefreshPending = true;
      return;
    }
    applyDeviceCounts(data.device_counts);
    applyDeviceKindCounts(data.device_kind_counts);
    applyDeviceClientFilters(data.device_client_filters);
    renderDevices(data.devices || [], Math.floor(Date.now() / 1000));
    renderSessions(data.sessions || []);
    updatePager('devices');
    updatePager('sessions');
    stale = false;
  }

  async function refreshLists() {
    if (!activeScope?.isActive()) return;
    if (listRefreshInFlight) {
      listRefreshPending = true;
      return;
    }
    listRefreshInFlight = true;
    const serial = ++listRefreshSerial;
    const refreshButton = $('list-refresh');
    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.setAttribute('aria-busy', 'true');
    }
    try {
      const requestedUrl = buildOverviewUrl();
      const data = await api.request(requestedUrl, { signal: activeScope.signal });
      if (serial !== listRefreshSerial || !activeScope?.isActive() || requestedUrl !== buildOverviewUrl()) return;
      applyOverviewData(data);
    } catch (error) {
      if (serial === listRefreshSerial && activeScope?.isActive() && !error.isUnauthorized && !error.isAbort) {
        setMessage('refresh-error', 'Connection error');
      }
    } finally {
      listRefreshInFlight = false;
      if (refreshButton) {
        refreshButton.disabled = false;
        refreshButton.setAttribute('aria-busy', 'false');
      }
      if (listRefreshPending && activeScope?.isActive()) {
        listRefreshPending = false;
        void refreshLists();
      }
    }
  }

  async function disconnectSession(id, host, button) {
    if (disconnectingSessions.has(id)) return;
    if (!window.confirm(t('Disconnect all controllers from {host} (session {id})? Devices will stay online.', { id, host }))) return;
    disconnectingSessions.add(id);
    button.disabled = true;
    try {
      await api.rawRequest(`/api/admin/sessions/${encodeURIComponent(id)}/disconnect`, {
        method: 'POST',
        parseJson: false,
      });
      void refreshLists();
    } catch (error) {
      if (!error.isUnauthorized && !error.isAbort) {
        setMessage('refresh-error', 'Failed to disconnect session');
      }
    } finally {
      disconnectingSessions.delete(id);
      renderSessions(currentSessions);
    }
  }

  function scheduleTimers() {
    if (!activeScope) return;
    activeScope.clearTimer(listTimer);
    activeScope.clearTimer(durationTimer);
    listTimer = null;
    durationTimer = null;
    const prefs = refreshPrefs.get();
    refreshPrefs.renderStatus($('refresh-status'), i18n);
    if (!prefs.enabled || document.hidden) return;
    listTimer = activeScope.setInterval(() => {
      if (!listRefreshInFlight) void refreshLists();
    }, prefs.seconds * 1000);
    durationTimer = activeScope.setInterval(() => updateLiveDurations(root), 1000);
  }

  function mount(sectionEl) {
    root = sectionEl;
    sessionTemplate = $('session-template').content.firstElementChild;

    $('sessions').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-id]');
      if (button && !button.disabled) void disconnectSession(button.dataset.id, button.dataset.host, button);
    });

    $('device-filter-toggle').addEventListener('click', (event) => {
      const expanded = event.currentTarget.getAttribute('aria-expanded') !== 'true';
      event.currentTarget.setAttribute('aria-expanded', String(expanded));
      $('client-filters').classList.toggle('is-expanded', expanded);
    });

    $('device-search').addEventListener('input', (event) => {
      state.devices.search = event.target.value.trim();
      state.devices.offset = 0;
      activeScope?.clearTimer(deviceSearchTimer);
      deviceSearchTimer = activeScope?.setTimeout(() => void refreshLists(), 250);
    });

    root.querySelectorAll('[data-device-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        state.devices.filter = button.dataset.deviceFilter;
        state.devices.offset = 0;
        expandedDevices.clear();
        applyDeviceCounts();
        void refreshLists();
      });
    });

    $('device-kind').addEventListener('change', (event) => {
      state.devices.kind = ['pc', 'mobile', 'web', 'cli'].includes(event.target.value) ? event.target.value : 'pc';
      state.devices.platform = '';
      state.devices.version = '';
      state.devices.offset = 0;
      expandedDevices.clear();
      applyDeviceKindCounts();
      applyDeviceClientFilters({ platforms: [], versions: [] });
      void refreshLists();
    });

    for (const field of ['platform', 'version']) {
      $(`device-${field}`).addEventListener('change', (event) => {
        state.devices[field] = event.target.value;
        state.devices.offset = 0;
        expandedDevices.clear();
        void refreshLists();
      });
    }

    $('device-sort').addEventListener('change', (event) => {
      state.devices.sort = event.target.value;
      state.devices.offset = 0;
      void refreshLists();
    });

    $('device-order').addEventListener('click', () => {
      state.devices.order = state.devices.order === 'asc' ? 'desc' : 'asc';
      state.devices.offset = 0;
      void refreshLists();
    });

    $('session-search').addEventListener('input', (event) => {
      state.sessions.search = event.target.value.trim();
      state.sessions.offset = 0;
      activeScope?.clearTimer(sessionSearchTimer);
      sessionSearchTimer = activeScope?.setTimeout(() => void refreshLists(), 250);
    });

    $('device-limit').addEventListener('change', (event) => {
      state.devices.limit = Number(event.target.value);
      state.devices.offset = 0;
      void refreshLists();
    });

    $('session-limit').addEventListener('change', (event) => {
      state.sessions.limit = Number(event.target.value);
      state.sessions.offset = 0;
      void refreshLists();
    });

    $('device-prev').addEventListener('click', () => {
      state.devices.offset = Math.max(0, state.devices.offset - state.devices.limit);
      void refreshLists();
    });

    $('device-next').addEventListener('click', () => {
      if (state.devices.offset + state.devices.limit < state.devices.total) {
        state.devices.offset += state.devices.limit;
        void refreshLists();
      }
    });

    $('session-prev').addEventListener('click', () => {
      state.sessions.offset = Math.max(0, state.sessions.offset - state.sessions.limit);
      void refreshLists();
    });

    $('session-next').addEventListener('click', () => {
      if (state.sessions.offset + state.sessions.limit < state.sessions.total) {
        state.sessions.offset += state.sessions.limit;
        void refreshLists();
      }
    });

    $('list-refresh').addEventListener('click', () => void refreshLists());

    updateRefreshTime();
    applyDeviceCounts();
    applyDeviceKindCounts();
  }

  async function bootstrapSession(signal) {
    return api.request(buildOverviewUrl(), { signal, allowUnauthorized: true });
  }

  async function enter(scope, { preloaded } = {}) {
    activeScope = scope;
    const metricsHelp = root.querySelector('.metrics-help');
    if (metricsHelp) {
      scope.on(document, 'click', (event) => {
        if (!metricsHelp.contains(event.target)) metricsHelp.open = false;
      });
      scope.on(document, 'keydown', (event) => {
        if (event.key === 'Escape' && metricsHelp.open) {
          metricsHelp.open = false;
          metricsHelp.querySelector('summary')?.focus();
        }
      });
    }

    scheduleTimers();

    if (preloaded) {
      applyOverviewData(preloaded);
      if (listRefreshPending) {
        listRefreshPending = false;
        await refreshLists();
      }
      return;
    }

    if (stale || lastRefreshAt === 0 || Date.now() - lastRefreshAt > 1500) {
      await refreshLists();
    } else {
      updateLiveDurations(root);
    }
  }

  function leave() {
    ++listRefreshSerial;
    listRefreshPending = false;
    activeScope = null;
    listTimer = null;
    durationTimer = null;
  }

  function onVisibilityChange(hidden) {
    scheduleTimers();
    if (!hidden && refreshPrefs.get().enabled) {
      void refreshLists();
    }
  }

  function onRefreshPrefsChange() {
    scheduleTimers();
    updateLiveDurations(root);
  }

  function onLanguageChange() {
    if (!root) return;
    refreshPrefs.renderStatus($('refresh-status'), i18n);
    updateRefreshTime();
    applyDeviceKindCounts();
    applyDeviceClientFilters();
    renderDevices(currentDevices);
    renderSessions(currentSessions);
    updatePager('devices');
    updatePager('sessions');
    updateLiveDurations(root);
  }

  function onLogout() {
    ++listRefreshSerial;
    listRefreshInFlight = false;
    listRefreshPending = false;
    expandedDevices.clear();
    disconnectingSessions.clear();
    currentDevices = [];
    currentSessions = [];
    deviceKindCounts = null;
    deviceClientFilters = { platforms: [], versions: [] };
    lastRefreshAt = 0;
    stale = true;
    root = null;
    activeScope = null;
  }

  return {
    id: 'overview',
    translations,
    mount,
    bootstrapSession,
    enter,
    leave,
    refresh: refreshLists,
    markStale: () => {
      stale = true;
    },
    onVisibilityChange,
    onRefreshPrefsChange,
    onLanguageChange,
    onLogout,
  };
}
