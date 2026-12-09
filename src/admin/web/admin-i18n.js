/**
 * Incremental internationalization engine for CrossDesk Admin Console.
 * Core shell strings live here; each page module registers its own dictionary
 * via registerTranslations() when loaded.
 */
export function createI18n({ storage = globalThis.localStorage, navigatorLanguage = globalThis.navigator?.language || '' } = {}) {
  const STORAGE_KEY = 'crossdesk-admin-language';
  const dictionaries = {
    zh: {
      // Shell, header, navigation, auth, footer
      'Server admin': '服务端后台',
      'Admin console': '管理控制台',
      'Server admin console': '服务端管理控制台',
      'Skip to content': '跳转到主要内容',
      'Administration': '服务端管理',
      'Main navigation': '主要导航',
      'Monitoring': '监控',
      'Management': '管理',
      'System': '系统',
      'Overview': '运行概览',
      'Server resources': '服务器资源',
      'Data management': '数据管理',
      'Risk controls': '风控管理',
      'Announcements': '公告管理',
      'Settings': '设置',
      'About': '关于',
      'Language': '语言',
      'Logout': '退出登录',
      'Loading console…': '正在加载管理控制台…',
      'Admin Login': '管理员登录',
      'Sign in with your server administrator account.': '使用服务端管理员账户登录。',
      'Username': '用户名',
      'Password': '密码',
      'Login': '登录',
      'Signing in…': '正在登录…',
      'Invalid username or password': '用户名或密码错误',
      'Too many login attempts. Try again in {seconds} seconds.': '登录尝试过多，请在 {seconds} 秒后重试。',
      'Failed to log out': '退出登录失败，请重试',
      'Durations update every second while this page is visible.': '页面可见时，时长每秒更新。',
      'You have unsaved changes on this page. Leave without saving?': '当前页面有尚未保存的修改，确定放弃修改并切换页面吗？',
      'Failed to load page. Refresh and retry.': '页面模块加载失败，请刷新重试。',

      // Shared controls, states, pagination, time, errors
      'Connection error': '连接失败，请重试',
      'Refresh': '刷新',
      'Last refresh:': '最近刷新：',
      'never': '尚未刷新',
      'Manual refresh': '手动刷新',
      'Auto-refresh every {seconds}s': '每 {seconds} 秒自动刷新',
      'Refresh failed': '刷新失败',
      'Previous': '上一页',
      'Next': '下一页',
      'No records': '暂无记录',
      'Unknown': '未知',
      'Online': '在线',
      'Offline': '离线',
      'All': '全部',
      'Status': '状态',
      'State': '状态',
      'Type': '类型',
      'Action': '操作',
      'Client': '客户端',
      'Device ID': '设备 ID',
      'Last seen': '最近活动',
      'Controller': '控制端',
      'Controller ID': '控制端 ID',
      'Admin password': '管理员密码',
      'Direct': '直连',
      'Relay': '中继',
      'Unreported': '未上报',
      'Admin override': '后台覆盖（已保存）',
      'Environment variable': '环境变量',
      'Built-in default': '内置默认值',
      'Startup default': '启动默认值',
      'Use startup default': '恢复启动默认值',
      'Configuration source': '配置来源',
      'Admin password verification failed. After five failures, wait one minute before retrying.': '管理员密码验证失败。连续失败五次后需等待一分钟再试。',
      'The security token is invalid. Sign in again.': '安全令牌失效，请重新登录。',
      '{start}-{end} of {total}': '第 {start}-{end} 条，共 {total} 条',
      '{days}d {hours}h': '{days}天 {hours}小时',
      '{hours}h {minutes}m': '{hours}小时 {minutes}分',
      '{minutes}m {seconds}s': '{minutes}分 {seconds}秒',
      '{seconds}s': '{seconds}秒',
    },
  };

  let language = String(navigatorLanguage).toLowerCase().startsWith('zh') ? 'zh' : 'en';
  try {
    const saved = storage?.getItem?.(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') language = saved;
  } catch (_) {}

  const listeners = new Set();

  function locale() {
    return language === 'zh' ? 'zh-CN' : 'en-US';
  }

  function registerTranslations(bundle) {
    if (!bundle || typeof bundle !== 'object') return;
    for (const [lang, entries] of Object.entries(bundle)) {
      if (!entries || typeof entries !== 'object') continue;
      if (!dictionaries[lang]) dictionaries[lang] = {};
      Object.assign(dictionaries[lang], entries);
    }
  }

  function t(key, values = {}) {
    if (!key) return '';
    const dict = dictionaries[language];
    const text = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (values && values[name] !== undefined ? String(values[name]) : match));
  }

  function translateElements(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    for (const attribute of ['text', 'placeholder', 'title', 'aria-label']) {
      const dataAttribute = attribute === 'text' ? 'data-i18n' : `data-i18n-${attribute}`;
      root.querySelectorAll(`[${dataAttribute}]`).forEach((element) => {
        const key = element.getAttribute(dataAttribute);
        if (key === null) return;
        let values = {};
        if (attribute === 'text' && element.dataset?.i18nValues) {
          try {
            values = JSON.parse(element.dataset.i18nValues);
          } catch (_) {}
        }
        const value = t(key, values);
        if (attribute === 'text') element.textContent = value;
        else element.setAttribute(attribute, value);
      });
    }
  }

  function setText(node, key, values = {}) {
    if (!node) return;
    node.dataset.i18n = key;
    node.dataset.i18nValues = JSON.stringify(values);
    node.textContent = t(key, values);
  }

  function setMessage(target, key, values = {}, { onRefreshError } = {}) {
    const element = typeof target === 'string' ? globalThis.document?.getElementById(target) : target;
    if (!element) return;
    setText(element, key, values);
    const id = element.id;
    if (
      onRefreshError &&
      (id === 'refresh-error' || id === 'resource-error') &&
      ['', 'Connection error', 'Failed to refresh lists'].includes(key)
    ) {
      onRefreshError(id, Boolean(key));
    }
  }

  function setLanguage(value) {
    language = value === 'zh' ? 'zh' : 'en';
    try {
      storage?.setItem?.(STORAGE_KEY, language);
    } catch (_) {}
    for (const listener of listeners) {
      listener(language);
    }
  }

  function onChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    getLanguage: () => language,
    setLanguage,
    locale,
    registerTranslations,
    t,
    translateElements,
    setText,
    setMessage,
    onChange,
    getDictionaries: () => dictionaries,
  };
}
