    const chinese = {
      "Server admin": "服务端后台",
      "Admin console": "管理控制台",
      "Server admin console": "服务端管理控制台",
      "Adjust connection admission, authentication queue and ICE configuration.": "调整连接准入、认证队列与 ICE 配置。",
      "Connection type": "连接类型",
      "Route": "连接类型",
      "Uptime": "本次在线",
      "Expand details": "展开详情",
      "Collapse details": "收起详情",
      "No active connection": "无活动连接",
      "Server resources": "服务器资源",
      "Host CPU": "整机 CPU",
      "Server process (100% per core)": "信令进程（单核 100%）",
      "Memory": "内存",
      "Host available / total": "主机可用 / 总量",
      "Server process RSS": "信令进程常驻内存",
      "Network": "网络",
      "Receive": "入站",
      "Transmit": "出站",
      "Signaling capacity": "信令容量",
      "Connections / limit": "当前连接 / 生效上限",
      "Open descriptors / limit": "打开的文件描述符 / 上限",
      "Access & auth": "接入与认证",
      "Admin preferences": "管理偏好",
      "Maximum allowed": "允许的最大值",
      "Refresh preferences": "刷新偏好",
      "Unable to load the connection limit. Reload this page to retry.": "未能读取连接上限，请重新加载此页后重试。",
      "Change connection limit": "调整连接上限",
      "New connection limit": "新连接上限",
      "Apply limit": "立即应用",
      "Use startup default": "恢复启动默认值",
      "Effective connection limit": "实际生效上限",
      "Configuration source": "配置来源",
      "Admin override": "后台覆盖（已保存）",
      "Environment variable": "环境变量",
      "Built-in default": "内置默认值",
      "The configured limit of {configured} is capped by the file descriptor budget.": "配置值为 {configured}，进程的文件描述符预算限制了实际生效上限。",
      "Concurrent handshakes": "全局并发握手上限",
      "Concurrent handshakes per source IP": "单个来源 IP 的并发握手上限",
      "Handshakes per minute per source IP": "单个来源 IP 每分钟的握手上限",
      "Authentication queue capacity (including active jobs)": "认证队列容量（含执行中的任务）",
      "Per-IP handshake limits apply after at least 20 failures and a failure rate above 80% in the one-minute window.": "当同一来源 IP 在一分钟内至少有 20 次握手失败，且失败率超过 80% 时，单 IP 限额开始生效。",
      "Limit saved. Reload the page to verify the effective value.": "连接上限已保存，请重新加载此页以确认实际生效值。",
      "Connection limit saved.": "连接上限已生效。",
      "Unable to save the limit. Refresh and retry.": "未能保存连接上限，请刷新后重试。",
      "Enter a whole number from 1 to {ceiling}.": "请输入 1 至 {ceiling} 的整数。",
      "Lower the limit below the current connection count? Existing connections will stay online. New connections will wait.": "上限将低于当前连接数。已有连接会保持在线，新连接需要等待。是否继续？",
      "Risk controls": "风控管理",
      "Restrict password attempts by source. Signature logins and existing sessions stay available.": "按来源限制密码尝试。签名登录与已有会话不受影响。",
      "Controller ID": "控制端 ID",
      "Source → destination": "来源 → 连接目标",
      "Matching records": "匹配记录",
      "Restricted now": "正在限制",
      "Manual rules": "手动规则",
      "Add restriction": "添加限制",
      "Source IP": "来源 IP",
      "Target": "对象",
      "Duration": "限制时长",
      "Reason (optional)": "备注（可选）",
      "Controller ID or IP": "控制端 ID 或 IP 地址",
      "1 minute": "1 分钟",
      "15 minutes": "15 分钟",
      "1 hour": "1 小时",
      "4 hours": "4 小时",
      "24 hours": "24 小时",
      "7 days": "7 天",
      "30 days": "30 天",
      "Risk records": "风控记录",
      "Search controller, destination or IP": "搜索控制端、连接目标或 IP",
      "All types": "全部类型",
      "Rule source": "规则来源",
      "All records": "全部记录",
      "Automatic records": "自动记录",
      "Failures / threshold": "失败计数 / 阈值",
      "Remaining wait": "剩余等待",
      "Reason": "备注",
      "Device login": "设备登录",
      "Remote connection": "远程连接",
      "Member query": "成员查询",
      "Initial device key binding": "首次设备密钥绑定",
      "Unknown operation": "未知操作",
      "Password verification failed": "密码验证失败",
      "Password verification failed: {operations}": "密码验证失败：{operations}",
      "Manual restriction": "手动限制",
      "Automatic cooldown": "自动冷却",
      "Observing": "观察中",
      "Clear restriction": "解除限制",
      "Clear record": "清除记录",
      "No matching risk records": "暂无匹配的风控记录",
      "Restriction saved.": "限制已保存。",
      "Restriction cleared. New failures can trigger limits again.": "已解除该对象的限制。新的失败仍可能触发限流。",
      "Invalid controller ID or IP address.": "请输入有效的设备 ID 或 IP 地址。",
      "Invalid restriction duration or reason.": "限制时长或备注不符合要求。",
      "Unable to save the rule. The rule limit may have been reached.": "规则保存失败，可能已达到规则数量上限。",
      "Unable to load or update risk controls. Refresh and retry.": "风控数据加载或更新失败，请刷新后重试。",
      "Ends at {time}": "到期时间：{time}",

      'Announcements': '公告管理',
      'New announcement': '新建公告', 'Edit announcement': '编辑公告',
      'Published announcements reach all clients. Editing or republishing makes them unread again.': '公告发布后下发到所有客户端。修改或重新发布后，客户端会重新显示为未读。',
      'Title': '标题', 'Content': '正文', 'Publish': '发布公告',
      'Refresh': '刷新',
      'Save draft': '保存草稿', 'Withdraw and save draft': '撤回并保存草稿',
      'Published': '已发布', 'Draft': '草稿', 'No announcements': '暂无公告',
      'Plain text. Title up to 240 UTF-8 bytes; content up to 8000 bytes.': '支持纯文本。标题最多 240 字节，正文最多 8000 字节（一个中文通常占 3 字节）。',
      'Announcement saved.': '公告已保存。',
      'Delete announcement': '删除公告',
      'Delete this announcement? This cannot be undone.': '确定删除这条公告吗？删除后无法恢复。',
      'Announcement deleted.': '公告已删除。',
      'Announcement changed or was deleted elsewhere. Refresh and select it again.': '公告已被其他管理员修改或删除，请刷新并重新选择。',
      'Announcement text is empty or exceeds the byte limit.': '公告内容为空或超过字节数限制。',
      'Unable to load, save or delete announcements. Please retry.': '加载、保存或删除公告失败，请重试。',
      'Skip to content': '跳转到主要内容',
      'Administration': '服务端管理',
      'Main navigation': '主要导航',
      'Overview': '运行概览',
      'Data management': '数据管理',
      'About': '关于',
      'Device registration, client presence and remote session services for CrossDesk.': '为 CrossDesk 提供设备注册、在线状态和远程会话服务。',
      'Server version': '服务端版本',
      'License': '开源许可证',
      'Project resources': '项目资源',
      'Source code': '源代码',
      'Documentation': '使用文档',
      'Report an issue': '问题反馈',
      'Desktop client': '桌面客户端',
      'Type': '类型',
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
      'Monitoring': '监控',
      'Management': '管理',
      'System': '系统',
      'Loading console…': '正在加载管理控制台…',
      'Sign in with your server administrator account.': '使用服务端管理员账户登录。',
      'Signing in…': '正在登录…',
      'A live view of your clients and remote connections.': '实时掌握客户端在线状态与远程连接情况。',
      'Settings': '设置',
      'Refresh preferences apply to Overview and Server resources in this browser.': '设置保存在当前浏览器，同时用于运行概览和服务器资源页。',
      'Auto-refresh': '自动刷新',
      'Refresh interval': '刷新间隔',
      'Manual refresh': '手动刷新',
      'Auto-refresh every {seconds}s': '每 {seconds} 秒自动刷新',
      'Refresh preferences saved.': '刷新设置已保存。',
      'Unable to save refresh preferences in this browser.': '当前浏览器无法保存刷新设置。',
      'Refresh failed': '刷新失败',
      'PC clients online': '当前在线的电脑客户端',
      'Mobile clients online': '当前在线的 iOS 和安卓客户端',
      'Browser clients online': '当前在线的浏览器客户端',
      'Remote control connections': '当前进行中的远程控制连接',
      'Find clients and inspect their connection activity.': '筛选客户端，查看在线时长与远程连接详情。',
      'Inspect participants and manage ongoing remote sessions.': '查看会话参与者，管理正在进行的远程会话。',
      'Query, export and clean device records': '查询设备记录、导出摘要与清理数据',
      'Durations update every second while this page is visible.': '页面可见时，时长每秒更新。',
      'No matching clients': '没有符合条件的客户端',
      'Try another device ID, client category, platform, version or status filter.': '请尝试其他设备 ID、客户端类型、平台、版本或状态筛选。',
      'No active sessions': '暂无活动会话',
      'Remote sessions will appear here when a connection starts.': '建立远程连接后，会话将显示在这里。',
      'No matching sessions': '没有匹配的会话',
      'Try another session or device ID.': '请尝试其他会话或设备 ID。',
      'Language': '语言',
      'Logout': '退出登录',
      'Admin Login': '管理员登录',
      'Username': '用户名',
      'Password': '密码',
      'Login': '登录',
      'Last refresh:': '最近刷新：',
      'never': '尚未刷新',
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
      'Status': '状态',
      'Last seen': '最近活动',
      'Online since': '上线时间',
      'Current online': '本次在线',
      'Device ID': '设备 ID',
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
      'Online': '在线',
      'Controlled': '被控中',
      'Devices currently being controlled; each device is counted once': '正在被控制的设备，每台设备只计一次',
      'Offline': '离线',
      'All': '全部',
      'Client': '客户端',
      'State': '状态',
      'Detail': '详情',
      'Previous': '上一页',
      'Next': '下一页',
      'Search session or device ID': '搜索会话或设备 ID',
      'Transmission': '会话',
      'Participants': '参与者',
      'Action': '操作',
      'No records': '暂无记录',
      'Unknown': '未知',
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
      'Controller': '控制端',
      'Connected': '已连接',
      'Recovering': '恢复中',
      '{count} of {total} recovering': '{total} 个控制端中有 {count} 个恢复中',
      'No controllers connected': '暂无控制端连接',
      'Session ID: {id}': '会话 ID：{id}',
      'Route unreported': '线路未上报',
      'Invalid username or password': '用户名或密码错误',
      'Too many login attempts. Try again in {seconds} seconds.': '登录尝试过多，请在 {seconds} 秒后重试。',
      'Connection error': '连接失败，请重试',
      'Failed to disconnect session': '断开会话失败',
      'Failed to log out': '退出登录失败，请重试',
      'controlling {count}': '控制 {count} 台',
      'Direct': '直连',
      'Relay': '中继',
      'Unreported': '未上报',
      'controlled by {count}': '被 {count} 台控制',
      'host {id}': '被控端 {id}',
      '{start}-{end} of {total}': '第 {start}-{end} 条，共 {total} 条',
      'Disconnect all controllers from {host} (session {id})? Devices will stay online.': '确定断开所有控制端与被控设备 {host} 的连接（会话 {id}）？设备将保持在线。',
      '{days}d {hours}h': '{days}天 {hours}小时',
      '{hours}h {minutes}m': '{hours}小时 {minutes}分',
      '{minutes}m {seconds}s': '{minutes}分 {seconds}秒',
      '{seconds}s': '{seconds}秒'
    };
    const languageStorageKey = 'crossdesk-admin-language';
    let language = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
    try {
      const saved = localStorage.getItem(languageStorageKey);
      if (saved === 'zh' || saved === 'en') language = saved;
    } catch (_) {}

    function locale() {
      return language === 'zh' ? 'zh-CN' : 'en-US';
    }

    function t(key, values = {}) {
      const text = language === 'zh' ? (chinese[key] || key) : key;
      return text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
    }

    function translateElements(root) {
      for (const attribute of ['text', 'placeholder', 'title', 'aria-label']) {
        const dataAttribute = attribute === 'text' ? 'data-i18n' : `data-i18n-${attribute}`;
        root.querySelectorAll(`[${dataAttribute}]`).forEach(element => {
          const values = attribute === 'text' ? JSON.parse(element.dataset.i18nValues || '{}') : {};
          const value = t(element.getAttribute(dataAttribute), values);
          if (attribute === 'text') element.textContent = value;
          else element.setAttribute(attribute, value);
        });
      }
    }

    function translatePage() {
      document.documentElement.lang = locale();
      updateDocumentTitle();
      document.getElementById('language').value = language;
      translateElements(document);
    }

    function setMessage(id, key, values = {}) {
      const element = document.getElementById(id);
      element.dataset.i18n = key;
      element.dataset.i18nValues = JSON.stringify(values);
      element.textContent = t(key, values);
      if ((id === 'refresh-error' || id === 'resource-error') && ['', 'Connection error', 'Failed to refresh lists'].includes(key)) {
        const status = document.getElementById(id === 'resource-error' ? 'resource-refresh-status' : 'refresh-status');
        status.classList.toggle('failed', Boolean(key));
        renderRefreshStatus(status);
      }
    }

    function setLanguage(value) {
      language = value === 'zh' ? 'zh' : 'en';
      try { localStorage.setItem(languageStorageKey, language); } catch (_) {}
      translatePage();
      revealActiveNavLink();
      updateRefreshControls();
      renderResources(currentResources);
      updateRefreshTime();
      applyDeviceKindCounts();
      applyDeviceClientFilters();
      renderDevices(currentDevices);
      renderSessions(currentSessions);
      updatePager('devices');
      updatePager('sessions');
      updateLiveDurations();
      renderDataPreview();
      renderAnnouncements();
      renderRisk();
    }

    function updateRefreshTime() {
      document.getElementById('last-refresh').textContent = lastRefreshAt
        ? new Date(lastRefreshAt).toLocaleTimeString(locale()) : t('never');
    }

    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const logoutButton = document.getElementById('logout');
    const dashboardNav = document.getElementById('dashboard-nav');

    function revealActiveNavLink() {
      if (dashboardNav.scrollWidth <= dashboardNav.clientWidth) return;
      const active = dashboardNav.querySelector('[aria-current="page"]');
      if (!active) return;
      const nav = dashboardNav.getBoundingClientRect();
      const link = active.getBoundingClientRect();
      if (link.left < nav.left) dashboardNav.scrollLeft += link.left - nav.left;
      else if (link.right > nav.right) dashboardNav.scrollLeft += link.right - nav.right;
    }
    new ResizeObserver(revealActiveNavLink).observe(dashboardNav);

    const pagePath = window.location.pathname.replace(/\/$/, '');
    const pageLabels = {overview: 'Overview', resources: 'Server resources', data: 'Data management',
      risk: 'Risk controls', announcements: 'Announcements', settings: 'Settings', about: 'About'};
    const currentPage = Array.from(dashboardNav.querySelectorAll('[data-page-link]'))
      .find(link => link.pathname === pagePath)?.dataset.pageLink || 'overview';

    function updateDocumentTitle() {
      const title = loginView.classList.contains('hidden') ? pageLabels[currentPage] : 'Admin Login';
      document.title = `${t(title)} · CrossDesk`;
      const headerPage = document.getElementById('header-page');
      if (headerPage) headerPage.textContent = t(title);
    }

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
        order: 'desc'
      },
      sessions: {limit: 10, offset: 0, total: 0, search: ''}
    };
    const searchTimers = {devices: null, sessions: null};
    const expandedDevices = new Set();
    const disconnectingSessions = new Set();
    let currentDevices = [];
    let devicesCapturedAt = 0;
    let currentSessions = [];
    let deviceKindCounts = null;
    let deviceClientFilters = {platforms: [], versions: []};
    let lastRefreshAt = 0;
    let listTimer = null;
    let durationTimer = null;
    let listRefreshSerial = 0;
    let listRefreshInFlight = false;
    let listRefreshPending = false;
    const refreshPage = {overview: refreshLists, resources: refreshResources}[currentPage];
    const refreshStorageKey = 'crossdesk-admin-refresh';
    const autoRefreshInput = document.getElementById('settings-auto-refresh');
    const refreshIntervalSelect = document.getElementById('settings-refresh-interval');
    let refreshSettings = readRefreshSettings();

    function readRefreshSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(refreshStorageKey));
        if (typeof saved?.enabled === 'boolean' &&
            Array.from(refreshIntervalSelect.options).some(option => Number(option.value) === saved.seconds)) {
          return saved;
        }
      } catch (_) {}
      return {enabled: false, seconds: 5};
    }

    function renderRefreshStatus(status) {
      const {enabled, seconds} = refreshSettings;
      status.classList.toggle('manual', !enabled);
      const mode = enabled ? 'Auto-refresh every {seconds}s' : 'Manual refresh';
      const text = t(status.classList.contains('failed') ? 'Refresh failed' : mode, {seconds});
      if (status.textContent !== text) status.textContent = text;
    }

    function updateRefreshControls() {
      autoRefreshInput.checked = refreshSettings.enabled;
      refreshIntervalSelect.disabled = !refreshSettings.enabled;
      refreshIntervalSelect.value = String(refreshSettings.seconds);
      document.querySelectorAll('.refresh-status').forEach(renderRefreshStatus);
      document.getElementById('duration-note').classList.toggle('hidden', currentPage !== 'overview' || !refreshSettings.enabled);
    }

    function stopRefreshTimers() {
      clearInterval(listTimer);
      clearInterval(durationTimer);
      listTimer = null;
      durationTimer = null;
    }

    function schedulePageRefresh() {
      if (!refreshPage) return;
      stopRefreshTimers();
      if (!refreshSettings.enabled || document.hidden || dashboardView.classList.contains('hidden')) return;
      listTimer = setInterval(() => {
        if (!listRefreshInFlight) refreshPage();
      }, refreshSettings.seconds * 1000);
      if (currentPage === 'overview') durationTimer = setInterval(updateLiveDurations, 1000);
    }

    function syncRefreshSettings() {
      refreshSettings = readRefreshSettings();
      updateRefreshControls();
      schedulePageRefresh();
      if (currentPage === 'overview') updateLiveDurations();
    }

    function saveRefreshSettings() {
      try {
        localStorage.setItem(refreshStorageKey, JSON.stringify({
          enabled: autoRefreshInput.checked, seconds: Number(refreshIntervalSelect.value)
        }));
        setMessage('settings-status', 'Refresh preferences saved.');
      } catch (_) {
        setMessage('settings-status', 'Unable to save refresh preferences in this browser.');
      }
      syncRefreshSettings();
    }

    autoRefreshInput.addEventListener('change', saveRefreshSettings);
    refreshIntervalSelect.addEventListener('change', saveRefreshSettings);
    window.addEventListener('storage', event => {
      if (event.key === refreshStorageKey || event.key === null) syncRefreshSettings();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) syncRefreshSettings();
    });

    function showDashboard() {
      document.getElementById('auth-loading').classList.add('hidden');
      loginView.classList.add('hidden');
      loginView.replaceChildren();
      dashboardView.classList.remove('hidden');
      logoutButton.classList.remove('hidden');
      dashboardNav.classList.remove('hidden');
      document.querySelectorAll('[data-page]').forEach(page => {
        page.classList.toggle('hidden', page.dataset.page !== currentPage);
      });
      dashboardNav.querySelectorAll('[data-page-link]').forEach(link => {
        if (link.dataset.pageLink === currentPage) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      revealActiveNavLink();
      updateRefreshControls();
      document.getElementById('about-server-version').textContent = document.getElementById('server-version').textContent;
      setMessage('dashboard-error', '');
      updateDocumentTitle();
      loadRuntimeSettings();
      if (currentPage === 'about') loadUpdate();
      if (currentPage === 'announcements') loadAnnouncements();
      if (currentPage === 'risk') { loadRisk(); if (!listTimer) listTimer = setInterval(loadRisk, 5000); }
      if ((currentPage === 'resources' || currentPage === 'settings') && !currentResources) refreshResources();
      if (currentPage === 'overview') refreshLists();
      schedulePageRefresh();
    }

    function showLogin(message, values = {}) {
      ++runtimeGeneration;
      for (const panel of runtimePanels) panel.replaceChildren();
      document.getElementById('auth-loading').classList.add('hidden');
      resetUpdate();
      resetDeviceData();
      expandedDevices.clear();
      ++riskSerial; riskItems = []; riskOffset = 0; riskTotal = 0; riskStale = true;
      riskElement('form').reset();
      for (const id of ['status', 'error']) setMessage(`risk-${id}`, '');
      for (const id of ['total', 'restricted', 'manual']) riskElement(id).textContent = '—';
      renderRisk();
      ++listRefreshSerial;
      listRefreshPending = false;
      dashboardView.classList.add('hidden');
      if (!loginView.firstElementChild) {
        const form = document.getElementById('login-template').content.cloneNode(true);
        translateElements(form);
        loginView.appendChild(form);
      }
      loginView.classList.remove('hidden');
      logoutButton.classList.add('hidden');
      dashboardNav.classList.add('hidden');
      stopRefreshTimers();
      ++resourceRefreshSerial;
      resourceRefreshButton.disabled = false;
      renderResources(null);
      setMessage('resource-error', '');
      document.getElementById('capacity-form').reset();
      setMessage('capacity-status', '');
      setMessage('login-error', message || '', values);
      updateDocumentTitle();
    }

    async function login(event) {
      event.preventDefault();
      const button = document.getElementById('login-submit');
      const password = document.getElementById('password');
      if (button.disabled) return;
      button.disabled = true;
      setMessage('login-submit', 'Signing in…');
      setMessage('login-error', '');
      const body = JSON.stringify({
        username: document.getElementById('username').value,
        password: password.value
      });
      try {
        const response = await fetch('/api/admin/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          credentials: 'same-origin',
          signal: AbortSignal.timeout(12000),
          body
        });
        if (response.ok) showDashboard();
        else if (response.status === 429) {
          const retryAfter = Number(response.headers.get('Retry-After'));
          const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 900;
          showLogin('Too many login attempts. Try again in {seconds} seconds.', {seconds});
        }
        else showLogin(response.status === 401 ? 'Invalid username or password' : 'Connection error');
      } catch (_) {
        showLogin('Connection error');
      } finally {
        password.value = '';
        button.disabled = false;
        if (button.isConnected) setMessage('login-submit', 'Login');
      }
    }

    async function logout() {
      try {
        const response = await fetch('/api/admin/logout', {method: 'POST', credentials: 'same-origin'});
        if (response.ok || response.status === 401) showLogin('');
        else setMessage('dashboard-error', 'Failed to log out');
      } catch (_) {
        setMessage('dashboard-error', 'Failed to log out');
      }
    }

    function formatTime(value) {
      if (!value) return '-';
      return new Date(value * 1000).toLocaleString(locale());
    }

    function formatDuration(value) {
      let seconds = Number(value) || 0;
      if (seconds < 0) seconds = 0;
      const days = Math.floor(seconds / 86400);
      seconds %= 86400;
      const hours = Math.floor(seconds / 3600);
      seconds %= 3600;
      const minutes = Math.floor(seconds / 60);
      seconds = Math.floor(seconds % 60);
      if (days > 0) return t('{days}d {hours}h', {days, hours});
      if (hours > 0) return t('{hours}h {minutes}m', {hours, minutes});
      if (minutes > 0) return t('{minutes}m {seconds}s', {minutes, seconds});
      return t('{seconds}s', {seconds});
    }

    function appendEmptyRow(body, colSpan, title = 'No records', hint = '') {
      const row = document.createElement('tr');
      row.dataset.rowKey = 'empty';
      const cell = document.createElement('td');
      cell.className = 'empty';
      cell.colSpan = colSpan;
      appendText(cell, 'span', t(title), 'empty-title');
      if (hint) appendText(cell, 'span', t(hint), 'empty-hint');
      row.appendChild(cell);
      body.appendChild(row);
    }

    function appendText(parent, tag, value, className) {
      const element = document.createElement(tag);
      if (className) element.className = className;
      element.textContent = value;
      parent.appendChild(element);
      return element;
    }

    function labelCell(cell, label) {
      cell.dataset.label = t(label);
      return cell;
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
        const activity = t('controlling {count}', {count: controlling});
        const counts = new Map();
        for (const {route} of device.control_routes || []) {
          const label = routeLabel(route);
          counts.set(label, (counts.get(label) || 0) + 1);
        }
        const routes = [...counts].map(([label, count]) => count > 1 ? `${label} ×${count}` : label);
        parts.push(routes.length ? `${activity} (${routes.join(', ')})` : activity);
      }
      if (controlled > 0) parts.push(t('controlled by {count}', {count: controlled}));
      return parts.join(' · ') || '-';
    }

    function routeLabel(route) {
      return t(route === 'direct' ? 'Direct' : route === 'relay' ? 'Relay' : 'Unreported');
    }

    function displayControllerId(id) {
      return id.replace(/^C-/, '');
    }

    function peerList(peers, routes) {
      if (routes?.length) return routes.map(({peer_id, route}) =>
        `${peer_id} (${routeLabel(route)})`).join('\n');
      return Array.isArray(peers) && peers.length ? peers.join('\n') : '-';
    }

    function activeDuration(value, activeCount) {
      return Number(activeCount) > 0 ? formatDuration(value) : '-';
    }

    function platformLabel(platform) {
      const normalized = String(platform || '').toLowerCase();
      if (normalized === 'windows') return 'Windows';
      if (normalized === 'macos') return 'macOS';
      if (normalized === 'linux') return 'Linux';
      if (normalized === 'ios') return 'iOS';
      if (normalized === 'android') return 'Android';
      return platform || '';
    }

    function appendDetailItem(parent, label, value, className, dataset) {
      const item = document.createElement('div');
      appendText(item, 'span', t(label));
      const strong = appendText(item, 'strong', value, className);
      if (dataset) {
        Object.keys(dataset).forEach(key => {
          strong.dataset[key] = dataset[key];
        });
      }
      parent.appendChild(item);
      return strong;
    }

    function appendDetailGroup(parent, title) {
      const group = document.createElement('section');
      group.className = 'detail-group';
      appendText(group, 'h3', t(title));
      const fields = document.createElement('div');
      fields.className = 'detail-grid';
      group.appendChild(fields);
      parent.appendChild(group);
      return fields;
    }

    function syncListScroll(kind, body) {
      const {total, ...query} = state[kind];
      const key = JSON.stringify(query);
      if (body.dataset.query !== key) {
        body.closest('.table-wrap').scrollTop = 0;
        body.dataset.query = key;
      }
    }

    // Patch display markup without replacing unchanged text nodes or buttons.
    function patchListNode(current, next) {
      if (current.isEqualNode(next)) return;
      if (current.nodeType !== next.nodeType || current.nodeName !== next.nodeName) {
        current.replaceWith(next);
        return;
      }
      if (current.nodeType === Node.TEXT_NODE) {
        current.nodeValue = next.nodeValue;
        return;
      }
      for (const attribute of Array.from(current.attributes)) {
        if (!next.hasAttribute(attribute.name)) current.removeAttribute(attribute.name);
      }
      for (const attribute of next.attributes) {
        if (current.getAttribute(attribute.name) !== attribute.value) {
          current.setAttribute(attribute.name, attribute.value);
        }
      }
      const currentChildren = Array.from(current.childNodes);
      const nextChildren = Array.from(next.childNodes);
      nextChildren.forEach((child, index) => {
        if (currentChildren[index]) patchListNode(currentChildren[index], child);
        else current.appendChild(child);
      });
      currentChildren.slice(nextChildren.length).forEach(child => child.remove());
    }

    function reconcileListRows(body, fragment) {
      const scroll = body.closest('.table-wrap');
      const {scrollTop, scrollLeft} = scroll;
      const focused = body.contains(document.activeElement) ? document.activeElement : null;
      const currentRows = new Map(Array.from(body.children, row => [row.dataset.rowKey, row]));
      const nextRows = Array.from(fragment.children);
      const nextKeys = new Set(nextRows.map(row => row.dataset.rowKey));
      for (const [key, row] of currentRows) {
        if (!nextKeys.has(key)) row.remove();
      }
      let cursor = body.firstChild;
      for (const next of nextRows) {
        const row = currentRows.get(next.dataset.rowKey) || next;
        if (row !== next) patchListNode(row, next);
        // Leave rows in place unless the server's order or membership changed.
        if (row !== cursor) body.insertBefore(row, cursor);
        cursor = row.nextSibling;
      }
      if (focused && focused.isConnected && document.activeElement !== focused) {
        focused.focus({preventScroll: true});
      }
      if (scroll.scrollTop !== scrollTop) scroll.scrollTop = scrollTop;
      if (scroll.scrollLeft !== scrollLeft) scroll.scrollLeft = scrollLeft;
    }

    function renderDevices(devices, capturedAt = devicesCapturedAt) {
      currentDevices = devices;
      devicesCapturedAt = capturedAt;
      const body = document.getElementById('devices');
      syncListScroll('devices', body);
      const fragment = document.createDocumentFragment();
      if (!devices.length) {
        appendEmptyRow(fragment, 6, 'No matching clients', 'Try another device ID, client category, platform, version or status filter.');
        reconcileListRows(body, fragment);
        return;
      }
      devices.forEach(device => {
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
        appendText(clientMeta, 'span', device.kind === 'cli' ? t('CLI client') : device.kind === 'web' ? t('Web client')
          : platformLabel(platform) || t(device.kind === 'mobile' ? 'Mobile client' : 'PC client'));
        if (device.client_version) {
          appendText(clientMeta, 'span', device.client_version);
        }
        clientCell.appendChild(clientMeta);
        row.appendChild(clientCell);

        const statusCell = document.createElement('td');
        labelCell(statusCell, 'State');
        const presence = appendText(statusCell, 'span', t(device.online ? 'Online' : 'Offline'), 'presence-state');
        presence.dataset.state = device.online ? 'online' : 'offline';
        if (activeSessions > 0) {
          appendText(statusCell, 'span', sessionSummary(device), 'session-summary');
        }
        row.appendChild(statusCell);

        const connectionCell = document.createElement('td');
        connectionCell.className = 'connection-cell';
        labelCell(connectionCell, 'Route');
        const routes = [];
        const addRoute = route => {
          if ((route === 'direct' || route === 'relay') && !routes.includes(route)) routes.push(route);
        };
        for (const {route} of device.control_routes || []) addRoute(route);
        for (const {route} of device.controlled_by_routes || []) addRoute(route);
        if (!routes.length) {
          const empty = appendText(connectionCell, 'span', '—', 'conn-empty');
          empty.title = t('No active connection');
        } else {
          routes.sort((a, b) => a === b ? 0 : a === 'direct' ? -1 : 1);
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
          const time = appendText(lastSeenCell, 'time', date.toLocaleTimeString(locale(),
            {hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false}));
          time.dateTime = date.toISOString();
          time.title = formatTime(device.updated_at);
          appendText(lastSeenCell, 'span', date.toLocaleDateString(locale()), 'subline');
        } else lastSeenCell.textContent = '-';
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
        detailButton.addEventListener('click', event => {
          const opening = !expandedDevices.has(device.id);
          if (opening) expandedDevices.add(device.id);
          else expandedDevices.delete(device.id);
          renderDevices(currentDevices);
          if (opening) {
            const detailsRow = event.currentTarget.closest('tr').nextElementSibling;
            detailsRow.scrollIntoView({block: 'nearest', inline: 'nearest'});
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
          const currentOnline = appendDetailItem(
            connection, 'Current online',
            device.online ? formatDuration(device.online_duration_seconds) : '-');
          setDurationDataset(currentOnline, 'current-online', device,
            device.online_duration_seconds, capturedAt);
          appendDetailItem(connection, 'Online since', formatTime(device.online_since));
          appendDetailItem(connection, 'Last offline time', formatTime(device.online ? 0 : device.updated_at));
          const activeControlCount = Number(device.active_control_count) || 0;
          const activeControlledCount = Number(device.active_controlled_count) || 0;
          const controlling = appendDetailGroup(details, 'Control activity');
          const currentControl = appendDetailItem(
            controlling, 'Current control',
            activeDuration(device.current_control_seconds, activeControlCount));
          setDurationDataset(currentControl, 'current-control', device,
            device.current_control_seconds, capturedAt,
            activeControlCount > 0, activeControlCount);
          appendDetailItem(controlling, 'Controlling', peerList(device.active_control_targets, device.control_routes), 'peer-list');
          const controlled = appendDetailGroup(details, 'Controlled activity');
          const currentControlled = appendDetailItem(
            controlled, 'Current controlled',
            activeDuration(device.current_controlled_seconds, activeControlledCount));
          setDurationDataset(currentControlled, 'current-controlled', device,
            device.current_controlled_seconds, capturedAt,
            activeControlledCount > 0, activeControlledCount);
          appendDetailItem(controlled, 'Controlled by', peerList(device.active_controlled_by, device.controlled_by_routes), 'peer-list');
          detailsCell.appendChild(details);
          detailsRow.appendChild(detailsCell);
          fragment.appendChild(detailsRow);
        }
      });
      updateLiveDurations(fragment);
      reconcileListRows(body, fragment);
    }

    const sessionTemplate = document.getElementById('session-template').content.firstElementChild;

    function renderSessions(sessions) {
      currentSessions = sessions;
      const body = document.getElementById('sessions');
      syncListScroll('sessions', body);
      const fragment = document.createDocumentFragment();
      if (!sessions.length) {
        const empty = document.createElement('li');
        empty.className = 'empty';
        empty.dataset.rowKey = 'empty';
        appendText(empty, 'span', t(state.sessions.search ? 'No matching sessions' : 'No active sessions'), 'empty-title');
        appendText(empty, 'span', t(state.sessions.search ? 'Try another session or device ID.' :
          'Remote sessions will appear here when a connection starts.'), 'empty-hint');
        fragment.appendChild(empty);
      }
      translateElements(sessionTemplate);
      for (const session of sessions) {
        const row = sessionTemplate.cloneNode(true);
        row.dataset.rowKey = `session:${session.transmission_id}`;
        const guests = session.guest_ids;
        const recovering = session.recovering_count || 0;
        const status = row.querySelector('.session-state');
        if (recovering > 0) {
          status.dataset.state = 'recovering';
          status.textContent = recovering < guests.length
            ? t('{count} of {total} recovering', {count: recovering, total: guests.length}) : t('Recovering');
        } else if (guests.length && session.active !== false) {
          status.dataset.state = 'connected';
          status.textContent = t('Connected');
        } else {
          status.textContent = t('No controllers connected');
        }

        row.querySelector('.session-controller-label').textContent = guests.length > 1
          ? t('{count} controllers', {count: guests.length}) : t('Controller');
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
          row.querySelector('.session-reference').textContent = t('Session ID: {id}', {id: session.transmission_id});
        }
        const button = row.querySelector('button');
        button.setAttribute('aria-label', t('Disconnect session {id}', {id: session.transmission_id}));
        button.dataset.id = session.transmission_id;
        button.dataset.host = session.host_id;
        button.disabled = disconnectingSessions.has(session.transmission_id) || recovering > 0;
        fragment.appendChild(row);
      }
      reconcileListRows(body, fragment);
    }

    document.getElementById('sessions').addEventListener('click', event => {
      const button = event.target.closest('button[data-id]');
      if (button && !button.disabled) disconnectSession(button.dataset.id, button.dataset.host, button);
    });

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

    function syncSelectValue(select, value) {
      if (select.value !== value) select.value = value;
    }

    function updatePager(kind) {
      const page = state[kind];
      const prefix = kind === 'devices' ? 'device' : 'session';
      const start = page.total === 0 ? 0 : Math.min(page.offset + 1, page.total);
      const end = Math.min(page.offset + page.limit, page.total);
      document.getElementById(`${prefix}-page-info`).textContent = t('{start}-{end} of {total}', {start, end, total: page.total});
      document.getElementById(`${prefix}-prev`).disabled = page.offset === 0;
      document.getElementById(`${prefix}-next`).disabled = page.offset + page.limit >= page.total;
      syncSelectValue(document.getElementById(`${prefix}-limit`), String(page.limit));
      if (kind === 'devices') {
        syncSelectValue(document.getElementById('device-kind'), page.kind);
        syncSelectValue(document.getElementById('device-sort'), page.sort);
        document.getElementById('device-order').textContent = t(page.order === 'asc' ? 'ASC' : 'DESC');
        document.getElementById('device-order').title = t(page.order === 'asc' ? 'Ascending' : 'Descending');
        updateFilterSummary();
      }
    }

    function applyDeviceCounts(counts) {
      if (counts) {
        ['all', 'online', 'offline', 'active'].forEach(filter => {
          const count = Number(counts[filter]) || 0;
          const countElement = document.getElementById(`device-count-${filter}`);
          if (countElement) countElement.textContent = count;
        });
      }
      document.querySelectorAll('[data-device-filter]').forEach(button => {
        button.classList.toggle('active', button.dataset.deviceFilter === state.devices.filter);
        button.setAttribute('aria-pressed', button.dataset.deviceFilter === state.devices.filter ? 'true' : 'false');
      });
    }

    function applyDeviceKindCounts(counts) {
      const kindSelect = document.getElementById('device-kind');
      if (!kindSelect) return;
      if (counts) deviceKindCounts = counts;
      counts = deviceKindCounts;
      const labels = {pc: t('PC'), mobile: t('Mobile'), web: t('Web'), cli: t('CLI')};
      Array.from(kindSelect.options).forEach(option => {
        const value = option.value;
        const count = counts && Object.prototype.hasOwnProperty.call(counts, value)
          ? Number(counts[value]) || 0
          : null;
        const text = count === null ? labels[value] : `${labels[value]} ${count}`;
        // Preserve the option's text node when only its live count changes.
        if (option.firstChild.data !== text) option.firstChild.data = text;
      });
      syncSelectValue(kindSelect, state.devices.kind);
    }

    function applyDeviceClientFilters(options) {
      if (options) deviceClientFilters = options;
      for (const [field, values, label] of [
        ['platform', deviceClientFilters.platforms, 'All platforms'],
        ['version', deviceClientFilters.versions, 'All versions']
      ]) {
        const select = document.getElementById(`device-${field}`);
        const selected = state.devices[field];
        const choices = Array.from(new Set([...(values || []), selected].filter(Boolean)));
        choices.sort((a, b) => field === 'version'
          ? b.localeCompare(a, 'en', {numeric: true}) : a.localeCompare(b, 'en'));
        const fragment = document.createDocumentFragment();
        const all = appendText(fragment, 'option', t(label));
        all.value = '';
        for (const value of choices) {
          const option = appendText(fragment, 'option', field === 'platform' ? platformLabel(value) : value);
          option.value = value;
        }
        // Keep native selects intact during polling, including when open.
        const next = select.cloneNode(false);
        next.appendChild(fragment);
        patchListNode(select, next);
        syncSelectValue(select, selected);
      }
      updateFilterSummary();
    }

    function updateFilterSummary() {
      const count = Number(Boolean(state.devices.platform)) + Number(Boolean(state.devices.version))
        + Number(state.devices.sort !== 'status' || state.devices.order !== 'desc');
      setMessage('device-filter-toggle', count ? 'Filters ({count})' : 'Filters', {count});
      document.getElementById('device-filter-toggle').classList.toggle('has-filters', count > 0);
    }

    function setMetric(id, value) {
      const element = document.getElementById(id);
      const text = String(value ?? '—');
      element.textContent = text;
      element.style.setProperty('--metric-digits', Math.max(3, text.length));
      element.title = text;
    }

    let currentResources = null;
    let savingCapacity = false;
    let resourceRefreshSerial = 0;
    const resourceRefreshButton = document.getElementById('resource-refresh');

    async function readServerSnapshot() {
      const path = currentPage === 'settings' ? '/api/admin/capacity' : '/api/admin/resources';
      const response = await fetch(path, {
        credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000)
      });
      if (response.status === 401) { showLogin(''); return null; }
      if (!response.ok) throw new Error();
      return response.json();
    }

    async function refreshResources() {
      if (resourceRefreshButton.disabled || savingCapacity) return false;
      resourceRefreshButton.disabled = true;
      const serial = ++resourceRefreshSerial;
      try {
        const data = await readServerSnapshot();
        if (!data || serial !== resourceRefreshSerial) return false;
        renderResources(data);
        setMessage('resource-error', '');
        return true;
      } catch (_) {
        if (serial === resourceRefreshSerial) {
          if (currentPage === 'settings') setMessage('dashboard-error', 'Unable to load the connection limit. Reload this page to retry.');
          else setMessage('resource-error', 'Connection error');
        }
        return false;
      } finally {
        if (serial === resourceRefreshSerial) resourceRefreshButton.disabled = false;
      }
    }

    resourceRefreshButton.addEventListener('click', refreshResources);

    function renderResources(data) {
      currentResources = data;
      const display = (id, text) => { document.getElementById('resource-' + id).textContent = text; };
      const number = (value, digits = 0) => Number.isFinite(value)
        ? value.toLocaleString(locale(), {maximumFractionDigits: digits}) : '—';
      if (currentPage === 'settings') {
        document.getElementById('capacity-settings').hidden = !data?.limit_ceiling;
        if (data?.limit_ceiling) {
          document.getElementById('capacity-effective').textContent = number(data.connection_limit);
          const sources = {override: 'Admin override', environment: 'Environment variable', builtin: 'Built-in default'};
          document.getElementById('capacity-source').textContent = t(sources[data.limit_source] || '—');
          document.getElementById('capacity-startup').textContent = number(data.environment_limit);
          document.getElementById('capacity-ceiling').textContent = number(data.limit_ceiling);
          const capped = data.connection_limit < data.configured_limit;
          document.getElementById('capacity-fd-limit').classList.toggle('hidden', !capped);
          if (capped) setMessage('capacity-fd-limit', 'The configured limit of {configured} is capped by the file descriptor budget.',
            {configured: number(data.configured_limit)});
          const input = document.getElementById('capacity-input');
          input.max = data.limit_ceiling;
          input.placeholder = data.configured_limit;
          document.getElementById('capacity-default').disabled = savingCapacity || !data.limit_overridden;
        }
        return;
      }
      if (currentPage !== 'resources') return;
      const unit = (value, scale, suffix, digits) => Number.isFinite(value)
        ? number(value / scale, digits) + ' ' + suffix : '—';
      display('sampled', data?.sampled_at ? new Date(data.sampled_at * 1000).toLocaleTimeString(locale()) : '—');
      display('host-cpu', unit(data?.host_cpu_percent, 1, '%', 1));
      display('process-cpu', unit(data?.process_cpu_percent, 1, '%', 1));
      display('memory', unit(data?.memory_available_bytes, 2 ** 30, 'GiB', 2) + ' / ' +
        unit(data?.memory_total_bytes, 2 ** 30, 'GiB', 2));
      display('rss', unit(data?.process_rss_bytes, 2 ** 20, 'MiB', 0));
      display('interface', data?.interface || '');
      display('rx', unit(data?.rx_bytes_per_second, 125000, 'Mbps', 2));
      display('tx', unit(data?.tx_bytes_per_second, 125000, 'Mbps', 2));
      display('connections', number(data?.connections) + ' / ' + number(data?.connection_limit));
      display('fds', number(data?.fd_open) + ' / ' + number(data?.fd_limit));
      const meter = (id, percent) => {
        const bar = document.getElementById(id);
        if (bar) bar.style.width = `${Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))}%`;
      };
      meter('resource-meter-cpu', data?.host_cpu_percent);
      meter('resource-meter-memory', data?.memory_total_bytes
        ? (1 - data.memory_available_bytes / data.memory_total_bytes) * 100 : 0);
      meter('resource-meter-connections', data?.connection_limit
        ? (data.connections / data.connection_limit) * 100 : 0);
    }

    async function saveCapacity(limit) {
      if (savingCapacity || !currentResources?.limit_ceiling) return;
      savingCapacity = true;
      const serial = ++resourceRefreshSerial;
      const form = document.getElementById('capacity-form');
      for (const control of form.elements) control.disabled = true;
      setMessage('capacity-status', '');
      let saved = false;
      try {
        const latest = await readServerSnapshot();
        if (!latest || serial !== resourceRefreshSerial) return;
        renderResources(latest);
        const next = Math.min(limit ?? latest.environment_limit, latest.limit_ceiling);
        if (next < latest.connections && next < latest.connection_limit &&
            !confirm(t('Lower the limit below the current connection count? Existing connections will stay online. New connections will wait.'))) return;
        const session = await fetch('/api/admin/data-session', {credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000)});
        if (session.status === 401) { showLogin(''); return; }
        if (!session.ok) throw new Error();
        const {csrf_token} = await session.json();
        if (serial !== resourceRefreshSerial) return;
        const response = await fetch('/api/admin/capacity', {
          method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(12000),
          headers: {'Content-Type': 'application/json', 'X-CrossDesk-CSRF': csrf_token},
          body: JSON.stringify({max_connections: limit})
        });
        if (response.status === 401) { showLogin(''); return; }
        if (!response.ok) throw new Error((await response.json()).error);
        saved = true;
        if (serial !== resourceRefreshSerial) return;
        form.reset();
        const active = await readServerSnapshot();
        if (!active || serial !== resourceRefreshSerial) return;
        renderResources(active);
        setMessage('capacity-status', 'Connection limit saved.');
      } catch (error) {
        if (serial !== resourceRefreshSerial) return;
        if (saved) {
          renderResources(null);
          setMessage('dashboard-error', 'Limit saved. Reload the page to verify the effective value.');
          return;
        }
        setMessage('capacity-status', error.message === 'invalid_capacity'
          ? 'Enter a whole number from 1 to {ceiling}.' : 'Unable to save the limit. Refresh and retry.',
          {ceiling: currentResources?.limit_ceiling ?? '—'});
      } finally {
        savingCapacity = false;
        for (const control of form.elements) control.disabled = false;
        document.getElementById('capacity-default').disabled = !currentResources?.limit_overridden;
      }
    }

    document.getElementById('capacity-form').addEventListener('submit', event => {
      event.preventDefault();
      void saveCapacity(document.getElementById('capacity-input').valueAsNumber);
    });
    document.getElementById('capacity-default').addEventListener('click', () => { void saveCapacity(null); });

    function applyStats(stats) {
      if (stats.server_version) {
        document.getElementById('server-version').textContent = stats.server_version;
        document.getElementById('about-server-version').textContent = stats.server_version;
      }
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
      const coverage = document.getElementById('daily-coverage');
      coverage.classList.toggle('hidden', !daily?.today?.partial && !daily?.yesterday?.partial);
      if (daily?.today?.partial) {
        const time = new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date(daily.started_at * 1000));
        setMessage('daily-coverage', 'Collection started at {time} today · partial data', {time});
      } else if (daily?.yesterday?.partial) {
        setMessage('daily-coverage', 'Yesterday contains partial data from the first collection day.');
      }
      const recovery = document.getElementById('recovery-count');
      setMessage('recovery-count', 'Recovering: {count}', {count: stats.recovering_connection_count || 0});
      recovery.classList.toggle('hidden', !stats.recovering_connection_count);
      lastRefreshAt = Date.now();
      updateRefreshTime();
    }

    function updateLiveDurations(root = document) {
      if (root === document && document.hidden) return;
      const now = Math.floor(Date.now() / 1000);
      root.querySelectorAll('[data-duration]').forEach(cell => {
        if (cell.dataset.running !== '1') return;
        const base = Number(cell.dataset.base) || 0;
        const capturedAt = Number(cell.dataset.capturedAt) || now;
        const rate = Number(cell.dataset.rate) || 1;
        const elapsed = refreshSettings.enabled ? now - capturedAt : 0;
        const value = formatDuration(base + rate * elapsed);
        if (cell.textContent !== value) cell.textContent = value;
      });
    }

    async function refreshStats() {
      let response;
      try {
        response = await fetch('/api/admin/stats', {credentials: 'same-origin', signal: AbortSignal.timeout(12000)});
      } catch (_) {
        setMessage('refresh-error', 'Connection error');
        return false;
      }
      if (response.status === 401) {
        showLogin('');
        return false;
      }
      if (!response.ok) {
        setMessage('refresh-error', 'Connection error');
        return false;
      }
      const data = await response.json();
      setMessage('refresh-error', '');
      applyStats(data.stats);
      return true;
    }

    async function refreshLists() {
      if (currentPage !== 'overview' || dashboardView.classList.contains('hidden')) return;
      if (listRefreshInFlight) {
        listRefreshPending = true;
        return;
      }
      listRefreshInFlight = true;
      const serial = ++listRefreshSerial;
      const refreshButton = document.getElementById('list-refresh');
      refreshButton.disabled = true;
      refreshButton.setAttribute('aria-busy', 'true');
      try {
        await loadLists(serial);
      } catch (_) {
        if (serial === listRefreshSerial && !dashboardView.classList.contains('hidden')) {
          setMessage('refresh-error', 'Connection error');
        }
      } finally {
        listRefreshInFlight = false;
        refreshButton.disabled = false;
        refreshButton.setAttribute('aria-busy', 'false');
        if (listRefreshPending && !dashboardView.classList.contains('hidden')) {
          listRefreshPending = false;
          void refreshLists();
        }
      }
    }

    async function loadLists(serial) {
      const requestedUrl = buildOverviewUrl();
      const response = await fetch(requestedUrl, {
        credentials: 'same-origin',
        signal: AbortSignal.timeout(12000)
      });
      if (serial !== listRefreshSerial || dashboardView.classList.contains('hidden')) {
        return;
      }
      if (response.status === 401) {
        showLogin('');
        return;
      }
      if (!response.ok) {
        throw new Error('Failed to refresh lists');
      }
      const data = await response.json();
      if (serial !== listRefreshSerial || requestedUrl !== buildOverviewUrl() || dashboardView.classList.contains('hidden')) {
        return;
      }
      setMessage('refresh-error', '');
      applyStats(data.stats);
      if (data.devices_page && data.devices_page.kind) {
        state.devices.kind = data.devices_page.kind;
      }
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
    }

    async function disconnectSession(id, host, button) {
      if (disconnectingSessions.has(id)) return;
      if (!confirm(t('Disconnect all controllers from {host} (session {id})? Devices will stay online.', {id, host}))) return;
      disconnectingSessions.add(id);
      button.disabled = true;
      try {
        const response = await fetch(`/api/admin/sessions/${encodeURIComponent(id)}/disconnect`, {
          method: 'POST',
          credentials: 'same-origin'
        });
        if (response.ok) refreshLists();
        else setMessage('refresh-error', 'Failed to disconnect session');
      } catch (_) {
        setMessage('refresh-error', 'Failed to disconnect session');
      } finally {
        disconnectingSessions.delete(id);
        renderSessions(currentSessions);
      }
    }

    // Native selects can retain :focus-visible after pointer interaction.
    // Track the input method without blurring controls or interrupting typing.
    document.addEventListener('pointerdown', () => {
      document.documentElement.dataset.focusInput = 'pointer';
    }, {capture: true, passive: true});
    document.addEventListener('keydown', event => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey) {
        document.documentElement.dataset.focusInput = 'keyboard';
      }
    }, {capture: true});

    document.getElementById('language').addEventListener('change', event => setLanguage(event.target.value));
    loginView.addEventListener('submit', login);
    document.getElementById('logout').addEventListener('click', logout);
    document.getElementById('device-filter-toggle').addEventListener('click', (event) => {
      const expanded = event.currentTarget.getAttribute('aria-expanded') !== 'true';
      event.currentTarget.setAttribute('aria-expanded', String(expanded));
      document.getElementById('client-filters').classList.toggle('is-expanded', expanded);
    });
    const metricsHelp = document.querySelector('.metrics-help');
    document.addEventListener('click', event => {
      if (!metricsHelp.contains(event.target)) metricsHelp.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && metricsHelp.open) {
        metricsHelp.open = false;
        metricsHelp.querySelector('summary').focus();
      }
    });
    document.getElementById('device-search').addEventListener('input', (event) => {
      state.devices.search = event.target.value.trim();
      state.devices.offset = 0;
      clearTimeout(searchTimers.devices);
      searchTimers.devices = setTimeout(refreshLists, 250);
    });
    document.querySelectorAll('[data-device-filter]').forEach(button => {
      button.addEventListener('click', () => {
        state.devices.filter = button.dataset.deviceFilter;
        state.devices.offset = 0;
        expandedDevices.clear();
        applyDeviceCounts();
        refreshLists();
      });
    });
    document.getElementById('device-kind').addEventListener('change', (event) => {
      state.devices.kind = ['pc', 'mobile', 'web', 'cli'].includes(event.target.value) ? event.target.value : 'pc';
      state.devices.platform = '';
      state.devices.version = '';
      state.devices.offset = 0;
      expandedDevices.clear();
      applyDeviceKindCounts();
      applyDeviceClientFilters({platforms: [], versions: []});
      refreshLists();
    });
    for (const field of ['platform', 'version']) {
      document.getElementById(`device-${field}`).addEventListener('change', event => {
        state.devices[field] = event.target.value;
        state.devices.offset = 0;
        expandedDevices.clear();
        refreshLists();
      });
    }
    document.getElementById('device-sort').addEventListener('change', (event) => {
      state.devices.sort = event.target.value;
      state.devices.offset = 0;
      refreshLists();
    });
    document.getElementById('device-order').addEventListener('click', () => {
      state.devices.order = state.devices.order === 'asc' ? 'desc' : 'asc';
      state.devices.offset = 0;
      refreshLists();
    });
    document.getElementById('session-search').addEventListener('input', (event) => {
      state.sessions.search = event.target.value.trim();
      state.sessions.offset = 0;
      clearTimeout(searchTimers.sessions);
      searchTimers.sessions = setTimeout(refreshLists, 250);
    });
    document.getElementById('device-limit').addEventListener('change', (event) => {
      state.devices.limit = Number(event.target.value);
      state.devices.offset = 0;
      refreshLists();
    });
    document.getElementById('session-limit').addEventListener('change', (event) => {
      state.sessions.limit = Number(event.target.value);
      state.sessions.offset = 0;
      refreshLists();
    });
    document.getElementById('device-prev').addEventListener('click', () => {
      state.devices.offset = Math.max(0, state.devices.offset - state.devices.limit);
      refreshLists();
    });
    document.getElementById('device-next').addEventListener('click', () => {
      if (state.devices.offset + state.devices.limit < state.devices.total) {
        state.devices.offset += state.devices.limit;
        refreshLists();
      }
    });
    document.getElementById('session-prev').addEventListener('click', () => {
      state.sessions.offset = Math.max(0, state.sessions.offset - state.sessions.limit);
      refreshLists();
    });
    document.getElementById('session-next').addEventListener('click', () => {
      if (state.sessions.offset + state.sessions.limit < state.sessions.total) {
        state.sessions.offset += state.sessions.limit;
        refreshLists();
      }
    });
    document.getElementById('list-refresh').addEventListener('click', refreshLists);
    document.addEventListener('visibilitychange', () => {
      schedulePageRefresh();
      if (refreshPage && refreshSettings.enabled && !document.hidden && !dashboardView.classList.contains('hidden')) {
        refreshPage();
      }
    });
    Object.assign(chinese, {
      'Device data requests': '设备数据请求',
      "Query one device and its controller identity. Export a database summary or clean offline records after verifying the requester's authority.": '查询单台设备及其控制端身份；核验申请权限后，可导出数据库摘要或清理离线记录。',
      'Request reference': '请求编号',
      'Query data': '查询数据',
      'Use an opaque case reference, not a name, email, password or verification evidence. For controllers, enter the original device ID.': '请求编号仅用字母、数字、连字符或下划线，不要填写姓名、邮箱、密码或核验材料。查询控制端时请填写原设备 ID。',
      "Exports exclude passwords, hashes, other devices' identifiers, legacy location fields, runtime subscriptions, logs and backups. Cleanups remove related database rows and current in-memory subscriptions; logs, backups and client-local data need separate handling.": '导出不包含密码及摘要、其他设备标识、旧地域字段、运行时订阅、日志或备份。清理会移除关联的数据库记录及当前内存订阅；日志、备份和客户端本地数据需另行处理。',
      'Admin password': '管理员密码',
      "I have verified the requester's authority and the requested scope.": '我已核验申请人的权限，并确认了请求范围。',
      'Export summary (JSON)': '导出摘要（JSON）',
      'Cleanup scope': '清理范围',
      'History only — keep device identity': '仅历史数据，保留设备身份',
      'History and device identity': '历史数据及设备身份',
      'Type the device ID again to confirm': '再次输入设备 ID 以确认',
      'Clean selected data': '清理所选数据',
      'Credential records': '设备身份记录数',
      'Daily activity records': '日活记录数',
      'Association records': '历史关联记录数',
      'Session records': '活动／恢复中会话记录数',
      'Cleanup available': '是否可清理',
      'Yes': '是',
      'No — device or session is active': '否，设备或会话仍在使用',
      'Removes offline state, version/platform, historical associations and daily activity records. The device ID and admission password remain valid.': '清理离线状态、版本／平台、历史关联和日活记录；设备 ID 与准入密码保持有效。',
      'Also removes the registered device ID and password digest. This cannot be undone; reconnecting may register a new device ID.': '同时删除设备登记及密码摘要。此操作不可撤销；再次连接可能登记为新的设备 ID。',
      'Enter the admin password and confirm that you have verified the request.': '请输入管理员密码，并勾选已核验请求权限。',
      'The confirmation device ID does not match.': '确认设备 ID 与当前查询目标不一致。',
      'Clean {id} with scope: {scope}? Logs, backups and local client data will remain.': '确定对设备 {id} 执行“{scope}”？日志、备份和客户端本地数据仍会保留。',
      'Cleanup completed. Audit #{audit}. Removed: {presence} state records, {associations} associations, {credentials} credentials. Logs and backups were not deleted.': '清理完成，审计编号 {audit}。删除 {presence} 条状态、{associations} 条关联、{credentials} 条身份记录；未删除日志和备份。',
      'Export downloaded. Handle the file securely before sharing it with the verified requester.': '摘要已下载。请妥善保管，并确认接收人权限后再提供文件。',
      'Device data not found.': '未找到设备数据。',
      'The device is online or has an active/recoverable session. Disconnect the device and retry after the session ends.': '设备仍在线或存在活动／恢复中会话。请先让设备离线并等待会话结束，再重新查询。',
      'Data changed after the preview. Query again before cleaning.': '预览后数据已发生变化，请重新查询后再清理。',
      'Admin password verification failed. After five failures, wait one minute before retrying.': '管理员密码验证失败。连续失败五次后需等待一分钟再试。',
      'The security token is invalid. Sign in again.': '安全令牌失效，请重新登录。',
      'Too many related records for this tool. Arrange supervised offline processing.': '关联记录过多，超出此工具处理范围，请安排受控的离线处理。',
      'Invalid device ID or request reference.': '设备 ID 或请求编号格式无效。',
      'The operation failed. Query again to verify the current state before retrying.': '操作失败，请重新查询当前状态后再试。'
    });

    let dataPreview = null;
    let dataCsrf = '';
    let dataSerial = 0;
    let dataBusy = false;
    const dataElement = id => document.getElementById(`data-${id}`);

    function resetDeviceData(clearSession = true) {
      ++dataSerial;
      dataPreview = null;
      if (clearSession) {
        dataCsrf = '';
        dataElement('device-id').value = '';
        dataElement('request-ref').value = '';
      }
      dataElement('scope').value = 'history';
      dataElement('result').classList.add('hidden');
      dataElement('summary').replaceChildren();
      dataElement('presence').replaceChildren();
      dataElement('admin-password')?.remove();
      dataElement('confirm-id').value = '';
      dataElement('verified').checked = false;
      setMessage('data-error', '');
      setMessage('data-status', '');
      updateDataButtons();
    }

    function updateDataButtons() {
      for (const id of ['device-id', 'request-ref', 'verified', 'scope', 'confirm-id']) {
        dataElement(id).disabled = dataBusy;
      }
      const password = dataElement('admin-password');
      if (password) password.disabled = dataBusy;
      dataElement('query').disabled = dataBusy;
      dataElement('export').disabled = dataBusy || !dataPreview;
      dataElement('cleanup').disabled = dataBusy || !dataPreview || !dataPreview.cleanup_allowed;
    }

    function renderDataPreview() {
      const scope = dataElement('scope').value;
      setMessage('data-cleanup-help', scope === 'identity'
        ? 'Also removes the registered device ID and password digest. This cannot be undone; reconnecting may register a new device ID.'
        : 'Removes offline state, version/platform, historical associations and daily activity records. The device ID and admission password remain valid.');
      if (!dataPreview) return;
      const summary = dataElement('summary');
      summary.replaceChildren();
      for (const [label, value] of [
        ['Device ID', dataPreview.device_id],
        ['Credential records', dataPreview.credential_records],
        ['Association records', dataPreview.association_records],
        ['Session records', dataPreview.active_session_records],
        ['Daily activity records', dataPreview.daily_controller_activity?.length ?? 0],
        ['Cleanup available', t(dataPreview.cleanup_allowed ? 'Yes' : 'No — device or session is active')]
      ]) appendDetailItem(summary, label, String(value));
      const rows = dataElement('presence');
      rows.replaceChildren();
      for (const record of dataPreview.presence) {
        const row = document.createElement('tr');
        row.className = 'data-presence-row';
        const id = displayControllerId(record.device_id);
        const values = [id, t(record.online ? 'Online' : 'Offline'),
          formatTime(record.updated_at), `${record.client_platform || '-'} / ${record.client_version || '-'}`];
        const labels = ['Device ID', 'State', 'Last seen', 'Client'];
        values.forEach((value, index) => labelCell(appendText(row, 'td', value), labels[index]));
        if (id !== record.device_id) appendText(row.firstElementChild, 'span', t('Controller'), 'subline');
        rows.appendChild(row);
      }
      if (!dataPreview.presence.length) appendEmptyRow(rows, 4);
      dataElement('result').classList.remove('hidden');
      updateDataButtons();
    }

    function dataErrorMessage(code) {
      return ({
        device_not_found: 'Device data not found.',
        device_busy: 'The device is online or has an active/recoverable session. Disconnect the device and retry after the session ends.',
        stale_preview: 'Data changed after the preview. Query again before cleaning.',
        reauthentication_failed: 'Admin password verification failed. After five failures, wait one minute before retrying.',
        invalid_csrf: 'The security token is invalid. Sign in again.',
        device_data_too_large: 'Too many related records for this tool. Arrange supervised offline processing.',
        invalid_request: 'Invalid device ID or request reference.',
        verification_required: 'Enter the admin password and confirm that you have verified the request.',
        confirmation_mismatch: 'The confirmation device ID does not match.'
      })[code] || 'The operation failed. Query again to verify the current state before retrying.';
    }

    async function requestDeviceData(action, body, serial) {
      if (!dataCsrf) {
        const session = await fetch('/api/admin/data-session', {credentials: 'same-origin', cache: 'no-store'});
        if (serial !== dataSerial) return null;
        if (session.status === 401) { showLogin(''); return null; }
        if (!session.ok) throw new Error('data_operation_failed');
        dataCsrf = (await session.json()).csrf_token;
      }
      if (serial !== dataSerial) return null;
      const response = await fetch(`/api/admin/device-data/${action}`, {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: {'Content-Type': 'application/json', 'X-CrossDesk-CSRF': dataCsrf},
        body: JSON.stringify(body)
      });
      if (serial !== dataSerial) return null;
      if (response.status === 401) { showLogin(''); return null; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'data_operation_failed');
      return result;
    }

    async function queryDeviceData(event) {
      event.preventDefault();
      if (dataBusy) return;
      resetDeviceData(false);
      const serial = dataSerial;
      dataBusy = true;
      updateDataButtons();
      try {
        const result = await requestDeviceData('query', {
          device_id: dataElement('device-id').value.trim(),
          request_ref: dataElement('request-ref').value.trim()
        }, serial);
        if (!result || serial !== dataSerial) return;
        dataPreview = result.data;
        const template = dataElement('password-template');
        template.after(template.content.cloneNode(true));
        renderDataPreview();
      } catch (error) {
        if (serial === dataSerial) setMessage('data-error', dataErrorMessage(error.message));
      } finally { dataBusy = false; updateDataButtons(); }
    }

    async function runDeviceDataAction(action) {
      if (dataBusy || !dataPreview) return;
      setMessage('data-error', '');
      setMessage('data-status', '');
      const body = {
        device_id: dataPreview.device_id,
        request_ref: dataElement('request-ref').value.trim(),
        admin_password: dataElement('admin-password').value,
        authorization_verified: dataElement('verified').checked,
        revision: dataPreview.revision,
        scope: dataElement('scope').value,
        confirm_device_id: dataElement('confirm-id').value.trim()
      };
      if (!body.admin_password || !body.authorization_verified) {
        setMessage('data-error', 'Enter the admin password and confirm that you have verified the request.');
        return;
      }
      if (action === 'cleanup') {
        if (body.confirm_device_id !== body.device_id) {
          setMessage('data-error', 'The confirmation device ID does not match.'); return;
        }
        if (!confirm(t('Clean {id} with scope: {scope}? Logs, backups and local client data will remain.', {
          id: body.device_id, scope: t(body.scope === 'identity' ? 'History and device identity' : 'History only — keep device identity')
        }))) return;
      }
      const serial = dataSerial;
      dataElement('admin-password').value = '';
      dataBusy = true;
      updateDataButtons();
      try {
        const result = await requestDeviceData(action, body, serial);
        if (!result || serial !== dataSerial) return;
        if (action === 'export') {
          const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type: 'application/json'}));
          const link = document.createElement('a');
          link.href = url; link.download = `crossdesk-device-${body.device_id}.json`;
          document.body.appendChild(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setMessage('data-status', 'Export downloaded. Handle the file securely before sharing it with the verified requester.');
        } else {
          resetDeviceData(false);
          dataElement('status').removeAttribute('data-i18n');
          dataElement('status').textContent = t('Cleanup completed. Audit #{audit}. Removed: {presence} state records, {associations} associations, {credentials} credentials. Logs and backups were not deleted.', {
            audit: result.audit_id, ...result.removed
          });
          refreshLists();
        }
      } catch (error) {
        if (serial === dataSerial) {
          if (action === 'cleanup' && ['stale_preview', 'device_busy', 'data_operation_failed'].includes(error.message)) resetDeviceData(false);
          setMessage('data-error', dataErrorMessage(error.message));
        }
      } finally { body.admin_password = ''; dataBusy = false; updateDataButtons(); }
    }

    const announcementElement = id => document.getElementById(`announcement-${id}`);
    let announcementItems = [], announcementOffset = 0, announcementTotal = 0;
    let announcementEditing = {id: 0, revision: 0, published: false};
    let announcementBusy = false, announcementLoadSerial = 0;

    function renderAnnouncements() {
      const list = announcementElement('list');
      const focusedId = document.activeElement?.dataset.announcementId;
      list.replaceChildren();
      if (!announcementItems.length) {
        const empty = document.createElement('p');
        empty.textContent = t('No announcements'); list.append(empty);
      }
      for (const item of announcementItems) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'announcement-item';
        button.dataset.announcementId = String(item.id);
        button.disabled = announcementBusy;
        button.setAttribute('aria-pressed', String(item.id === announcementEditing.id));
        const top = document.createElement('span'); top.className = 'announcement-item-top';
        const title = document.createElement('strong'); title.textContent = item.title;
        const badge = document.createElement('span');
        badge.className = `badge ${item.published ? 'green' : 'slate'}`;
        badge.textContent = t(item.published ? 'Published' : 'Draft');
        const meta = document.createElement('small');
        meta.textContent = new Date(item.updated_at * 1000).toLocaleString(locale());
        const excerpt = document.createElement('span');
        excerpt.className = 'announcement-excerpt';
        excerpt.textContent = item.body || '';
        top.append(title, badge);
        button.append(top, meta, excerpt);
        button.addEventListener('click', () => editAnnouncement(item)); list.append(button);
        if (button.dataset.announcementId === focusedId) button.focus({preventScroll: true});
      }
      announcementElement('prev').disabled = announcementBusy || announcementOffset === 0;
      announcementElement('next').disabled = announcementBusy || announcementOffset + 20 >= announcementTotal;
      announcementElement('refresh').disabled = announcementBusy;
      announcementElement('delete').classList.toggle('hidden', !announcementEditing.id || announcementEditing.published);
      announcementElement('page').textContent = `${announcementTotal ? announcementOffset + 1 : 0}–${Math.min(announcementOffset + 20, announcementTotal)} / ${announcementTotal}`;
      setMessage('announcement-editor-heading', announcementEditing.id ? 'Edit announcement' : 'New announcement');
      setMessage('announcement-draft', announcementEditing.published ? 'Withdraw and save draft' : 'Save draft');
    }

    function editAnnouncement(item = {id: 0, revision: 0, published: false, title: '', body: ''}) {
      announcementEditing = {id: item.id, revision: item.revision, published: item.published};
      announcementElement('title').value = item.title;
      announcementElement('body').value = item.body;
      setMessage('announcement-status', ''); setMessage('announcement-error', '');
      renderAnnouncements();
    }

    function announcementError(error) {
      setMessage('announcement-error', error.message === 'stale_announcement'
        ? 'Announcement changed or was deleted elsewhere. Refresh and select it again.'
        : error.message === 'invalid_announcement_text' ? 'Announcement text is empty or exceeds the byte limit.'
        : 'Unable to load, save or delete announcements. Please retry.');
    }

    async function announcementRequest(options) {
      const response = await fetch(`/api/admin/announcements${options ? '' : `?offset=${announcementOffset}`}`, {
        credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000), ...options
      });
      if (response.status === 401) { showLogin(''); throw new Error('unauthorized'); }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return result;
    }

    async function loadAnnouncements() {
      const serial = ++announcementLoadSerial;
      try {
        const data = await announcementRequest();
        if (serial !== announcementLoadSerial || !loginView.classList.contains('hidden')) return;
        announcementItems = data.items; announcementOffset = data.offset; announcementTotal = data.total;
        renderAnnouncements();
      } catch (error) { if (serial === announcementLoadSerial) announcementError(error); }
    }

    async function mutateAnnouncement(body) {
      announcementBusy = true;
      ++announcementLoadSerial;
      announcementElement('form').querySelectorAll('button,input,textarea').forEach(el => el.disabled = true);
      announcementElement('new').disabled = true;
      renderAnnouncements(); setMessage('announcement-error', ''); setMessage('announcement-status', '');
      try {
        const session = await fetch('/api/admin/data-session', {credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000)});
        if (session.status === 401) showLogin('');
        if (!session.ok) throw new Error('unauthorized');
        const {csrf_token} = await session.json();
        const result = await announcementRequest({method: 'POST', headers: {'Content-Type': 'application/json', 'X-CrossDesk-CSRF': csrf_token}, body: JSON.stringify(body)});
        if (body.action === 'delete') {
          editAnnouncement();
          setMessage('announcement-status', 'Announcement deleted.');
        } else {
          announcementEditing = {id: result.id, revision: result.revision, published: body.published};
          setMessage('announcement-status', 'Announcement saved.');
          announcementOffset = 0;
        }
        await loadAnnouncements();
      } catch (error) { announcementError(error); }
      finally {
        announcementBusy = false;
        announcementElement('form').querySelectorAll('button,input,textarea').forEach(el => el.disabled = false);
        announcementElement('new').disabled = false; renderAnnouncements();
      }
    }
    announcementElement('form').addEventListener('submit', async event => {
      event.preventDefault(); if (announcementBusy) return;
      const body = {...announcementEditing, title: announcementElement('title').value.trim(),
        body: announcementElement('body').value.trim(), published: event.submitter?.value === 'publish'};
      const bytes = new TextEncoder();
      if (!body.title || !body.body || bytes.encode(body.title).length > 240 || bytes.encode(body.body).length > 8000) {
        announcementError(new Error('invalid_announcement_text')); return;
      }
      await mutateAnnouncement(body);
    });
    announcementElement('delete').addEventListener('click', async () => {
      if (announcementBusy || !announcementEditing.id || announcementEditing.published) return;
      if (!confirm(t('Delete this announcement? This cannot be undone.'))) return;
      await mutateAnnouncement({action: 'delete', id: announcementEditing.id, revision: announcementEditing.revision});
    });
    announcementElement('new').addEventListener('click', () => editAnnouncement());
    announcementElement('refresh').addEventListener('click', loadAnnouncements);
    announcementElement('prev').addEventListener('click', () => { announcementOffset = Math.max(0, announcementOffset - 20); loadAnnouncements(); });
    announcementElement('next').addEventListener('click', () => { announcementOffset += 20; loadAnnouncements(); });

    Object.assign(chinese, {
      'Server update': '版本升级', 'Install update': '安装更新', 'Check for updates': '检查更新',
      'Install a tagged stable release on the host to enable upgrades.': '请先在宿主机安装带版本标签的稳定版，再使用后台升级。',
      'Update setup': '升级配置指南', 'Check for a new stable release.': '检查是否有新的稳定版本。',
      'Enable the host updater to install releases here.': '在宿主机上启用升级程序后，即可在此安装新版本。',
      'The host updater is offline. Check its service and configuration.': '宿主机升级程序离线，请检查其运行状态和配置。',
      'Update request queued.': '升级程序已收到请求，正在排队。', 'Checking releases…': '正在检查稳定版本…',
      'Latest stable release: {target}.': '最新稳定版本为 {target}。',
      'Version {target} is available.': '发现新版本 {target}。',
      'Verified {target} image for {platform} (SHA-256 prefix {digest}).': '已核实 {target} 的 {platform} 镜像（SHA-256 前缀 {digest}）。',
      'No verified image is available for this platform and release.': '此版本缺少适用于当前平台的已验证镜像。',
      'Unable to verify the image digest file from GitHub Releases.': '无法校验 GitHub Release 中的镜像摘要文件。',
      'Unable to verify the release on Docker Hub. Check again later.': '暂时无法从 Docker Hub 核实镜像，请稍后重新检查。',
      'The image digest or platform changed. Check for updates again.': '镜像摘要或部署平台已变更，请重新检查更新。',
      'Downloading and verifying {target}…': '正在下载并校验 {target}…',
      'Backing up and restarting the signaling service…': '正在备份并重启信令服务…',
      'Recovering the previous version…': '正在恢复升级前的版本…',
      'Verified running version {target}.': '已确认服务端正在运行 {target}。',
      'Update failed. Check the host updater log, then check again.': '升级操作失败，请查看宿主机升级日志后重新检查。',
      'Restored version {current}. Check the host updater log.': '已恢复到 {current}，请查看宿主机升级日志。',
      'Recovery requires attention on the host.': '请在宿主机上检查备份和升级日志，手动处理恢复。',
      'Waiting for the signaling service to reconnect…': '正在等待信令服务重新连接…',
      'The release or update state changed. Refresh the status.': '版本或升级状态已变更，请刷新状态。',
      'Refresh status': '刷新状态',
      'Install {target}? This restarts signaling, interrupts connections and requires signing in again.': '确定安装 {target}？信令服务将重启，现有连接会中断，完成后需要重新登录。'
    });
    const updateMessages = {
      unversioned: 'Install a tagged stable release on the host to enable upgrades.',
      disabled: 'Enable the host updater to install releases here.',
      idle: 'Check for a new stable release.', queued: 'Update request queued.', checking: 'Checking releases…',
      available: 'Version {target} is available.', current: 'Latest stable release: {target}.',
      downloading: 'Downloading and verifying {target}…', installing: 'Backing up and restarting the signaling service…',
      recovering: 'Recovering the previous version…', success: 'Verified running version {target}.',
      failed: 'Update failed. Check the host updater log, then check again.',
      rolled_back: 'Restored version {current}. Check the host updater log.',
      recovery_failed: 'Recovery requires attention on the host.'
    };
    const imageErrors = {
      image_unavailable: 'No verified image is available for this platform and release.',
      release_image_unavailable: 'Unable to verify the image digest file from GitHub Releases.',
      hub_unavailable: 'Unable to verify the release on Docker Hub. Check again later.',
      image_changed: 'The image digest or platform changed. Check for updates again.'
    };
    const updateElement = id => document.getElementById('update-' + id);
    let updateTimer, updateSerial = 0, updateTarget = '', updatePending = false, updateRetry = false;
    let updateImage = null;

    function resetUpdate() {
      ++updateSerial;
      clearTimeout(updateTimer);
      updateTarget = '';
      updateImage = null;
      updatePending = updateRetry = false;
      updateElement('password').value = '';
      updateElement('form').hidden = updateElement('check').hidden = true;
    }

    async function loadUpdate(action) {
      const serial = ++updateSerial;
      clearTimeout(updateTimer);
      const form = updateElement('form'), button = updateElement('check');
      const password = updateElement('password').value;
      if (action) updateElement('password').value = '';
      button.disabled = form.querySelector('button').disabled = true;
      const options = {credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000)};
      try {
        if (action) {
          const session = await fetch('/api/admin/data-session', options);
          if (serial !== updateSerial) return;
          if (session.status === 401) { showLogin(''); return; }
          if (!session.ok) throw new Error();
          const {csrf_token} = await session.json();
          const body = action === 'install' ? {action, target: updateTarget, image: updateImage, admin_password: password} : {action};
          Object.assign(options, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CrossDesk-CSRF': csrf_token}, body: JSON.stringify(body)});
        }
        const response = await fetch('/api/admin/update', options);
        if (serial !== updateSerial) return;
        if (response.status === 401) {
          if (updatePending) window.location.reload();
          else showLogin('');
          return;
        }
        const state = await response.json();
        if (serial !== updateSerial) return;
        if (!response.ok) throw new Error(state.error);
        if (state.server_version && state.server_version !== document.getElementById('server-version').textContent) {
          window.location.reload();
          return;
        }
        updateTarget = state.target || '';
        updateImage = state.image || null;
        form.hidden = state.phase !== 'available';
        updatePending = ['queued','checking','downloading','installing','recovering'].includes(state.phase);
        updateRetry = state.phase === 'recovery_failed';
        button.hidden = updatePending || state.phase === 'disabled';
        setMessage('update-check', updateRetry ? 'Refresh status' : 'Check for updates');
        if (state.phase === 'available' && updateImage) {
          setMessage('update-status', 'Verified {target} image for {platform} (SHA-256 prefix {digest}).',
            {target: updateTarget, platform: updateImage.platform, digest: updateImage.digest.slice(7, 19)});
        } else {
          setMessage('update-status', imageErrors[state.reason] || updateMessages[state.phase] || 'Connection error', state);
        }
        if (updatePending) updateTimer = setTimeout(loadUpdate, 2000);
      } catch (error) {
        if (serial !== updateSerial) return;
        const messages = {
          reauthentication_failed: dataErrorMessage('reauthentication_failed'),
          invalid_csrf: dataErrorMessage('invalid_csrf'),
          updater_offline: 'The host updater is offline. Check its service and configuration.',
          update_busy: 'The release or update state changed. Refresh the status.',
          stale_update: 'The release or update state changed. Refresh the status.'
        };
        const retryPassword = error.message === 'reauthentication_failed';
        form.hidden = !retryPassword;
        button.hidden = false;
        updateRetry = true;
        setMessage('update-check', 'Refresh status');
        setMessage('update-status', messages[error.message] || (updatePending ? 'Waiting for the signaling service to reconnect…' : 'Connection error'));
        if (updatePending) updateTimer = setTimeout(loadUpdate, 3000);
      } finally {
        if (serial === updateSerial) button.disabled = form.querySelector('button').disabled = false;
      }
    }
    updateElement('check').addEventListener('click', () => loadUpdate(updateRetry ? undefined : 'check'));
    updateElement('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!event.target.querySelector('button').disabled &&
          confirm(t('Install {target}? This restarts signaling, interrupts connections and requires signing in again.', {target: updateTarget}))) loadUpdate('install');
    });

    const riskElement = id => document.getElementById(`risk-${id}`);
    let riskItems = [], riskOffset = 0, riskTotal = 0, riskSerial = 0;
    let riskBusy = false, riskStale = true, riskLoading = false, riskReloadPending = false, riskLoadError = false;
    function riskWait(seconds) {
      if (!seconds) return '—';
      const units = language === 'zh' ? ['天', '小时', '分钟', '秒'] : ['d', 'h', 'm', 's'];
      const sizes = [86400, 3600, 60, 1];
      const index = sizes.findIndex(size => seconds >= size);
      return `${Math.ceil(seconds / sizes[index])} ${units[index]}`;
    }
    function riskReason(item) {
      const labels = {device_login: 'Device login', remote_connection: 'Remote connection',
        member_query: 'Member query', device_key_binding: 'Initial device key binding'};
      const operations = (item.operations || []).map(operation => t(labels[operation] || 'Unknown operation'));
      const notes = [];
      if (item.failures > 0) notes.push(operations.length
        ? t('Password verification failed: {operations}', {operations: operations.join(language === 'zh' ? '、' : ', ')})
        : t('Password verification failed'));
      if (item.reason) notes.push(item.reason);
      return notes.join('\n') || '—';
    }
    function renderRisk() {
      const rows = riskElement('rows');
      const focused = document.activeElement?.dataset.riskKey;
      const headings = rows.closest('table').tHead.rows[0].cells;
      rows.replaceChildren();
      for (const item of riskItems) {
        const row = document.createElement('tr');
        const target = document.createElement('td');
        const name = document.createElement('span'); name.className = 'risk-target'; name.textContent = item.scope === 'pair' ? `${item.source} → ${item.destination}` : item.target;
        const kind = document.createElement('span'); kind.className = 'risk-target-kind'; kind.textContent = t((item.source_scope || item.scope) === 'ip' ? 'Source IP' : 'Controller ID');
        target.append(name, kind); row.append(target);
        const state = document.createElement('td'), badge = document.createElement('span');
        badge.className = `risk-state${item.retry_after > 0 ? ' restricted' : ''}`;
        badge.textContent = t(item.manual ? 'Manual restriction' : item.retry_after > 0 ? 'Automatic cooldown' : 'Observing');
        state.append(badge); row.append(state);
        const failures = document.createElement('td'); failures.textContent = `${item.failures} / ${item.threshold}`; row.append(failures);
        const remaining = document.createElement('td'); remaining.textContent = riskWait(item.retry_after);
        if (item.expires_at) remaining.title = t('Ends at {time}', {time: new Date(item.expires_at * 1000).toLocaleString(locale())});
        row.append(remaining);
        const reason = document.createElement('td'); reason.className = 'risk-reason'; reason.textContent = riskReason(item); row.append(reason);
        const actions = document.createElement('td'), clear = document.createElement('button');
        clear.type = 'button'; clear.className = 'danger'; clear.dataset.riskKey = `${item.scope}:${item.target}`;
        clear.disabled = riskBusy || riskStale;
        clear.textContent = t(item.manual || item.retry_after > 0 ? 'Clear restriction' : 'Clear record');
        clear.addEventListener('click', () => mutateRisk({action: 'clear', scope: item.scope, target: item.target}));
        actions.append(clear); row.append(actions);
        Array.from(row.cells).forEach((cell, index) => { cell.dataset.label = headings[index].textContent; });
        rows.append(row);
      }
      if (!riskItems.length) {
        const row = document.createElement('tr'), cell = document.createElement('td');
        cell.colSpan = 6; cell.className = 'muted'; cell.textContent = t('No matching risk records'); row.append(cell); rows.append(row);
      }
      if (focused) Array.from(rows.querySelectorAll('button')).find(button => button.dataset.riskKey === focused)?.focus({preventScroll: true});
      riskElement('page-info').textContent = `${riskTotal ? riskOffset + 1 : 0}–${Math.min(riskOffset + 50, riskTotal)} / ${riskTotal}`;
      riskElement('prev').disabled = riskBusy || riskOffset === 0;
      riskElement('next').disabled = riskBusy || riskOffset + 50 >= riskTotal;
      riskElement('refresh').disabled = riskBusy;
    }
    function riskError(error) {
      const messages = {invalid_risk_target: 'Invalid controller ID or IP address.',
        invalid_risk_rule: 'Invalid restriction duration or reason.',
        risk_rule_not_saved: 'Unable to save the rule. The rule limit may have been reached.'};
      setMessage('risk-error', messages[error.message] || 'Unable to load or update risk controls. Refresh and retry.');
    }
    async function riskRequest(url, options = {}) {
      const response = await fetch(url, {...options, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000)});
      if (response.status === 401) { showLogin(''); throw new Error('unauthorized'); }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'risk_unavailable');
      return result;
    }
    async function loadRisk() {
      if (currentPage !== 'risk' || document.hidden || !loginView.classList.contains('hidden') || riskBusy) return;
      if (riskLoading) { riskReloadPending = true; return; }
      const serial = ++riskSerial; riskLoading = true;
      try {
        const params = new URLSearchParams({offset: riskOffset, search: riskElement('search').value.trim(),
          scope: riskElement('filter-scope').value, kind: riskElement('filter-kind').value});
        const data = await riskRequest(`/api/admin/risk?${params}`);
        if (serial !== riskSerial || !loginView.classList.contains('hidden')) return;
        riskItems = data.items; riskTotal = data.total; riskOffset = data.offset; riskStale = false;
        for (const field of ['total', 'restricted', 'manual']) riskElement(field).textContent = data[field];
        if (riskLoadError) { setMessage('risk-error', ''); riskLoadError = false; }
        renderRisk();
      } catch (error) { if (serial === riskSerial) { riskLoadError = true; riskStale = true; riskError(error); renderRisk(); } }
      finally { riskLoading = false; if (riskReloadPending) { riskReloadPending = false; loadRisk(); } }
    }
    async function mutateRisk(body) {
      if (riskBusy) return;
      riskBusy = true; riskLoadError = false; ++riskSerial;
      riskElement('form').querySelectorAll('button,input,select').forEach(element => element.disabled = true);
      renderRisk(); setMessage('risk-error', ''); setMessage('risk-status', '');
      try {
        const session = await riskRequest('/api/admin/data-session');
        await riskRequest('/api/admin/risk', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CrossDesk-CSRF': session.csrf_token}, body: JSON.stringify(body)});
        if (!loginView.classList.contains('hidden')) return;
        if (body.action === 'restrict') { riskElement('target').value = ''; riskElement('reason').value = ''; riskOffset = 0; }
        setMessage('risk-status', body.action === 'restrict' ? 'Restriction saved.' : 'Restriction cleared. New failures can trigger limits again.');
      } catch (error) { if (loginView.classList.contains('hidden')) riskError(error); }
      finally {
        riskBusy = false; riskStale = true;
        riskElement('form').querySelectorAll('button,input,select').forEach(element => element.disabled = false);
        renderRisk(); loadRisk();
      }
    }
    riskElement('form').addEventListener('submit', event => {
      event.preventDefault();
      mutateRisk({action: 'restrict', scope: riskElement('scope').value, target: riskElement('target').value.trim(),
        duration_seconds: Number(riskElement('duration').value), reason: riskElement('reason').value.trim()});
    });
    riskElement('refresh').addEventListener('click', loadRisk);
    riskElement('prev').addEventListener('click', () => { ++riskSerial; riskOffset = Math.max(0, riskOffset - 50); loadRisk(); });
    riskElement('next').addEventListener('click', () => { ++riskSerial; riskOffset += 50; loadRisk(); });
    let riskSearchTimer;
    riskElement('search').addEventListener('input', () => {
      ++riskSerial; clearTimeout(riskSearchTimer);
      riskSearchTimer = setTimeout(() => { riskOffset = 0; loadRisk(); }, 250);
    });
    for (const id of ['filter-scope', 'filter-kind']) riskElement(id).addEventListener('change', () => { ++riskSerial; riskOffset = 0; loadRisk(); });

    dataElement('query-form').addEventListener('submit', queryDeviceData);
    for (const id of ['device-id', 'request-ref']) dataElement(id).addEventListener('input', () => resetDeviceData(false));
    dataElement('scope').addEventListener('change', () => { dataElement('confirm-id').value = ''; renderDataPreview(); });
    dataElement('export').addEventListener('click', () => runDeviceDataAction('export'));
    dataElement('cleanup').addEventListener('click', () => runDeviceDataAction('cleanup'));
    renderDataPreview();
    if (currentPage === 'settings') {
      const tabs = Array.from(document.querySelectorAll('.settings-tabs [role="tab"]'));
      function selectTab(active) {
        for (const tab of tabs) {
          const selected = tab === active;
          tab.tabIndex = selected ? 0 : -1;
          tab.setAttribute('aria-selected', String(selected));
          document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
        }
      }
      const tabFromHash = () => tabs.find(tab => '#' + tab.getAttribute('aria-controls') === location.hash) || tabs[0];
      selectTab(tabFromHash());
      window.addEventListener('hashchange', () => selectTab(tabFromHash()));
      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => {
          selectTab(tab);
          history.replaceState(history.state, '', '#' + tab.getAttribute('aria-controls'));
        });
        tab.addEventListener('keydown', event => {
          const next = {ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
            Home: 0, End: tabs.length - 1}[event.key];
          if (next === undefined) return;
          event.preventDefault();
          tabs[next].focus();
          tabs[next].click();
        });
      });
    }

    const runtimePanels = document.querySelectorAll(`[data-page="${currentPage}"] [data-runtime-group]`);
    let runtimeGeneration = 0;
    const runtimeForms = {
      access: ['Server access keys', 'Require clients to prove possession of an authorized Ed25519 access key before device registration, login or TURN credential issuance. Leave the list empty to allow open access.', {}],
      admission: ['Handshake limits', 'Per-IP handshake limits apply after at least 20 failures and a failure rate above 80% in the one-minute window.', {
        max_handshakes: 'Concurrent handshakes', source_handshake_concurrency: 'Concurrent handshakes per source IP',
        source_handshakes_per_minute: 'Handshakes per minute per source IP'}],
      authentication: ['Authentication queue', 'New limits apply to incoming work. Accepted requests keep their deadlines.', {
        auth_queue_capacity: 'Authentication queue capacity (including active jobs)', auth_source_capacity: 'Outstanding requests per source',
        auth_source_per_minute: 'Starts per minute per source', auth_timeout_seconds: 'Request timeout (seconds)'}],
      announcements: ['Announcement delivery', 'The delay applies between successive sends to online devices.', {
        announcement_interval_ms: 'Send interval (milliseconds)'}],
      retention: ['Automatic cleanup', 'Expired offline identities lose their device ID, credentials and historical associations.', {
        offline_days: 'Offline identity retention (days)', log_days: 'Log and admin audit retention (days)', interval_seconds: 'Cleanup interval (seconds)'}],
      ice: ['ICE and TURN', 'Saved addresses apply the next time ICE configuration is issued.', {
        turn_ttl_seconds: 'Issued credential lifetime (seconds)'}],
      risk: ['Automatic password limits', 'Changes apply to subsequent checks. Active cooldowns keep their expiry time.', {
        source_failures: 'Failures per source', pair_failures: 'Failures per source and destination',
        initial_cooldown_seconds: 'Initial cooldown (seconds)', max_cooldown_seconds: 'Maximum cooldown (seconds)'}],
      session: ['Admin sessions', 'This lifetime applies at the next sign-in.', {admin_session_hours: 'Session lifetime (hours)'}]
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
      admin_session_hours: 'The clock starts at sign-in. When the session expires, the administrator must sign in again.'
    };
    Object.assign(chinese, {
      'This limit takes effect immediately. Existing signaling connections stay open, and new connections are admitted while the total is below the limit.': '限制本机可同时维持的信令连接数，修改后立即生效。已有连接保持在线，连接数低于上限时才接纳新连接。',
      'Limits how many new connections can be in the handshake stage at once. When all slots are busy, new connections wait.': '限制整台服务器同时处理的握手数。名额占满时，新连接需要等待。',
      'Limits how many handshake slots one frequently failing IP can occupy at the same time.': '限制一个频繁握手失败的 IP 能同时占用多少握手名额，为其他来源留出空间。',
      'Caps the total handshakes accepted from one frequently failing IP within a minute, including ones that have already finished.': '限制一分钟内从同一频繁失败的 IP 接纳的握手总数，已经完成的握手也计入。',
      'Waiting and running authentication requests share these slots. When the queue is full, the server rejects new requests.': '排队中和执行中的认证请求共用这些名额。队列满时，服务器会拒绝新请求。',
      'Caps the slots one source can occupy. Verified controllers are counted by device ID and other clients by source IP.': '限制同一来源可同时占用的认证名额。已验证的控制端按设备 ID 计数，其余客户端按来源 IP 计数。',
      'Controls how quickly one source can start authentication jobs. Further requests stay queued until that source can start another job.': '控制同一来源启动认证的速度。达到上限后，该来源已排队的请求需要等待下一次启动机会。',
      'The clock starts when a request is accepted and includes time spent in the queue. A longer timeout gives requests more time to finish during busy periods.': '从接纳请求时开始计时，排队时间也计入超时。调高此值可让高峰期的请求有更多时间完成认证。',
      'Sets how long a client can use newly issued credentials to authenticate with a TURN relay.': '客户端使用临时凭据连接 TURN 中继。此值决定新签发的凭据可以使用多久。',
      'The clock starts at sign-in. When the session expires, the administrator must sign in again.': '从管理员登录成功时开始计时，到期后需要重新登录。',
      'Update monitoring data while the page is visible. When this is off, use the Refresh button.': '页面可见时自动更新监控数据。关闭后，可点击「刷新」获取最新数据。',
      'Choose how often to fetch new data when auto-refresh is on. Shorter intervals send more requests.': '开启自动刷新后，每隔这段时间获取一次新数据。间隔越短，请求越频繁。',
      'Clients use these servers to find a direct connection or relay traffic when a direct connection is unavailable.': '客户端使用这些服务器寻找直连路径。无法直连时，可通过中继转发数据。',
      'Address field guide': '地址填写提示',
      'STUN helps clients discover their public address. TURN relays traffic when clients cannot connect directly.': 'STUN 帮助客户端发现对外地址，TURN 在无法直连时转发数据。',
      'Enter a hostname or IP that clients can reach, such as turn.example.com. Enter the port in the next field.': '填写客户端可以访问的域名或 IP，例如 turn.example.com。端口填在下一栏。',
      'Enter the port the service listens on. The default for STUN and TURN is 3478.': '填写服务实际监听的端口。STUN 和 TURN 的默认端口都是 3478。',
      'Select the transports your TURN service supports. Selecting both publishes separate UDP and TCP addresses.': '勾选 TURN 服务支持的传输方式。同时勾选会分别下发 UDP 和 TCP 地址。',
      'Handshake limits': '握手接入限额', 'Authentication queue': '认证队列',
      'New limits apply to incoming work. Accepted requests keep their deadlines.': '新限额用于后续接入，已接纳的请求保留原截止时间。',
      'Outstanding requests per source': '单来源未完成请求上限', 'Starts per minute per source': '单来源每分钟启动认证上限',
      'Request timeout (seconds)': '请求超时（秒）', 'Announcement delivery': '公告推送',
      'The delay applies between successive sends to online devices.': '控制向在线设备连续发送两次公告通知或分片的最短间隔。',
      'Send interval (milliseconds)': '推送间隔（毫秒）', 'Automatic cleanup': '自动清理',
      'Expired offline identities lose their device ID, credentials and historical associations.': '离线设备到期清理时会删除设备 ID、凭据和历史关联。',
      'Offline identity retention (days)': '离线设备身份保留天数', 'Log and admin audit retention (days)': '日志及管理数据审计保留天数',
      'Cleanup interval (seconds)': '清理间隔（秒）', 'ICE and TURN': 'ICE / TURN 配置',
      'Saved addresses apply the next time ICE configuration is issued.': '地址保存后，从下次签发 ICE 配置时生效。',
      'Issued credential lifetime (seconds)': '签发凭据有效期（秒）',
      'Automatic password limits': '自动密码风控', 'Changes apply to subsequent checks. Active cooldowns keep their expiry time.': '后续认证使用新策略，已开始的冷却保留原到期时间。',
      'Failures per source': '单来源失败阈值', 'Failures per source and destination': '来源与目标组合失败阈值',
      'Initial cooldown (seconds)': '初始冷却时长（秒）', 'Maximum cooldown (seconds)': '最长冷却时长（秒）',
      'Admin sessions': '后台登录会话', 'This lifetime applies at the next sign-in.': '下次登录时使用此有效期。',
      'Session lifetime (hours)': '会话有效期（小时）', 'Save changes': '保存修改', 'Settings saved.': '配置已保存。',
      'Current STUN / TURN addresses': '当前生效的 STUN / TURN 地址',
      'No addresses configured.': '当前未配置地址。', 'No startup addresses.': '启动时未配置地址。',
      'View startup addresses': '查看启动默认地址', 'Server group {n}': '服务器组 {n}',
      'Edit addresses': '编辑地址', 'Cancel address edits': '取消地址修改',
      'Address draft': '待保存的地址', 'TURN addresses in a group share a deployment secret.': '同一组内的 TURN 地址共用部署侧密钥。',
      'Add server group': '添加服务器组', 'Remove group': '移除组', 'Add address': '添加地址', 'Remove address': '移除地址',
      'Host or IP address': '主机名或 IP 地址', 'Protocol': '协议', 'Port': '端口', 'Transport': '传输方式',
      'Select UDP, TCP or both.': '请至少勾选一种传输方式，也可以同时勾选 UDP 和 TCP。',
      'Saving will clear the address list.': '保存后将清空地址列表。',
      'Server access keys': '服务端准入密钥',
      'Require clients to prove possession of an authorized Ed25519 access key before device registration, login or TURN credential issuance. Leave the list empty to allow open access.': '开启后，客户端须先通过已授权 Ed25519 准入密钥的挑战验签，才能进行设备注册、登录及获取 TURN 凭据；列表留空时保持开放接入。',
      'Current authorized public keys': '当前已授权的准入公钥',
      'Only Ed25519 public keys are stored on the server. Removing a key immediately disconnects active sessions authenticated with it.': '服务端仅保存 Ed25519 公钥。移除公钥会立即断开使用该密钥接入的在线信令连接。',
      'Open access (no access keys configured).': '未启用（当前允许开放接入）。',
      'No startup access keys.': '启动时未配置准入公钥。',
      'View startup public keys': '查看启动默认公钥',
      'Edit public keys': '编辑公钥列表',
      'Add public key': '添加准入公钥',
      'Cancel key edits': '取消公钥修改',
      'Authorized key draft': '待保存的公钥列表',
      'Saving an empty list disables server access key protection.': '保存空列表将关闭服务端准入密钥保护。',
      'Add existing public key': '手动添加公钥',
      'Generate keypair locally': '在浏览器生成密钥对',
      'Label (optional)': '备注名称（选填）',
      'Ed25519 public key (64 hex characters)': 'Ed25519 公钥（64 位十六进制）',
      'Remove key': '移除',
      'Key {n}': '密钥 {n}',
      'Copy client access key now — this private key is generated locally in your browser and is never saved on the server:': '请立即复制并妥善保存以下客户端准入密钥——该私钥仅在当前浏览器本地生成，服务端不会保存：',
      'Copy client key': '复制客户端密钥',
      'Copied': '已复制',
      'WebCrypto Ed25519 is unavailable in this browser. Run crossdesk_server --generate-access-key on the host instead.': '当前浏览器不支持 WebCrypto Ed25519，请在服务器终端运行 crossdesk_server --generate-access-key 生成。',
      'Administrator password (required to change access keys)': '管理员密码（修改准入密钥时必填）',
      'Enter the administrator password to confirm access key changes.': '请输入管理员密码以确认修改准入密钥配置。',
      'Check the Ed25519 public key format (64 hex characters) and optional label.': '请检查 Ed25519 公钥格式（64 位十六进制字符）及备注长度。',
      'Duplicate public keys are not allowed.': '不允许重复添加相同的准入公钥。',
      'Never paste a client private key (cdsk_...) here; enter only its 64-character hex public key.': '请勿填入 cdsk_ 开头的客户端私钥，此处仅可填写 64 位十六进制公钥。',
      'Incorrect administrator password, or too many failed attempts. Wait and try again.': '管理员密码错误或失败次数过多，请稍后再试。',
      'Effective value': '生效值', 'Startup default': '启动默认值',
      'Concurrent edit detected. Reload to review the current values.': '配置已被其他操作修改，请重新加载核对当前值。',
      'Cannot load or save settings. Retry or reload the page.': '无法读取或保存配置，请重试或重新加载页面。',
      'Check the permitted range of each value.': '请检查各配置值及允许范围。',
      'Maximum cooldown must be at least the initial cooldown.': '最长冷却时长须大于或等于初始冷却时长。',
      'Check the ICE URLs, grouping and deployment TURN secrets.': '请检查 ICE 地址、分组及部署侧 TURN 共享密钥。',
      'Shorten offline retention to {days} days? {count} device identities currently qualify for permanent cleanup, including credentials and historical associations.': '将离线保留期缩短至 {days} 天？当前有 {count} 个设备身份符合永久清理条件，包括凭据和历史关联。'
    });

    function runtimeText(node, text, values = {}) {
      node.dataset.i18n = text;
      node.dataset.i18nValues = JSON.stringify(values);
      node.textContent = t(text, values);
    }

    async function runtimeRequest(path, body, token) {
      const options = {credentials: 'same-origin', cache: 'no-store'};
      if (body) Object.assign(options, {method: 'POST', headers: {
        'Content-Type': 'application/json', 'X-CrossDesk-CSRF': token}, body: JSON.stringify(body)});
      const response = await fetch(path, options);
      if (response.status === 401) { showLogin(''); throw new Error('unauthorized'); }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    }

    async function loadRuntimeSettings() {
      if (!runtimePanels.length) return;
      const generation = ++runtimeGeneration;
      try {
        const groups = await runtimeRequest('/api/admin/settings');
        if (generation !== runtimeGeneration) return;
        for (const panel of runtimePanels) renderRuntimeGroup(panel, groups[panel.dataset.runtimeGroup]);
      } catch (_) {
        if (generation !== runtimeGeneration) return;
        for (const panel of runtimePanels) {
          panel.replaceChildren();
          runtimeText(appendText(panel, 'p', '', 'error'), 'Cannot load or save settings. Retry or reload the page.');
        }
      }
    }

    // The settings API returns canonical STUN/TURN URIs, including explicit ports.
    function splitIceUrl(url) {
      const [, scheme, host, port, transport] = /^(stun|turn):(\[[^\]]+\]|[^:]+):(\d+)(?:\?transport=(udp|tcp))?$/.exec(url);
      return {scheme, host, port, transport};
    }

    function showIceAddresses(parent, servers, emptyText) {
      if (!servers.length) {
        runtimeText(appendText(parent, 'p', '', 'ice-empty'), emptyText);
        return;
      }
      const groups = appendText(parent, 'dl', '', 'ice-current-groups');
      servers.forEach(({urls}, index) => {
        const group = appendText(groups, 'div', '', 'ice-current-group');
        runtimeText(appendText(group, 'dt', ''), 'Server group {n}', {n: index + 1});
        for (const url of urls) {
          const address = appendText(group, 'dd', '', 'ice-current-url');
          const {scheme, transport} = splitIceUrl(url);
          appendText(address, 'span', [scheme, transport].filter(Boolean).join(' · ').toUpperCase(), 'ice-protocol');
          appendText(address, 'code', url).dir = 'ltr';
        }
      });
    }

    function createIceEditor(fields, entry, source) {
      const section = appendText(fields, 'section', '', 'ice-addresses');
      const heading = appendText(section, 'div', '', 'ice-heading');
      runtimeText(appendText(heading, 'h3', ''), 'Current STUN / TURN addresses');
      const edit = appendText(heading, 'button', '');
      edit.type = 'button';
      edit.setAttribute('aria-controls', 'ice-draft');
      const addressHint = appendText(section, 'p', '', 'setting-hint');
      addressHint.id = 'ice-address-hint';
      runtimeText(addressHint, 'Clients use these servers to find a direct connection or relay traffic when a direct connection is unavailable.');
      edit.setAttribute('aria-describedby', addressHint.id);
      const sourceLine = appendText(section, 'p', '', 'ice-source');
      runtimeText(appendText(sourceLine, 'span', ''), 'Configuration source');
      sourceLine.append(' · ');
      runtimeText(appendText(sourceLine, 'span', ''), source);
      showIceAddresses(section, entry.value, 'No addresses configured.');
      if (entry.source === 'override') {
        const defaults = appendText(section, 'details', '', 'ice-defaults');
        runtimeText(appendText(defaults, 'summary', ''), 'View startup addresses');
        showIceAddresses(defaults, entry.default, 'No startup addresses.');
      }

      const draft = appendText(section, 'div', '', 'ice-draft');
      draft.id = 'ice-draft';
      runtimeText(appendText(draft, 'h3', ''), 'Address draft');
      const groupHint = appendText(draft, 'p', '', 'section-description');
      groupHint.id = 'ice-group-hint';
      runtimeText(groupHint, 'TURN addresses in a group share a deployment secret.');
      const guide = appendText(draft, 'details', '', 'ice-field-guide');
      runtimeText(appendText(guide, 'summary', ''), 'Address field guide');
      const definitions = appendText(guide, 'dl', '');
      for (const [id, label, hint] of [
        ['ice-scheme-hint', 'Protocol', 'STUN helps clients discover their public address. TURN relays traffic when clients cannot connect directly.'],
        ['ice-host-hint', 'Host or IP address', 'Enter a hostname or IP that clients can reach, such as turn.example.com. Enter the port in the next field.'],
        ['ice-port-hint', 'Port', 'Enter the port the service listens on. The default for STUN and TURN is 3478.'],
        ['ice-transport-hint', 'Transport', 'Select the transports your TURN service supports. Selecting both publishes separate UDP and TCP addresses.']
      ]) {
        runtimeText(appendText(definitions, 'dt', ''), label);
        const description = appendText(definitions, 'dd', '');
        description.id = id;
        runtimeText(description, hint);
      }
      const groups = appendText(draft, 'div', '', 'ice-draft-groups');
      const readRowUrls = new WeakMap();
      const empty = appendText(draft, 'p', '', 'ice-empty');
      runtimeText(empty, 'Saving will clear the address list.');
      const add = appendText(draft, 'button', '');
      add.type = 'button';
      add.setAttribute('aria-describedby', groupHint.id);
      runtimeText(add, 'Add server group');

      function numberGroups() {
        Array.from(groups.children).forEach((group, index) => {
          runtimeText(group.querySelector('h4'), 'Server group {n}', {n: index + 1});
        });
        empty.hidden = groups.childElementCount > 0;
      }

      function addGroup(urls = []) {
        const group = document.getElementById('ice-group-template').content.firstElementChild.cloneNode(true);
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
          const row = document.getElementById('ice-row-template').content.firstElementChild.cloneNode(true);
          rows.append(row);
          for (const control of row.querySelectorAll('[aria-describedby]')) {
            control.dataset.i18nTitle = document.getElementById(control.getAttribute('aria-describedby')).dataset.i18n;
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
            const missing = turn && !transports.some(input => input.checked);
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
            const selected = scheme.value === 'turn' ? transports.filter(input => input.checked).map(input => input.value) : [''];
            return selected.map(transport => ({
              url: transport ? base + '?transport=' + transport : base,
              position: endpoint ? (endpoint.positions.get(transport) ?? endpoint.firstPosition + 0.5) : Number.MAX_SAFE_INTEGER
            }));
          });
          row.querySelector('.ice-remove-url').addEventListener('click', () => {
            if (rows.childElementCount === 1) { removeGroup(); return; }
            const next = row.nextElementSibling || row.previousElementSibling;
            row.remove();
            next.querySelector('.ice-host').focus();
          });
          return host;
        }
        group.querySelector('.ice-add-url').addEventListener('click', () => addRow().focus());
        group.querySelector('.ice-remove-group').addEventListener('click', removeGroup);
        // A row can represent two nonadjacent URLs. Keep each original position for issuance.
        const endpoints = new Map();
        urls.forEach((url, index) => {
          const {scheme, host, port, transport} = splitIceUrl(url);
          const key = scheme + ':' + host + ':' + port;
          if (!endpoints.has(key)) endpoints.set(key, {scheme, host, port, firstPosition: index, positions: new Map()});
          endpoints.get(key).positions.set(transport || '', index);
        });
        if (endpoints.size) endpoints.forEach(endpoint => addRow(endpoint));
        else addRow();
        numberGroups();
        return group;
      }
      add.addEventListener('click', () => addGroup().querySelector('.ice-host').focus());

      function setEditing(editing) {
        groups.replaceChildren();
        draft.hidden = !editing;
        edit.setAttribute('aria-expanded', String(editing));
        runtimeText(edit, editing ? 'Cancel address edits' : (entry.value.length ? 'Edit addresses' : 'Add address'));
        if (editing) {
          if (entry.value.length) entry.value.forEach(({urls}) => addGroup(urls));
          else addGroup();
          groups.querySelector('.ice-host').focus();
        }
      }
      edit.addEventListener('click', () => setEditing(draft.hidden));
      setEditing(false);
      return () => {
        if (draft.hidden) return entry.value;
        return Array.from(groups.children, group => ({
          urls: Array.from(group.querySelectorAll('.ice-row')).flatMap(row => readRowUrls.get(row)())
            .sort((a, b) => a.position - b.position).map(item => item.url)
        }));
      };
    }

    function showAccessKeys(parent, entries, emptyText) {
      if (!entries.length) {
        runtimeText(appendText(parent, 'p', '', 'ice-empty'), emptyText);
        return;
      }
      const list = appendText(parent, 'dl', '', 'ice-current-groups');
      entries.forEach((item, index) => {
        const row = appendText(list, 'div', '', 'ice-current-group');
        const dt = appendText(row, 'dt', '');
        if (item.label) dt.textContent = item.label;
        else runtimeText(dt, 'Key {n}', {n: index + 1});
        const dd = appendText(row, 'dd', '', 'ice-current-url');
        appendText(dd, 'span', 'ED25519', 'ice-protocol');
        appendText(dd, 'code', item.public_key).dir = 'ltr';
      });
    }

    function extractEd25519SeedFromPkcs8(bytes) {
      const marker = [0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20];
      for (let i = 0; i + marker.length + 32 <= bytes.length; ++i) {
        if (marker.every((b, idx) => bytes[i + idx] === b)) {
          return bytes.slice(i + marker.length, i + marker.length + 32);
        }
      }
      return null;
    }

    function createAccessKeyEditor(fields, entry, source) {
      const section = appendText(fields, 'section', '', 'ice-addresses');
      const heading = appendText(section, 'div', '', 'ice-heading');
      runtimeText(appendText(heading, 'h3', ''), 'Current authorized public keys');
      const edit = appendText(heading, 'button', '');
      edit.type = 'button';
      edit.setAttribute('aria-controls', 'access-key-draft');
      const hint = appendText(section, 'p', '', 'setting-hint');
      hint.id = 'access-key-hint';
      runtimeText(hint, 'Only Ed25519 public keys are stored on the server. Removing a key immediately disconnects active sessions authenticated with it.');
      edit.setAttribute('aria-describedby', hint.id);
      const sourceLine = appendText(section, 'p', '', 'ice-source');
      runtimeText(appendText(sourceLine, 'span', ''), 'Configuration source');
      sourceLine.append(' · ');
      runtimeText(appendText(sourceLine, 'span', ''), source);
      showAccessKeys(section, entry.value, 'Open access (no access keys configured).');
      if (entry.source === 'override') {
        const defaults = appendText(section, 'details', '', 'ice-defaults');
        runtimeText(appendText(defaults, 'summary', ''), 'View startup public keys');
        showAccessKeys(defaults, entry.default, 'No startup access keys.');
      }

      const draft = appendText(section, 'div', '', 'ice-draft');
      draft.id = 'access-key-draft';
      runtimeText(appendText(draft, 'h3', ''), 'Authorized key draft');
      const rows = appendText(draft, 'div', '', 'access-key-rows');
      const empty = appendText(draft, 'p', '', 'ice-empty');
      runtimeText(empty, 'Saving an empty list disables server access key protection.');
      const draftActions = appendText(draft, 'div', '', 'access-draft-actions');
      const addBtn = appendText(draftActions, 'button', '');
      addBtn.type = 'button';
      runtimeText(addBtn, 'Add existing public key');
      const genBtn = appendText(draftActions, 'button', '');
      genBtn.type = 'button';
      runtimeText(genBtn, 'Generate keypair locally');
      const generatedBox = appendText(draft, 'div', '', 'access-generated-box');
      generatedBox.hidden = true;

      const pwWrap = appendText(section, 'label', '', 'access-confirm-password');
      runtimeText(appendText(pwWrap, 'span', ''), 'Administrator password (required to change access keys)');
      const pwInput = document.createElement('input');
      Object.assign(pwInput, {type: 'password', autocomplete: 'current-password'});
      pwWrap.append(pwInput);
      pwWrap.hidden = entry.source !== 'override';

      function syncEmpty() {
        empty.hidden = rows.childElementCount > 0;
      }

      function addRow(initial = {label: '', public_key: ''}) {
        const row = appendText(rows, 'div', '', 'access-key-row');
        const labelWrap = appendText(row, 'label', '');
        runtimeText(appendText(labelWrap, 'span', ''), 'Label (optional)');
        const labelInput = document.createElement('input');
        Object.assign(labelInput, {type: 'text', maxLength: 64, value: initial.label || '', autocomplete: 'off'});
        labelWrap.append(labelInput);

        const keyWrap = appendText(row, 'label', '');
        runtimeText(appendText(keyWrap, 'span', ''), 'Ed25519 public key (64 hex characters)');
        const keyInput = document.createElement('input');
        Object.assign(keyInput, {
          type: 'text', required: true, maxLength: 64, value: initial.public_key || '',
          pattern: '[0-9a-fA-F]{64}', autocomplete: 'off', spellcheck: false, dir: 'ltr',
          className: 'access-pubkey-input'
        });
        keyWrap.append(keyInput);

        const removeBtn = appendText(row, 'button', '');
        removeBtn.type = 'button';
        runtimeText(removeBtn, 'Remove key');
        removeBtn.addEventListener('click', () => {
          const next = row.nextElementSibling || row.previousElementSibling;
          row.remove();
          syncEmpty();
          (next?.querySelector('.access-pubkey-input') || addBtn).focus();
        });
        syncEmpty();
        return {row, labelInput, keyInput};
      }

      addBtn.addEventListener('click', () => addRow().keyInput.focus());
      genBtn.addEventListener('click', async () => {
        generatedBox.replaceChildren();
        generatedBox.hidden = false;
        try {
          if (!window.crypto?.subtle) throw new Error('unavailable');
          const kp = await window.crypto.subtle.generateKey({name: 'Ed25519'}, true, ['sign', 'verify']);
          const pubBytes = new Uint8Array(await window.crypto.subtle.exportKey('raw', kp.publicKey));
          const pkcs8 = new Uint8Array(await window.crypto.subtle.exportKey('pkcs8', kp.privateKey));
          const seed = extractEd25519SeedFromPkcs8(pkcs8);
          if (pubBytes.length !== 32 || !seed || seed.length !== 32) throw new Error('unavailable');
          const pubHex = Array.from(pubBytes, b => b.toString(16).padStart(2, '0')).join('');
          const b64url = btoa(String.fromCharCode(...seed)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
          seed.fill(0);
          pkcs8.fill(0);
          const clientKey = 'cdsk_' + b64url;
          const added = addRow({label: '', public_key: pubHex});
          runtimeText(appendText(generatedBox, 'p', ''), 'Copy client access key now — this private key is generated locally in your browser and is never saved on the server:');
          const secretRow = appendText(generatedBox, 'div', '', 'access-generated-secret');
          const code = appendText(secretRow, 'code', clientKey);
          code.dir = 'ltr';
          const copyBtn = appendText(secretRow, 'button', '');
          copyBtn.type = 'button';
          runtimeText(copyBtn, 'Copy client key');
          copyBtn.addEventListener('click', async () => {
            if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(clientKey);
              runtimeText(copyBtn, 'Copied');
            }
          });
          added.labelInput.focus();
        } catch (_) {
          runtimeText(appendText(generatedBox, 'p', '', 'error'), 'WebCrypto Ed25519 is unavailable in this browser. Run crossdesk_server --generate-access-key on the host instead.');
        }
      });

      function setEditing(editing) {
        rows.replaceChildren();
        generatedBox.replaceChildren();
        generatedBox.hidden = true;
        draft.hidden = !editing;
        pwWrap.hidden = !editing && entry.source !== 'override';
        edit.setAttribute('aria-expanded', String(editing));
        runtimeText(edit, editing ? 'Cancel key edits' : (entry.value.length ? 'Edit public keys' : 'Add public key'));
        if (editing) {
          entry.value.forEach(item => addRow(item));
          syncEmpty();
          (rows.querySelector('.access-pubkey-input') || addBtn).focus();
        }
      }
      edit.addEventListener('click', () => setEditing(draft.hidden));
      setEditing(false);

      return {
        read() {
          if (draft.hidden) return entry.value;
          return Array.from(rows.children, row => {
            const inputs = row.querySelectorAll('input');
            return {label: inputs[0].value.trim(), public_key: inputs[1].value.trim().toLowerCase()};
          });
        },
        password: () => pwInput.value,
        focusPassword: () => { pwWrap.hidden = false; pwInput.focus(); }
      };
    }

    function renderRuntimeGroup(panel, group, message = '') {
      panel.replaceChildren();
      const key = panel.dataset.runtimeGroup;
      const [title, hint, labels] = runtimeForms[key];
      runtimeText(appendText(panel, 'h2', ''), title);
      runtimeText(appendText(panel, 'p', '', 'section-description'), hint);
      const form = document.createElement('form');
      const fields = document.createElement('fieldset');
      panel.append(form);
      form.append(fields);
      const sources = {override: 'Admin override', environment: 'Environment variable', builtin: 'Built-in default'};
      const ice = group.fields.ice_servers;
      const readIceServers = ice && createIceEditor(fields, ice, sources[ice.source]);
      const accessKeys = group.fields.access_public_keys;
      const accessEditor = accessKeys && createAccessKeyEditor(fields, accessKeys, sources[accessKeys.source]);
      for (const [name, label] of Object.entries(labels)) {
        const entry = group.fields[name];
        const row = appendText(fields, 'label', '', 'runtime-field');
        const caption = appendText(row, 'span', '');
        caption.id = 'label-' + name;
        runtimeText(caption, label);
        const input = document.createElement('input');
        Object.assign(input, {type: 'number', step: 1, min: entry.min, max: entry.max, required: true, value: entry.value});
        input.name = name;
        row.append(input);
        const details = appendText(row, 'small', '');
        details.id = 'info-' + name;
        input.setAttribute('aria-labelledby', caption.id);
        input.setAttribute('aria-describedby', details.id);
        runtimeText(appendText(details, 'span', ''), 'Effective value');
        details.append(' · ', input.value, ' · ');
        runtimeText(appendText(details, 'span', ''), sources[entry.source]);
        if (entry.source === 'override') {
          details.append(' · ');
          runtimeText(appendText(details, 'span', ''), 'Startup default');
          details.append(' ', String(entry.default));
        }
        if (settingsFieldHints[name]) {
          const hint = appendText(row, 'small', '', 'setting-hint');
          hint.id = 'hint-' + name;
          runtimeText(hint, settingsFieldHints[name]);
          input.setAttribute('aria-describedby', hint.id + ' ' + details.id);
        }
      }
      const actions = appendText(fields, 'div', '', currentPage === 'settings' ? 'settings-actions' : 'announcement-actions');
      const save = appendText(actions, 'button', '', 'primary');
      save.type = 'submit';
      runtimeText(save, 'Save changes');
      const reset = appendText(actions, 'button', '');
      reset.type = 'button';
      reset.disabled = !Object.values(group.fields).some(field => field.source === 'override');
      runtimeText(reset, 'Use startup default');
      const status = appendText(panel, 'p', '');
      status.setAttribute('role', 'status');
      runtimeText(status, message);

      async function submit(restore) {
        const values = {};
        for (const [name, entry] of Object.entries(group.fields)) {
          const input = form.elements.namedItem(name);
          if (restore) {
            if (entry.source === 'override') values[name] = null;
          } else if (name === 'ice_servers') {
            const servers = readIceServers();
            if (JSON.stringify(servers) !== JSON.stringify(entry.value)) values[name] = servers;
          } else if (name === 'access_public_keys') {
            const keys = accessEditor.read();
            if (JSON.stringify(keys) !== JSON.stringify(entry.value)) values[name] = keys;
          } else if (input.valueAsNumber !== entry.value) values[name] = input.valueAsNumber;
        }
        if (!Object.keys(values).length) return;
        const generation = runtimeGeneration;
        const body = {group: key, expected: group.revision, values};
        if (key === 'access') {
          const pw = accessEditor.password();
          if (!pw) {
            accessEditor.focusPassword();
            runtimeText(status, 'Enter the administrator password to confirm access key changes.');
            return;
          }
          body.admin_password = pw;
        }
        fields.disabled = true;
        runtimeText(status, '');
        try {
          const {csrf_token} = await runtimeRequest('/api/admin/data-session');
          if (generation !== runtimeGeneration) return;
          if ('offline_days' in values) {
            const days = values.offline_days ?? group.fields.offline_days.default;
            if (days < group.fields.offline_days.value) {
              const preview = await runtimeRequest('/api/admin/settings/retention-preview', {offline_days: days}, csrf_token);
              if (generation !== runtimeGeneration || !window.confirm(t('Shorten offline retention to {days} days? {count} device identities currently qualify for permanent cleanup, including credentials and historical associations.', {days, count: preview.devices}))) return;
              body.confirmed_offline_days = days;
            }
          }
          const saved = await runtimeRequest('/api/admin/settings', body, csrf_token);
          if (generation === runtimeGeneration) renderRuntimeGroup(panel, saved, 'Settings saved.');
        } catch (error) {
          if (generation !== runtimeGeneration) return;
          const messages = {stale_settings: 'Concurrent edit detected. Reload to review the current values.',
            invalid_settings: 'Check the permitted range of each value.', invalid_cooldown: 'Maximum cooldown must be at least the initial cooldown.',
            invalid_ice: 'Check the ICE URLs, grouping and deployment TURN secrets.',
            invalid_access_keys: 'Check the Ed25519 public key format (64 hex characters) and optional label.',
            duplicate_access_key: 'Duplicate public keys are not allowed.',
            private_access_key_rejected: 'Never paste a client private key (cdsk_...) here; enter only its 64-character hex public key.',
            reauthentication_failed: 'Incorrect administrator password, or too many failed attempts. Wait and try again.'};
          runtimeText(status, messages[error.message] || 'Cannot load or save settings. Retry or reload the page.');
        } finally {
          fields.disabled = false;
        }
      }
      form.addEventListener('submit', event => { event.preventDefault(); submit(false); });
      reset.addEventListener('click', () => submit(true));
    }

    translatePage();
    updateRefreshTime();
    applyDeviceCounts();
    applyDeviceKindCounts();
    const checkSession = currentPage === 'resources' || currentPage === 'settings' ? refreshResources : refreshStats;
    checkSession().then((ok) => {
      if (ok) showDashboard();
      else showLogin('');
    }).catch(() => showLogin(''));
