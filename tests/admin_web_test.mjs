import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(REPO_ROOT, 'src', 'admin', 'web');

const { createApiClient, createRefreshPrefs, createRouter, createScope, resolveRouteId } = await import(
  pathToFileURL(path.join(WEB_DIR, 'admin-core.js')).href
);
const { createI18n } = await import(pathToFileURL(path.join(WEB_DIR, 'admin-i18n.js')).href);
const { createRuntimeManager } = await import(pathToFileURL(path.join(WEB_DIR, 'admin-runtime.js')).href);

test('admin web directory satisfies v1.1.48 crossdesk-update.py flat package contract', () => {
  const entries = fs.readdirSync(WEB_DIR, { withFileTypes: true });
  const updaterRegex = /^[a-zA-Z0-9_-]+\.(html|css|js|png|svg|ico|woff2)$/;
  const names = new Set();

  for (const entry of entries) {
    assert.equal(entry.isDirectory(), false, `Nested directory "${entry.name}" would be skipped by v1.1.48 crossdesk-update.py`);
    assert.match(entry.name, updaterRegex, `Asset "${entry.name}" violates crossdesk-update.py filename allowlist`);
    names.add(entry.name.toLowerCase());
  }

  for (const required of ['index.html', 'admin.css', 'admin.js']) {
    assert.equal(names.has(required), true, `Missing required asset "${required}"`);
  }
  assert.equal(names.has('admin-theme.css'), false, 'Legacy admin-theme.css should be consolidated into admin.css');
});

test('all JS modules pass syntax check and avoid bare static imports (cache-busting & CSP safety)', () => {
  const jsFiles = fs.readdirSync(WEB_DIR).filter((name) => name.endsWith('.js'));
  assert.ok(jsFiles.length >= 11, `Expected modular JS files, found ${jsFiles.length}`);

  for (const file of jsFiles) {
    const fullPath = path.join(WEB_DIR, file);
    execFileSync(process.execPath, ['--check', fullPath]);
    const source = fs.readFileSync(fullPath, 'utf8');
    assert.doesNotMatch(
      source,
      /^\s*import\s+[^('"]+\s+from\s+['"]\.\//m,
      `${file} must not use bare static relative imports without ?v= cache-busting`
    );
  }
});

test('index.html routes, lazy page templates, CSS layers, and page modules stay in sync', async () => {
  const html = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /admin-theme\.css/, 'index.html should only load consolidated admin.css');
  assert.match(html, /<script type="module" src="\/admin\/assets\/admin\.js\?v=\{\{SERVER_VERSION\}\}"><\/script>/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i, 'index.html must not contain inline scripts (CSP script-src self)');

  const navIds = [...html.matchAll(/data-page-link="([a-z]+)"/g)].map((m) => m[1]);
  const tplIds = [...html.matchAll(/data-page-template="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...navIds].sort(), [...tplIds].sort(), 'Every nav link must have a matching lazy <template>');
  assert.equal(navIds.length, 7);

  for (const id of navIds) {
    const modPath = path.join(WEB_DIR, `page-${id}.js`);
    assert.equal(fs.existsSync(modPath), true, `Missing page module page-${id}.js`);
    const mod = await import(pathToFileURL(modPath).href);
    assert.equal(typeof mod.createPage, 'function', `page-${id}.js must export createPage(ctx)`);
  }

  const css = fs.readFileSync(path.join(WEB_DIR, 'admin.css'), 'utf8');
  assert.match(css, /@layer tokens, components, pages, utilities;/);
  assert.match(css, /select::picker-icon\s*\{\s*display:\s*none;\s*\}/);
  assert.match(css, /\.hidden\s*\{\s*display:\s*none\s*!important;\s*\}/);
  const opens = (css.match(/\{/g) || []).length;
  const closes = (css.match(/\}/g) || []).length;
  assert.equal(opens, closes, `Unbalanced CSS braces in admin.css (${opens} open vs ${closes} close)`);
});

test('all data-i18n keys in index.html have Chinese translations registered across shell and page modules', async () => {
  const html = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
  const i18n = createI18n({ storage: null, navigatorLanguage: 'zh-CN' });
  const noopCtx = {
    api: { request: async () => ({}), rawRequest: async () => ({}), clearSession: () => {} },
    i18n,
    dom: {
      appendText: () => ({}),
      labelCell: () => ({}),
      appendEmptyRow: () => {},
      appendDetailItem: () => ({}),
      appendDetailGroup: () => ({}),
      syncSelectValue: () => {},
      patchListNode: () => {},
      reconcileListRows: () => {},
    },
    format: {
      formatTime: () => '',
      formatDuration: () => '',
      platformLabel: () => '',
      displayControllerId: () => '',
      routeLabel: () => '',
    },
    refreshPrefs: createRefreshPrefs({ storage: null }),
    setMessage: () => {},
    updateServerVersion: () => {},
    getServerVersion: () => 'v1.1.48',
    setUpdatePending: () => {},
    isUpdatePending: () => false,
    isAuthenticated: () => true,
    navigate: async () => true,
    notifyOverviewDirty: () => {},
  };
  noopCtx.runtime = createRuntimeManager(noopCtx);

  const pageFiles = fs.readdirSync(WEB_DIR).filter((name) => /^page-[a-z]+\.js$/.test(name));
  for (const file of pageFiles) {
    const mod = await import(pathToFileURL(path.join(WEB_DIR, file)).href);
    const page = mod.createPage(noopCtx);
    if (page.translations) i18n.registerTranslations(page.translations);
  }

  const zhDict = i18n.getDictionaries().zh;
  const decodeEntities = (str) =>
    str.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const keys = new Set();
  for (const match of html.matchAll(/data-i18n(?:-(?:placeholder|title|aria-label))?="([^"]+)"/g)) {
    keys.add(decodeEntities(match[1]));
  }

  const missing = [...keys].filter((key) => !Object.prototype.hasOwnProperty.call(zhDict, key));
  assert.deepEqual(missing, [], `Missing Chinese translations for index.html keys: ${missing.join(', ')}`);
});

test('PageScope disposes AbortSignal, intervals, timeouts, and event listeners cleanly', () => {
  const scope = createScope();
  let intervalTicks = 0;
  let timeoutFired = false;
  let eventCount = 0;
  const target = new EventTarget();

  scope.setInterval(() => {
    intervalTicks += 1;
  }, 5);
  scope.setTimeout(() => {
    timeoutFired = true;
  }, 20);
  scope.on(target, 'ping', () => {
    eventCount += 1;
  });

  target.dispatchEvent(new Event('ping'));
  assert.equal(eventCount, 1);
  assert.equal(scope.signal.aborted, false);

  scope.dispose();
  assert.equal(scope.isActive(), false);
  assert.equal(scope.signal.aborted, true);

  target.dispatchEvent(new Event('ping'));
  assert.equal(eventCount, 1, 'Listener must be removed after dispose');
  assert.equal(timeoutFired, false);
  assert.equal(intervalTicks, 0);
});

test('SPA router disposes previous scope, respects unsaved-changes guard, and detects stale transitions', async () => {
  const routes = [
    { id: 'overview', path: '/admin/overview' },
    { id: 'settings', path: '/admin/settings' },
    { id: 'risk', path: '/admin/risk' },
  ];
  const pushed = [];
  const locationApi = { pathname: '/admin/overview', hash: '' };
  const historyApi = {
    pushState(_state, _title, url) {
      pushed.push(url);
      const [p, h = ''] = url.split('#');
      locationApi.pathname = p;
      locationApi.hash = h ? `#${h}` : '';
    },
    replaceState(_state, _title, url) {
      const [p, h = ''] = url.split('#');
      locationApi.pathname = p;
      locationApi.hash = h ? `#${h}` : '';
    },
  };

  let blockLeave = false;
  const scopes = [];
  const activations = [];

  const router = createRouter({
    routes,
    historyApi,
    locationApi,
    onBeforeLeave: () => !blockLeave,
    async onActivate({ route, scope, isStale }) {
      scopes.push({ id: route.id, scope });
      activations.push({ id: route.id, staleAtStart: isStale() });
    },
  });

  assert.equal(resolveRouteId('/admin/', routes), 'overview');
  assert.equal(resolveRouteId('/admin/settings/', routes), 'settings');

  await router.navigate('overview', { replace: true, force: true });
  assert.equal(router.getCurrentId(), 'overview');
  assert.equal(scopes[0].scope.isActive(), true);

  await router.navigate('settings');
  assert.equal(router.getCurrentId(), 'settings');
  assert.equal(scopes[0].scope.isActive(), false, 'Previous page scope must be disposed on navigate');
  assert.equal(scopes[1].scope.isActive(), true);
  assert.deepEqual(pushed, ['/admin/settings']);

  // Block navigation when unsaved changes exist
  blockLeave = true;
  const allowed = await router.navigate('risk');
  assert.equal(allowed, false);
  assert.equal(router.getCurrentId(), 'settings');
  assert.equal(scopes[1].scope.isActive(), true);

  blockLeave = false;
  await router.navigate('risk');
  assert.equal(router.getCurrentId(), 'risk');
  assert.equal(scopes[1].scope.isActive(), false);
  assert.equal(activations.length, 3);
});

test('apiClient caches CSRF token across writes, retries once on invalid_csrf, and clears on 401', async () => {
  const calls = [];
  let csrfIssued = 0;
  let postAttempts = 0;
  let unauthorizedCount = 0;

  const mockFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', csrf: init.headers?.['X-CrossDesk-CSRF'] });
    if (url === '/api/admin/data-session') {
      csrfIssued += 1;
      return new Response(JSON.stringify({ csrf_token: `tok-${csrfIssued}` }), { status: 200 });
    }
    if (url === '/api/admin/settings') {
      postAttempts += 1;
      if (postAttempts === 2) {
        return new Response(JSON.stringify({ error: 'invalid_csrf' }), { status: 403 });
      }
      return new Response(JSON.stringify({ ok: true, used: init.headers['X-CrossDesk-CSRF'] }), { status: 200 });
    }
    if (url === '/api/admin/login') {
      return new Response(JSON.stringify({ error: 'rate_limited' }), {
        status: 429,
        headers: { 'Retry-After': '120' },
      });
    }
    if (url === '/api/admin/overview') {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    }
    return new Response('{}', { status: 200 });
  };

  const api = createApiClient({
    fetchImpl: mockFetch,
    onUnauthorized: () => {
      unauthorizedCount += 1;
    },
  });

  // First POST fetches CSRF once; second POST simulates expired CSRF and transparently retries
  const res1 = await api.request('/api/admin/settings', { method: 'POST', csrf: true, body: { a: 1 } });
  assert.equal(res1.used, 'tok-1');
  assert.equal(csrfIssued, 1);

  const res2 = await api.request('/api/admin/settings', { method: 'POST', csrf: true, body: { a: 2 } });
  assert.equal(res2.used, 'tok-2');
  assert.equal(csrfIssued, 2);

  // Third POST reuses cached tok-2 without hitting data-session again
  const res3 = await api.request('/api/admin/settings', { method: 'POST', csrf: true, body: { a: 3 } });
  assert.equal(res3.used, 'tok-2');
  assert.equal(csrfIssued, 2);

  // 429 propagates Retry-After
  await assert.rejects(
    () => api.rawRequest('/api/admin/login', { method: 'POST', body: {}, allowUnauthorized: true }),
    (err) => err.status === 429 && err.retryAfter === 120
  );

  // 401 triggers onUnauthorized and clears CSRF cache
  await assert.rejects(
    () => api.request('/api/admin/overview'),
    (err) => err.isUnauthorized === true && err.status === 401
  );
  assert.equal(unauthorizedCount, 1);

  // Next CSRF write must re-fetch token because 401 cleared cache
  const res4 = await api.request('/api/admin/settings', { method: 'POST', csrf: true, body: { a: 4 } });
  assert.equal(res4.used, 'tok-3');
  assert.equal(csrfIssued, 3);
});
