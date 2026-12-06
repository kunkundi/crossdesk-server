/**
 * CrossDesk Admin Console — App Shell & Modular SPA Bootstrap.
 *
 * Zero-build architecture:
 * - Preserves strict CSP (script-src 'self') and flat asset layout compatible with crossdesk-update.py
 * - Appends ?v={{SERVER_VERSION}} from import.meta.url to every lazy ES Module import
 * - Eliminates full-page reloads on tab switch and redundant cold-start auth round-trips
 * - Enforces PageScope lifecycle (auto-abort requests & auto-clear timers on leave)
 */

const ROUTES = [
  { id: 'overview', path: '/admin/overview', label: 'Overview', module: 'page-overview.js' },
  { id: 'resources', path: '/admin/resources', label: 'Server resources', module: 'page-resources.js' },
  { id: 'data', path: '/admin/data', label: 'Data management', module: 'page-data.js' },
  { id: 'risk', path: '/admin/risk', label: 'Risk controls', module: 'page-risk.js' },
  { id: 'announcements', path: '/admin/announcements', label: 'Announcements', module: 'page-announcements.js' },
  { id: 'settings', path: '/admin/settings', label: 'Settings', module: 'page-settings.js' },
  { id: 'about', path: '/admin/about', label: 'About', module: 'page-about.js' },
];

const VERSION_QUERY = new URL(import.meta.url).search;

function loadModule(fileName) {
  return import(`./${fileName}${VERSION_QUERY}`);
}

async function bootstrap() {
  const initialPathname = window.location.pathname.replace(/\/+$/, '') || '/admin';
  const initialRoute = ROUTES.find((route) => route.path === initialPathname) || ROUTES[0];

  // Download core infrastructure + initial page in parallel over HTTP/2.
  const [coreMod, i18nMod, runtimeMod, initialPageMod] = await Promise.all([
    loadModule('admin-core.js'),
    loadModule('admin-i18n.js'),
    loadModule('admin-runtime.js'),
    loadModule(initialRoute.module),
  ]);

  const { createApiClient, createRefreshPrefs, createRouter, createDomHelpers, createFormatters, createScope } = coreMod;
  const i18n = i18nMod.createI18n();
  const dom = createDomHelpers(i18n);
  const format = createFormatters(i18n);
  const refreshPrefs = createRefreshPrefs();

  const authLoading = document.getElementById('auth-loading');
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');
  const pageHost = document.getElementById('page-host');
  const logoutButton = document.getElementById('logout');
  const dashboardNav = document.getElementById('dashboard-nav');
  const languageSelect = document.getElementById('language');
  const routeProgress = document.getElementById('route-progress');
  const durationNote = document.getElementById('duration-note');

  let authenticated = false;
  let updatePending = false;
  let prefetched = false;
  let progressTimer = null;

  const moduleCache = new Map([[initialRoute.id, Promise.resolve(initialPageMod)]]);
  const mountedPages = new Map(); // id -> { instance, root }
  let activePageId = null;

  function setRouteBusy(busy) {
    if (progressTimer !== null) {
      clearTimeout(progressTimer);
      progressTimer = null;
    }
    if (!routeProgress) return;
    if (busy) {
      progressTimer = setTimeout(() => routeProgress.classList.add('is-active'), 120);
    } else {
      routeProgress.classList.remove('is-active');
    }
  }

  function revealActiveNavLink() {
    if (!dashboardNav || dashboardNav.scrollWidth <= dashboardNav.clientWidth) return;
    const active = dashboardNav.querySelector('[aria-current="page"]');
    if (!active) return;
    const nav = dashboardNav.getBoundingClientRect();
    const link = active.getBoundingClientRect();
    if (link.left < nav.left) dashboardNav.scrollLeft += link.left - nav.left;
    else if (link.right > nav.right) dashboardNav.scrollLeft += link.right - nav.right;
  }

  if (typeof ResizeObserver === 'function' && dashboardNav) {
    new ResizeObserver(revealActiveNavLink).observe(dashboardNav);
  }

  function updateDocumentTitle() {
    const route = router.getRoute(router.getCurrentId());
    const title = authenticated ? route.label : 'Admin Login';
    document.title = `${i18n.t(title)} · CrossDesk`;
    const headerPage = document.getElementById('header-page');
    if (headerPage) headerPage.textContent = i18n.t(title);
  }

  function updateServerVersion(version) {
    if (!version) return;
    const badge = document.getElementById('server-version');
    if (badge) badge.textContent = version;
    const aboutVersion = document.getElementById('about-server-version');
    if (aboutVersion) aboutVersion.textContent = version;
  }

  function syncRefreshStatusForError(errorElementId, failed) {
    const statusId = errorElementId === 'resource-error' ? 'resource-refresh-status' : 'refresh-status';
    const statusEl = document.getElementById(statusId);
    if (!statusEl) return;
    statusEl.classList.toggle('failed', failed);
    refreshPrefs.renderStatus(statusEl, i18n);
  }

  function setMessage(target, key, values = {}) {
    i18n.setMessage(target, key, values, { onRefreshError: syncRefreshStatusForError });
  }

  function updateDurationNoteVisibility() {
    if (!durationNote) return;
    const show = authenticated && activePageId === 'overview' && refreshPrefs.get().enabled;
    durationNote.classList.toggle('hidden', !show);
  }

  const api = createApiClient({
    onUnauthorized() {
      if (updatePending) {
        window.location.reload();
        return;
      }
      showLogin('');
    },
  });

  const ctx = {
    api,
    i18n,
    dom,
    format,
    refreshPrefs,
    setMessage,
    updateServerVersion,
    getServerVersion: () => document.getElementById('server-version')?.textContent || '',
    setUpdatePending: (pending) => {
      updatePending = Boolean(pending);
    },
    isUpdatePending: () => updatePending,
    isAuthenticated: () => authenticated,
    navigate: (pageId, opts) => router.navigate(pageId, opts),
    notifyOverviewDirty: () => {
      const overview = mountedPages.get('overview')?.instance;
      overview?.markStale?.();
    },
  };

  ctx.runtime = runtimeMod.createRuntimeManager(ctx);

  function getPageModule(route) {
    if (!moduleCache.has(route.id)) {
      moduleCache.set(
        route.id,
        loadModule(route.module).catch((err) => {
          moduleCache.delete(route.id);
          throw err;
        })
      );
    }
    return moduleCache.get(route.id);
  }

  async function ensurePageMounted(route) {
    if (mountedPages.has(route.id)) return mountedPages.get(route.id);
    const mod = await getPageModule(route);
    const instance = mod.createPage(ctx);
    if (instance.translations) i18n.registerTranslations(instance.translations);

    const template = document.getElementById(`page-template-${route.id}`);
    if (!template) throw new Error(`Missing template for page ${route.id}`);
    const fragment = template.content.cloneNode(true);
    const root = fragment.firstElementChild;
    root.classList.add('hidden');
    i18n.translateElements(root);
    pageHost.appendChild(root);

    instance.mount?.(root);
    const entry = { instance, root };
    mountedPages.set(route.id, entry);
    return entry;
  }

  function scheduleIdlePrefetch() {
    if (prefetched) return;
    prefetched = true;
    const run = () => {
      if (!authenticated) return;
      for (const route of ROUTES) {
        if (!moduleCache.has(route.id)) {
          void getPageModule(route).catch(() => {});
        }
      }
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 2500 });
    } else {
      setTimeout(run, 800);
    }
  }

  const router = createRouter({
    routes: ROUTES,
    defaultId: 'overview',
    onBeforeLeave(fromId) {
      const prev = mountedPages.get(fromId);
      if (prev?.instance?.hasUnsavedChanges?.()) {
        return window.confirm(i18n.t('You have unsaved changes on this page. Leave without saving?'));
      }
      return true;
    },
    async onActivate({ route, previousId, scope, hash, preloaded, isStale }) {
      if (previousId && previousId !== route.id) {
        const prev = mountedPages.get(previousId);
        prev?.instance?.leave?.();
        prev?.root?.classList.add('hidden');
      }

      setMessage('dashboard-error', '');
      setRouteBusy(true);
      try {
        const entry = await ensurePageMounted(route);
        if (isStale()) return;

        // Hide all mounted pages except the target.
        for (const [id, pageEntry] of mountedPages) {
          pageEntry.root.classList.toggle('hidden', id !== route.id);
        }

        activePageId = route.id;
        dashboardNav.querySelectorAll('[data-page-link]').forEach((link) => {
          if (link.dataset.pageLink === route.id) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
        revealActiveNavLink();
        updateDocumentTitle();
        updateDurationNoteVisibility();

        await entry.instance.enter?.(scope, { route, hash, preloaded });
      } catch (error) {
        if (!isStale() && !error?.isUnauthorized && !error?.isAbort) {
          setMessage('dashboard-error', 'Failed to load page. Refresh and retry.');
        }
      } finally {
        if (!isStale()) setRouteBusy(false);
      }
    },
  });

  function showDashboard(initialRouteId, preloaded = null) {
    authenticated = true;
    authLoading.classList.add('hidden');
    loginView.classList.add('hidden');
    loginView.replaceChildren();
    dashboardView.classList.remove('hidden');
    logoutButton.classList.remove('hidden');
    dashboardNav.classList.remove('hidden');

    const targetId = initialRouteId || router.getCurrentId();
    const targetRoute = router.getRoute(targetId);

    void router
      .navigate(targetId, {
        replace: window.location.pathname.replace(/\/+$/, '') === '/admin',
        hash: window.location.hash,
        force: true,
        preloaded,
      })
      .then(() => {
        scheduleIdlePrefetch();
      });
  }

  function showLogin(message, values = {}) {
    authenticated = false;
    updatePending = false;
    setRouteBusy(false);
    router.reset();
    api.clearSession();
    ctx.runtime.clearCache();

    for (const [, entry] of mountedPages) {
      entry.instance.leave?.();
      entry.instance.onLogout?.();
    }
    mountedPages.clear();
    pageHost.replaceChildren();
    activePageId = null;

    authLoading.classList.add('hidden');
    dashboardView.classList.add('hidden');
    logoutButton.classList.add('hidden');
    dashboardNav.classList.add('hidden');
    updateDurationNoteVisibility();

    if (!loginView.firstElementChild) {
      const form = document.getElementById('login-template').content.cloneNode(true);
      i18n.translateElements(form);
      loginView.appendChild(form);
    }
    loginView.classList.remove('hidden');
    setMessage('login-error', message || '', values);
    updateDocumentTitle();
  }

  async function handleLogin(event) {
    event.preventDefault();
    const button = document.getElementById('login-submit');
    const password = document.getElementById('password');
    const username = document.getElementById('username');
    if (!button || button.disabled) return;
    button.disabled = true;
    setMessage('login-submit', 'Signing in…');
    setMessage('login-error', '');
    try {
      const { response } = await api.rawRequest('/api/admin/login', {
        method: 'POST',
        body: { username: username.value, password: password.value },
        allowUnauthorized: true,
        parseJson: false,
      });
      if (response.ok) {
        showDashboard(router.resolvePath(window.location.pathname));
      }
    } catch (error) {
      if (error.status === 429) {
        showLogin('Too many login attempts. Try again in {seconds} seconds.', { seconds: error.retryAfter || 900 });
      } else if (error.isUnauthorized || error.status === 401) {
        showLogin('Invalid username or password');
      } else {
        showLogin('Connection error');
      }
    } finally {
      if (password) password.value = '';
      button.disabled = false;
      if (button.isConnected) setMessage('login-submit', 'Login');
    }
  }

  async function handleLogout() {
    try {
      await api.rawRequest('/api/admin/logout', { method: 'POST', parseJson: false, allowUnauthorized: true });
      showLogin('');
    } catch (error) {
      if (error.isUnauthorized || error.status === 401) showLogin('');
      else setMessage('dashboard-error', 'Failed to log out');
    }
  }

  // Focus input method tracker (preserves original pointer vs keyboard focus-ring behavior)
  document.addEventListener(
    'pointerdown',
    () => {
      document.documentElement.dataset.focusInput = 'pointer';
    },
    { capture: true, passive: true }
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey) {
        document.documentElement.dataset.focusInput = 'keyboard';
      }
    },
    { capture: true }
  );

  // Client-side SPA navigation interception (preserves middle-click / Ctrl / Cmd new-tab behavior)
  dashboardNav.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const link = event.target.closest('a[data-page-link]');
    if (!link) return;
    event.preventDefault();
    const targetId = link.dataset.pageLink;
    if (authenticated) {
      void router.navigate(targetId);
    }
  });

  window.addEventListener('popstate', () => {
    if (!authenticated) return;
    const targetId = router.resolvePath(window.location.pathname);
    void router.navigate(targetId, { fromPopState: true, hash: window.location.hash, force: true });
  });

  window.addEventListener('beforeunload', (event) => {
    if (!authenticated || !activePageId) return;
    const active = mountedPages.get(activePageId);
    if (active?.instance?.hasUnsavedChanges?.()) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!authenticated || !activePageId) return;
    const active = mountedPages.get(activePageId);
    active?.instance?.onVisibilityChange?.(document.hidden);
  });

  window.addEventListener('storage', (event) => {
    if (event.key === refreshPrefs.STORAGE_KEY || event.key === null) {
      refreshPrefs.sync();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshPrefs.sync();
  });

  refreshPrefs.onChange(() => {
    document.querySelectorAll('.refresh-status').forEach((el) => refreshPrefs.renderStatus(el, i18n));
    updateDurationNoteVisibility();
    const active = activePageId ? mountedPages.get(activePageId) : null;
    active?.instance?.onRefreshPrefsChange?.();
  });

  i18n.onChange(() => {
    document.documentElement.lang = i18n.locale();
    languageSelect.value = i18n.getLanguage();
    updateDocumentTitle();
    i18n.translateElements(document);
    revealActiveNavLink();
    document.querySelectorAll('.refresh-status').forEach((el) => refreshPrefs.renderStatus(el, i18n));
    for (const [, entry] of mountedPages) {
      entry.instance.onLanguageChange?.();
    }
  });

  languageSelect.addEventListener('change', (event) => i18n.setLanguage(event.target.value));
  loginView.addEventListener('submit', handleLogin);
  logoutButton.addEventListener('click', handleLogout);

  // Initial shell translation
  document.documentElement.lang = i18n.locale();
  languageSelect.value = i18n.getLanguage();
  i18n.translateElements(document);
  updateDocumentTitle();

  // Single-RTT cold-start authentication + initial data hydration:
  // If the initial page provides a read-only bootstrap probe (e.g. /api/admin/overview or /api/admin/resources),
  // use it directly so authenticated loads complete in 1 RTT instead of 2.
  const bootScope = createScope();
  try {
    const bootEntry = await ensurePageMounted(initialRoute);
    let preloaded = null;
    if (typeof bootEntry.instance.bootstrapSession === 'function') {
      preloaded = await bootEntry.instance.bootstrapSession(bootScope.signal);
    } else {
      const statsResp = await api.request('/api/admin/stats', { signal: bootScope.signal, allowUnauthorized: true });
      if (statsResp?.stats?.server_version) updateServerVersion(statsResp.stats.server_version);
    }
    bootScope.dispose();
    showDashboard(initialRoute.id, preloaded);
  } catch (error) {
    bootScope.dispose();
    showLogin('');
  }
}

void bootstrap();
