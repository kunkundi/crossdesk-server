/**
 * Shared dynamic runtime-settings form renderer used across Settings, Risk,
 * Data management, and Announcements pages.
 * Features:
 * - Scoped to the mounted page container (no global currentPage dependency)
 * - Unsaved-draft (dirty) detection so tab switching never clobbers user edits
 * - Unified API client with timeout, AbortSignal, and CSRF cache/retry
 */
export function createRuntimeManager(ctx) {
  const { api, i18n, dom } = ctx;
  const { t, setText, translateElements } = i18n;
  const { appendText } = dom;

  i18n.registerTranslations({
    zh: {
      'Concurrent handshakes': '全局并发握手上限',
      'Concurrent handshakes per source IP': '单个来源 IP 的并发握手上限',
      'Handshakes per minute per source IP': '单个来源 IP 每分钟的握手上限',
      'Authentication queue capacity (including active jobs)': '认证队列容量（含执行中的任务）',
      'Per-IP handshake limits apply after at least 20 failures and a failure rate above 80% in the one-minute window.': '当同一来源 IP 在一分钟内至少有 20 次握手失败，且失败率超过 80% 时，单 IP 限额开始生效。',
      'Limits how many new connections can be in the handshake stage at once. When all slots are busy, new connections wait.': '限制整台服务器同时处理的握手数。名额占满时，新连接需要等待。',
      'Limits how many handshake slots one frequently failing IP can occupy at the same time.': '限制一个频繁握手失败的 IP 能同时占用多少握手名额，为其他来源留出空间。',
      'Caps the total handshakes accepted from one frequently failing IP within a minute, including ones that have already finished.': '限制一分钟内从同一频繁失败的 IP 接纳的握手总数，已经完成的握手也计入。',
      'Waiting and running authentication requests share these slots. When the queue is full, the server rejects new requests.': '排队中和执行中的认证请求共用这些名额。队列满时，服务器会拒绝新请求。',
      'Caps the slots one source can occupy. Verified controllers are counted by device ID and other clients by source IP.': '限制同一来源可同时占用的认证名额。已验证的控制端按设备 ID 计数，其余客户端按来源 IP 计数。',
      'Controls how quickly one source can start authentication jobs. Further requests stay queued until that source can start another job.': '控制同一来源启动认证的速度。达到上限后，该来源已排队的请求需要等待下一次启动机会。',
      'The clock starts when a request is accepted and includes time spent in the queue. A longer timeout gives requests more time to finish during busy periods.': '从接纳请求时开始计时，排队时间也计入超时。调高此值可让高峰期的请求有更多时间完成认证。',
      'Sets how long a client can use newly issued credentials to authenticate with a TURN relay.': '客户端使用临时凭据连接 TURN 中继。此值决定新签发的凭据可以使用多久。',
      'The clock starts at sign-in. When the session expires, the administrator must sign in again.': '从管理员登录成功时开始计时，到期后需要重新登录。',
      'Clients use these servers to find a direct connection or relay traffic when a direct connection is unavailable.': '客户端使用这些服务器寻找直连路径。无法直连时，可通过中继转发数据。',
      'Address field guide': '地址填写提示',
      'STUN helps clients discover their public address. TURN relays traffic when clients cannot connect directly.': 'STUN 帮助客户端发现对外地址，TURN 在无法直连时转发数据。',
      'Enter a hostname or IP that clients can reach, such as turn.example.com. Enter the port in the next field.': '填写客户端可以访问的域名或 IP，例如 turn.example.com。端口填在下一栏。',
      'Enter the port the service listens on. The default for STUN and TURN is 3478.': '填写服务实际监听的端口。STUN 和 TURN 的默认端口都是 3478。',
      'Select the transports your TURN service supports. Selecting both publishes separate UDP and TCP addresses.': '勾选 TURN 服务支持的传输方式。同时勾选会分别下发 UDP 和 TCP 地址。',
      'Handshake limits': '握手接入限额',
      'Authentication queue': '认证队列',
      'New limits apply to incoming work. Accepted requests keep their deadlines.': '新限额用于后续接入，已接纳的请求保留原截止时间。',
      'Outstanding requests per source': '单来源未完成请求上限',
      'Starts per minute per source': '单来源每分钟启动认证上限',
      'Request timeout (seconds)': '请求超时（秒）',
      'Announcement delivery': '公告推送',
      'The delay applies between successive sends to online devices.': '控制向在线设备连续发送两次公告通知或分片的最短间隔。',
      'Send interval (milliseconds)': '推送间隔（毫秒）',
      'Automatic cleanup': '自动清理',
      'Expired offline identities lose their device ID, credentials and historical associations.': '离线设备到期清理时会删除设备 ID、凭据和历史关联。',
      'Offline identity retention (days)': '离线设备身份保留天数',
      'Log and admin audit retention (days)': '日志及管理数据审计保留天数',
      'Cleanup interval (seconds)': '清理间隔（秒）',
      'ICE and TURN': 'ICE / TURN 配置',
      'Saved addresses apply the next time ICE configuration is issued.': '地址保存后，从下次签发 ICE 配置时生效。',
      'Issued credential lifetime (seconds)': '签发凭据有效期（秒）',
      'Automatic password limits': '自动密码风控',
      'Changes apply to subsequent checks. Active cooldowns keep their expiry time.': '后续认证使用新策略，已开始的冷却保留原到期时间。',
      'Failures per source': '单来源失败阈值',
      'Failures per source and destination': '来源与目标组合失败阈值',
      'Initial cooldown (seconds)': '初始冷却时长（秒）',
      'Maximum cooldown (seconds)': '最长冷却时长（秒）',
      'Admin sessions': '后台登录会话',
      'This lifetime applies at the next sign-in.': '下次登录时使用此有效期。',
      'Session lifetime (hours)': '会话有效期（小时）',
      'Save changes': '保存修改',
      'Settings saved.': '配置已保存。',
      'Current STUN / TURN addresses': '当前生效的 STUN / TURN 地址',
      'No addresses configured.': '当前未配置地址。',
      'No startup addresses.': '启动时未配置地址。',
      'View startup addresses': '查看启动默认地址',
      'Server group {n}': '服务器组 {n}',
      'Edit addresses': '编辑地址',
      'Cancel address edits': '取消地址修改',
      'Address draft': '待保存的地址',
      'TURN addresses in a group share a deployment secret.': '同一组内的 TURN 地址共用部署侧密钥。',
      'Add server group': '添加服务器组',
      'Remove group': '移除组',
      'Add address': '添加地址',
      'Remove address': '移除地址',
      'Host or IP address': '主机名或 IP 地址',
      'Protocol': '协议',
      'Port': '端口',
      'Transport': '传输方式',
      'Select UDP, TCP or both.': '请至少勾选一种传输方式，也可以同时勾选 UDP 和 TCP。',
      'Saving will clear the address list.': '保存后将清空地址列表。',
      'Effective value': '生效值',
      'Concurrent edit detected. Reload to review the current values.': '配置已被其他操作修改，请重新加载核对当前值。',
      'Cannot load or save settings. Retry or reload the page.': '无法读取或保存配置，请重试或重新加载页面。',
      'Check the permitted range of each value.': '请检查各配置值及允许范围。',
      'Maximum cooldown must be at least the initial cooldown.': '最长冷却时长须大于或等于初始冷却时长。',
      'Check the ICE URLs, grouping and deployment TURN secrets.': '请检查 ICE 地址、分组及部署侧 TURN 共享密钥。',
      'Shorten offline retention to {days} days? {count} device identities currently qualify for permanent cleanup, including credentials and historical associations.': '将离线保留期缩短至 {days} 天？当前有 {count} 个设备身份符合永久清理条件，包括凭据和历史关联。',
    },
  });

  const runtimeForms = {
    admission: [
      'Handshake limits',
      'Per-IP handshake limits apply after at least 20 failures and a failure rate above 80% in the one-minute window.',
      {
        max_handshakes: 'Concurrent handshakes',
        source_handshake_concurrency: 'Concurrent handshakes per source IP',
        source_handshakes_per_minute: 'Handshakes per minute per source IP',
      },
    ],
    authentication: [
      'Authentication queue',
      'New limits apply to incoming work. Accepted requests keep their deadlines.',
      {
        auth_queue_capacity: 'Authentication queue capacity (including active jobs)',
        auth_source_capacity: 'Outstanding requests per source',
        auth_source_per_minute: 'Starts per minute per source',
        auth_timeout_seconds: 'Request timeout (seconds)',
      },
    ],
    announcements: [
      'Announcement delivery',
      'The delay applies between successive sends to online devices.',
      { announcement_interval_ms: 'Send interval (milliseconds)' },
    ],
    retention: [
      'Automatic cleanup',
      'Expired offline identities lose their device ID, credentials and historical associations.',
      {
        offline_days: 'Offline identity retention (days)',
        log_days: 'Log and admin audit retention (days)',
        interval_seconds: 'Cleanup interval (seconds)',
      },
    ],
    ice: [
      'ICE and TURN',
      'Saved addresses apply the next time ICE configuration is issued.',
      { turn_ttl_seconds: 'Issued credential lifetime (seconds)' },
    ],
    risk: [
      'Automatic password limits',
      'Changes apply to subsequent checks. Active cooldowns keep their expiry time.',
      {
        source_failures: 'Failures per source',
        pair_failures: 'Failures per source and destination',
        initial_cooldown_seconds: 'Initial cooldown (seconds)',
        max_cooldown_seconds: 'Maximum cooldown (seconds)',
      },
    ],
    session: [
      'Admin sessions',
      'This lifetime applies at the next sign-in.',
      { admin_session_hours: 'Session lifetime (hours)' },
    ],
  };

  const settingsFieldHints = {
    max_handshakes: 'Limits how many new connections can be in the handshake stage at once. When all slots are busy, new connections wait.',
    source_handshake_concurrency: 'Limits how many handshake slots one frequently failing IP can occupy at the same time.',
    source_handshakes_per_minute: 'Caps the total handshakes accepted from one frequently failing IP within a minute, including ones that have already finished.',
    auth_queue_capacity: 'Waiting and running authentication requests share these slots. When the queue is full, the server rejects new requests.',
    auth_source_capacity: 'Caps the slots one source can occupy. Verified controllers are counted by device ID and other clients by source IP.',
    auth_source_per_minute: 'Controls how quickly one source can start authentication jobs. Further requests stay queued until that source can start another job.',
    auth_timeout_seconds: 'The clock starts when a request is accepted and includes time spent in the queue. A longer timeout gives requests more time to finish during busy periods.',
    turn_ttl_seconds: 'Sets how long a client can use newly issued credentials to authenticate with a TURN relay.',
    admin_session_hours: 'The clock starts at sign-in. When the session expires, the administrator must sign in again.',
  };

  const panelControllers = new WeakMap();
  let cachedGroups = null;
  let sessionGeneration = 0;

  function splitIceUrl(url) {
    const [, scheme, host, port, transport] = /^(stun|turn):(\[[^\]]+\]|[^:]+):(\d+)(?:\?transport=(udp|tcp))?$/.exec(url);
    return { scheme, host, port, transport };
  }

  function showIceAddresses(parent, servers, emptyText) {
    if (!servers.length) {
      setText(appendText(parent, 'p', '', 'ice-empty'), emptyText);
      return;
    }
    const groups = appendText(parent, 'dl', '', 'ice-current-groups');
    servers.forEach(({ urls }, index) => {
      const group = appendText(groups, 'div', '', 'ice-current-group');
      setText(appendText(group, 'dt', ''), 'Server group {n}', { n: index + 1 });
      for (const url of urls) {
        const address = appendText(group, 'dd', '', 'ice-current-url');
        const { scheme, transport } = splitIceUrl(url);
        appendText(address, 'span', [scheme, transport].filter(Boolean).join(' · ').toUpperCase(), 'ice-protocol');
        appendText(address, 'code', url).dir = 'ltr';
      }
    });
  }

  function createIceEditor(fields, entry, source, pageRoot) {
    const section = appendText(fields, 'section', '', 'ice-addresses');
    const heading = appendText(section, 'div', '', 'ice-heading');
    setText(appendText(heading, 'h3', ''), 'Current STUN / TURN addresses');
    const edit = appendText(heading, 'button', '');
    edit.type = 'button';
    edit.setAttribute('aria-controls', 'ice-draft');
    const addressHint = appendText(section, 'p', '', 'setting-hint');
    addressHint.id = 'ice-address-hint';
    setText(addressHint, 'Clients use these servers to find a direct connection or relay traffic when a direct connection is unavailable.');
    edit.setAttribute('aria-describedby', addressHint.id);
    const sourceLine = appendText(section, 'p', '', 'ice-source');
    setText(appendText(sourceLine, 'span', ''), 'Configuration source');
    sourceLine.append(' · ');
    setText(appendText(sourceLine, 'span', ''), source);
    showIceAddresses(section, entry.value, 'No addresses configured.');
    if (entry.source === 'override') {
      const defaults = appendText(section, 'details', '', 'ice-defaults');
      setText(appendText(defaults, 'summary', ''), 'View startup addresses');
      showIceAddresses(defaults, entry.default, 'No startup addresses.');
    }

    const draft = appendText(section, 'div', '', 'ice-draft');
    draft.id = 'ice-draft';
    setText(appendText(draft, 'h3', ''), 'Address draft');
    const groupHint = appendText(draft, 'p', '', 'section-description');
    groupHint.id = 'ice-group-hint';
    setText(groupHint, 'TURN addresses in a group share a deployment secret.');
    const guide = appendText(draft, 'details', '', 'ice-field-guide');
    setText(appendText(guide, 'summary', ''), 'Address field guide');
    const definitions = appendText(guide, 'dl', '');
    for (const [id, label, hint] of [
      ['ice-scheme-hint', 'Protocol', 'STUN helps clients discover their public address. TURN relays traffic when clients cannot connect directly.'],
      ['ice-host-hint', 'Host or IP address', 'Enter a hostname or IP that clients can reach, such as turn.example.com. Enter the port in the next field.'],
      ['ice-port-hint', 'Port', 'Enter the port the service listens on. The default for STUN and TURN is 3478.'],
      ['ice-transport-hint', 'Transport', 'Select the transports your TURN service supports. Selecting both publishes separate UDP and TCP addresses.'],
    ]) {
      setText(appendText(definitions, 'dt', ''), label);
      const description = appendText(definitions, 'dd', '');
      description.id = id;
      setText(description, hint);
    }
    const groups = appendText(draft, 'div', '', 'ice-draft-groups');
    const readRowUrls = new WeakMap();
    const empty = appendText(draft, 'p', '', 'ice-empty');
    setText(empty, 'Saving will clear the address list.');
    const add = appendText(draft, 'button', '');
    add.type = 'button';
    add.setAttribute('aria-describedby', groupHint.id);
    setText(add, 'Add server group');

    const iceGroupTemplate = pageRoot.querySelector('#ice-group-template') || document.getElementById('ice-group-template');
    const iceRowTemplate = pageRoot.querySelector('#ice-row-template') || document.getElementById('ice-row-template');

    function numberGroups() {
      Array.from(groups.children).forEach((group, index) => {
        setText(group.querySelector('h4'), 'Server group {n}', { n: index + 1 });
      });
      empty.hidden = groups.childElementCount > 0;
    }

    function addGroup(urls = []) {
      const group = iceGroupTemplate.content.firstElementChild.cloneNode(true);
      groups.append(group);
      translateElements(group);
      const rows = group.querySelector('.ice-rows');
      function removeGroup() {
        const next = group.nextElementSibling || group.previousElementSibling;
        group.remove();
        numberGroups();
        (next?.querySelector('.ice-host') || add).focus();
      }
      function addRow(endpoint) {
        const row = iceRowTemplate.content.firstElementChild.cloneNode(true);
        rows.append(row);
        for (const control of row.querySelectorAll('[aria-describedby]')) {
          const desc = document.getElementById(control.getAttribute('aria-describedby'));
          if (desc?.dataset.i18n) control.dataset.i18nTitle = desc.dataset.i18n;
        }
        translateElements(row);
        const scheme = row.querySelector('.ice-scheme');
        const host = row.querySelector('.ice-host');
        const port = row.querySelector('.ice-port');
        const options = row.querySelector('.ice-transport-options');
        const transports = Array.from(options.querySelectorAll('input'));
        if (endpoint) {
          scheme.value = endpoint.scheme;
          host.value = endpoint.host;
          port.value = endpoint.port;
          if (endpoint.scheme === 'turn') {
            for (const input of transports) input.checked = endpoint.positions.has(input.value);
          }
        }
        const syncTransport = () => {
          const turn = scheme.value === 'turn';
          options.hidden = !turn;
          row.querySelector('.ice-no-transport').hidden = turn;
          for (const input of transports) input.disabled = !turn;
          const missing = turn && !transports.some((input) => input.checked);
          transports[0].setCustomValidity(missing ? t('Select UDP, TCP or both.') : '');
        };
        syncTransport();
        scheme.addEventListener('change', syncTransport);
        options.addEventListener('change', syncTransport);
        transports[0].addEventListener('invalid', syncTransport);
        readRowUrls.set(row, () => {
          let address = host.value.trim();
          if (address.includes(':') && !address.startsWith('[')) address = '[' + address + ']';
          const base = scheme.value + ':' + address + ':' + port.valueAsNumber;
          const selected = scheme.value === 'turn' ? transports.filter((input) => input.checked).map((input) => input.value) : [''];
          return selected.map((transport) => ({
            url: transport ? base + '?transport=' + transport : base,
            position: endpoint ? (endpoint.positions.get(transport) ?? endpoint.firstPosition + 0.5) : Number.MAX_SAFE_INTEGER,
          }));
        });
        row.querySelector('.ice-remove-url').addEventListener('click', () => {
          if (rows.childElementCount === 1) {
            removeGroup();
            return;
          }
          const next = row.nextElementSibling || row.previousElementSibling;
          row.remove();
          next.querySelector('.ice-host').focus();
        });
        return host;
      }
      group.querySelector('.ice-add-url').addEventListener('click', () => addRow().focus());
      group.querySelector('.ice-remove-group').addEventListener('click', removeGroup);
      const endpoints = new Map();
      urls.forEach((url, index) => {
        const { scheme, host, port, transport } = splitIceUrl(url);
        const key = scheme + ':' + host + ':' + port;
        if (!endpoints.has(key)) endpoints.set(key, { scheme, host, port, firstPosition: index, positions: new Map() });
        endpoints.get(key).positions.set(transport || '', index);
      });
      if (endpoints.size) endpoints.forEach((endpoint) => addRow(endpoint));
      else addRow();
      numberGroups();
      return group;
    }

    add.addEventListener('click', () => addGroup().querySelector('.ice-host').focus());

    function setEditing(editing) {
      groups.replaceChildren();
      draft.hidden = !editing;
      edit.setAttribute('aria-expanded', String(editing));
      setText(edit, editing ? 'Cancel address edits' : entry.value.length ? 'Edit addresses' : 'Add address');
      if (editing) {
        if (entry.value.length) entry.value.forEach(({ urls }) => addGroup(urls));
        else addGroup();
        groups.querySelector('.ice-host')?.focus();
      }
    }

    edit.addEventListener('click', () => setEditing(draft.hidden));
    setEditing(false);

    const read = () => {
      if (draft.hidden) return entry.value;
      return Array.from(groups.children, (group) => ({
        urls: Array.from(group.querySelectorAll('.ice-row'))
          .flatMap((row) => readRowUrls.get(row)())
          .sort((a, b) => a.position - b.position)
          .map((item) => item.url),
      }));
    };

    const isDirty = () => {
      if (draft.hidden) return false;
      try {
        return JSON.stringify(read()) !== JSON.stringify(entry.value);
      } catch (_) {
        return true;
      }
    };

    return { read, isDirty };
  }

  function renderGroup(panel, group, message = '') {
    panel.replaceChildren();
    const key = panel.dataset.runtimeGroup;
    const spec = runtimeForms[key];
    if (!spec || !group) return;
    const [title, hint, labels] = spec;
    setText(appendText(panel, 'h2', ''), title);
    setText(appendText(panel, 'p', '', 'section-description'), hint);
    const form = document.createElement('form');
    const fields = document.createElement('fieldset');
    panel.append(form);
    form.append(fields);
    const sources = {
      override: 'Admin override',
      environment: 'Environment variable',
      builtin: 'Built-in default',
    };
    const pageRoot = panel.closest('[data-page]') || document;
    const ice = group.fields.ice_servers;
    const iceEditor = ice ? createIceEditor(fields, ice, sources[ice.source], pageRoot) : null;

    for (const [name, label] of Object.entries(labels)) {
      const entry = group.fields[name];
      const row = appendText(fields, 'label', '', 'runtime-field');
      const caption = appendText(row, 'span', '');
      caption.id = 'label-' + name;
      setText(caption, label);
      const input = document.createElement('input');
      Object.assign(input, { type: 'number', step: 1, min: entry.min, max: entry.max, required: true, value: entry.value });
      input.name = name;
      row.append(input);
      const details = appendText(row, 'small', '');
      details.id = 'info-' + name;
      input.setAttribute('aria-labelledby', caption.id);
      input.setAttribute('aria-describedby', details.id);
      setText(appendText(details, 'span', ''), 'Effective value');
      details.append(' · ', input.value, ' · ');
      setText(appendText(details, 'span', ''), sources[entry.source]);
      if (entry.source === 'override') {
        details.append(' · ');
        setText(appendText(details, 'span', ''), 'Startup default');
        details.append(' ', String(entry.default));
      }
      if (settingsFieldHints[name]) {
        const hintEl = appendText(row, 'small', '', 'setting-hint');
        hintEl.id = 'hint-' + name;
        setText(hintEl, settingsFieldHints[name]);
        input.setAttribute('aria-describedby', hintEl.id + ' ' + details.id);
      }
    }

    const isSettingsPage = panel.closest('[data-page]')?.dataset.page === 'settings';
    const actions = appendText(fields, 'div', '', isSettingsPage ? 'settings-actions' : 'announcement-actions');
    const save = appendText(actions, 'button', '', 'primary');
    save.type = 'submit';
    setText(save, 'Save changes');
    const reset = appendText(actions, 'button', '');
    reset.type = 'button';
    reset.disabled = !Object.values(group.fields).some((field) => field.source === 'override');
    setText(reset, 'Use startup default');
    const status = appendText(panel, 'p', '');
    status.setAttribute('role', 'status');
    setText(status, message);

    const isDirty = () => {
      if (iceEditor?.isDirty()) return true;
      for (const name of Object.keys(labels)) {
        const entry = group.fields[name];
        const input = form.elements.namedItem(name);
        if (input && input.value !== String(entry.value)) return true;
      }
      return false;
    };

    panelControllers.set(panel, { isDirty, key });

    async function submit(restore) {
      const values = {};
      for (const [name, entry] of Object.entries(group.fields)) {
        const input = form.elements.namedItem(name);
        if (restore) {
          if (entry.source === 'override') values[name] = null;
        } else if (name === 'ice_servers') {
          const servers = iceEditor.read();
          if (JSON.stringify(servers) !== JSON.stringify(entry.value)) values[name] = servers;
        } else if (input && input.valueAsNumber !== entry.value) {
          values[name] = input.valueAsNumber;
        }
      }
      if (!Object.keys(values).length) return;
      const generation = sessionGeneration;
      const body = { group: key, expected: group.revision, values };
      fields.disabled = true;
      setText(status, '');
      try {
        if ('offline_days' in values) {
          const days = values.offline_days ?? group.fields.offline_days.default;
          if (days < group.fields.offline_days.value) {
            const preview = await api.request('/api/admin/settings/retention-preview', {
              method: 'POST',
              csrf: true,
              body: { offline_days: days },
            });
            if (generation !== sessionGeneration) return;
            const ok = window.confirm(
              t(
                'Shorten offline retention to {days} days? {count} device identities currently qualify for permanent cleanup, including credentials and historical associations.',
                { days, count: preview.devices }
              )
            );
            if (!ok) return;
            body.confirmed_offline_days = days;
          }
        }
        const saved = await api.request('/api/admin/settings', {
          method: 'POST',
          csrf: true,
          body,
        });
        if (generation !== sessionGeneration) return;
        if (!cachedGroups) cachedGroups = {};
        cachedGroups[key] = saved;
        renderGroup(panel, saved, 'Settings saved.');
      } catch (error) {
        if (generation !== sessionGeneration || error.isUnauthorized || error.isAbort) return;
        const messages = {
          stale_settings: 'Concurrent edit detected. Reload to review the current values.',
          invalid_settings: 'Check the permitted range of each value.',
          invalid_cooldown: 'Maximum cooldown must be at least the initial cooldown.',
          invalid_ice: 'Check the ICE URLs, grouping and deployment TURN secrets.',
        };
        setText(status, messages[error.code] || 'Cannot load or save settings. Retry or reload the page.');
      } finally {
        fields.disabled = false;
      }
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void submit(false);
    });
    reset.addEventListener('click', () => {
      void submit(true);
    });
  }

  async function loadForPage(pageRoot, scope) {
    const panels = Array.from(pageRoot.querySelectorAll('[data-runtime-group]'));
    if (!panels.length) return;
    const generation = sessionGeneration;

    // Immediately hydrate from cache if available (0ms switch back), skipping dirty panels.
    if (cachedGroups) {
      for (const panel of panels) {
        const ctrl = panelControllers.get(panel);
        if (ctrl?.isDirty()) continue;
        const groupData = cachedGroups[panel.dataset.runtimeGroup];
        if (groupData && !panel.firstElementChild) {
          renderGroup(panel, groupData);
        }
      }
    }

    try {
      const groups = await api.request('/api/admin/settings', { signal: scope?.signal });
      if (generation !== sessionGeneration || (scope && !scope.isActive())) return;
      cachedGroups = groups;
      for (const panel of panels) {
        const ctrl = panelControllers.get(panel);
        if (ctrl?.isDirty()) continue;
        renderGroup(panel, groups[panel.dataset.runtimeGroup]);
      }
    } catch (error) {
      if (generation !== sessionGeneration || error.isUnauthorized || error.isAbort) return;
      for (const panel of panels) {
        const ctrl = panelControllers.get(panel);
        if (ctrl?.isDirty()) continue;
        panel.replaceChildren();
        setText(appendText(panel, 'p', '', 'error'), 'Cannot load or save settings. Retry or reload the page.');
      }
    }
  }

  function hasDirtyPanels(pageRoot) {
    if (!pageRoot) return false;
    return Array.from(pageRoot.querySelectorAll('[data-runtime-group]')).some((panel) => {
      return Boolean(panelControllers.get(panel)?.isDirty());
    });
  }

  function clearCache() {
    ++sessionGeneration;
    cachedGroups = null;
  }

  return {
    loadForPage,
    hasDirtyPanels,
    clearCache,
  };
}
