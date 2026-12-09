/**
 * Core infrastructure for CrossDesk Admin Console:
 * - Unified API client (timeouts, AbortSignal composition, 401 handling, session CSRF cache + retry)
 * - Scoped resource manager (auto-abort requests & auto-clear timers/listeners on page leave)
 * - Client-side SPA router (history.pushState, popstate, unsaved-changes guard)
 * - Refresh preferences store
 * - Shared DOM reconciliation & formatting helpers
 */

export class ApiError extends Error {
  constructor(message, { code = '', status = 0, data = null, retryAfter = null, isAbort = false, isUnauthorized = false } = {}) {
    super(message || code || 'request_failed');
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.data = data;
    this.retryAfter = retryAfter;
    this.isAbort = isAbort;
    this.isUnauthorized = isUnauthorized;
  }
}

export function combineSignals(timeoutMs, externalSignal) {
  const controller = new AbortController();
  let timer = null;

  const abortFromExternal = () => {
    controller.abort(externalSignal.reason || new DOMException('Aborted', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      abortFromExternal();
    } else {
      externalSignal.addEventListener('abort', abortFromExternal, { once: true });
    }
  }

  if (timeoutMs > 0 && !controller.signal.aborted) {
    timer = setTimeout(() => {
      controller.abort(new DOMException('Timeout', 'TimeoutError'));
    }, timeoutMs);
  }

  const cleanup = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', abortFromExternal);
    }
  };

  return { signal: controller.signal, cleanup };
}

export function createScope() {
  const controller = new AbortController();
  const intervals = new Set();
  const timeouts = new Set();
  const listeners = [];
  let disposed = false;

  return {
    get signal() {
      return controller.signal;
    },
    isActive() {
      return !disposed;
    },
    setInterval(fn, ms) {
      if (disposed) return null;
      const id = setInterval(() => {
        if (!disposed) fn();
      }, ms);
      intervals.add(id);
      return id;
    },
    setTimeout(fn, ms) {
      if (disposed) return null;
      const id = setTimeout(() => {
        timeouts.delete(id);
        if (!disposed) fn();
      }, ms);
      timeouts.add(id);
      return id;
    },
    clearTimer(id) {
      if (id === null || id === undefined) return;
      if (intervals.has(id)) {
        clearInterval(id);
        intervals.delete(id);
      }
      if (timeouts.has(id)) {
        clearTimeout(id);
        timeouts.delete(id);
      }
    },
    on(target, event, handler, options) {
      if (disposed || !target?.addEventListener) return;
      target.addEventListener(event, handler, options);
      listeners.push({ target, event, handler, options });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      controller.abort(new DOMException('Page left', 'AbortError'));
      for (const id of intervals) clearInterval(id);
      intervals.clear();
      for (const id of timeouts) clearTimeout(id);
      timeouts.clear();
      for (const { target, event, handler, options } of listeners) {
        target.removeEventListener(event, handler, options);
      }
      listeners.length = 0;
    },
  };
}

export function createApiClient({ fetchImpl = globalThis.fetch?.bind(globalThis), onUnauthorized = () => {} } = {}) {
  let csrfToken = '';
  let csrfPromise = null;

  function clearSession() {
    csrfToken = '';
    csrfPromise = null;
  }

  async function rawRequest(path, { method = 'GET', body, headers = {}, timeoutMs = 12000, signal, allowUnauthorized = false, parseJson = true } = {}) {
    const { signal: combinedSignal, cleanup } = combineSignals(timeoutMs, signal);
    const requestHeaders = { ...headers };
    let payload;
    if (body !== undefined) {
      requestHeaders['Content-Type'] = 'application/json';
      payload = typeof body === 'string' ? body : JSON.stringify(body);
    }

    let response;
    try {
      response = await fetchImpl(path, {
        method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: requestHeaders,
        body: payload,
        signal: combinedSignal,
      });
    } catch (error) {
      const isAbort = Boolean(signal?.aborted) || error?.name === 'AbortError';
      throw new ApiError(isAbort ? 'aborted' : 'network_error', {
        code: isAbort ? 'aborted' : 'network_error',
        isAbort,
      });
    } finally {
      cleanup();
    }

    if (response.status === 401) {
      clearSession();
      if (!allowUnauthorized) onUnauthorized();
      throw new ApiError('unauthorized', { code: 'unauthorized', status: 401, isUnauthorized: true });
    }

    let data = null;
    if (parseJson) {
      try {
        data = await response.json();
      } catch (_) {
        data = null;
      }
    }

    if (!response.ok) {
      const code = data?.error || `http_${response.status}`;
      const rawRetry = response.headers?.get?.('Retry-After');
      const parsedRetry = rawRetry !== null && rawRetry !== undefined ? Number(rawRetry) : NaN;
      const retryAfter = Number.isFinite(parsedRetry) && parsedRetry > 0 ? Math.ceil(parsedRetry) : null;
      throw new ApiError(code, { code, status: response.status, data, retryAfter });
    }

    return { data, response };
  }

  async function getCsrfToken({ forceRefresh = false, timeoutMs = 12000, signal } = {}) {
    if (!forceRefresh && csrfToken) return csrfToken;
    if (forceRefresh) {
      csrfToken = '';
      csrfPromise = null;
    }
    if (!csrfPromise) {
      csrfPromise = rawRequest('/api/admin/data-session', { timeoutMs, signal })
        .then(({ data }) => {
          if (!data?.csrf_token) throw new ApiError('invalid_csrf', { code: 'invalid_csrf' });
          csrfToken = data.csrf_token;
          return csrfToken;
        })
        .finally(() => {
          csrfPromise = null;
        });
    }
    return csrfPromise;
  }

  async function request(path, options = {}) {
    const { csrf = false, headers = {}, ...rest } = options;
    if (!csrf) {
      const { data } = await rawRequest(path, { ...rest, headers });
      return data;
    }

    const token = await getCsrfToken({ timeoutMs: rest.timeoutMs, signal: rest.signal });
    try {
      const { data } = await rawRequest(path, {
        ...rest,
        headers: { ...headers, 'X-CrossDesk-CSRF': token },
      });
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'invalid_csrf') {
        const refreshed = await getCsrfToken({ forceRefresh: true, timeoutMs: rest.timeoutMs, signal: rest.signal });
        const { data } = await rawRequest(path, {
          ...rest,
          headers: { ...headers, 'X-CrossDesk-CSRF': refreshed },
        });
        return data;
      }
      throw error;
    }
  }

  return {
    request,
    rawRequest,
    getCsrfToken,
    clearSession,
  };
}

export function createRefreshPrefs({ storage = globalThis.localStorage, allowedSeconds = [5, 10, 15, 30, 60] } = {}) {
  const STORAGE_KEY = 'crossdesk-admin-refresh';
  const listeners = new Set();

  function read() {
    try {
      const saved = JSON.parse(storage?.getItem?.(STORAGE_KEY) || 'null');
      if (typeof saved?.enabled === 'boolean' && allowedSeconds.includes(Number(saved.seconds))) {
        return { enabled: saved.enabled, seconds: Number(saved.seconds) };
      }
    } catch (_) {}
    return { enabled: false, seconds: 5 };
  }

  let current = read();

  function notify() {
    for (const listener of listeners) listener(current);
  }

  function sync() {
    current = read();
    notify();
    return current;
  }

  function save(next) {
    const normalized = {
      enabled: Boolean(next?.enabled),
      seconds: allowedSeconds.includes(Number(next?.seconds)) ? Number(next.seconds) : 5,
    };
    let ok = true;
    try {
      storage?.setItem?.(STORAGE_KEY, JSON.stringify(normalized));
    } catch (_) {
      ok = false;
    }
    current = normalized;
    notify();
    return ok;
  }

  function onChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function renderStatus(statusEl, i18n) {
    if (!statusEl) return;
    const { enabled, seconds } = current;
    statusEl.classList.toggle('manual', !enabled);
    const mode = enabled ? 'Auto-refresh every {seconds}s' : 'Manual refresh';
    const text = i18n.t(statusEl.classList.contains('failed') ? 'Refresh failed' : mode, { seconds });
    if (statusEl.textContent !== text) statusEl.textContent = text;
  }

  return {
    STORAGE_KEY,
    get: () => current,
    sync,
    save,
    onChange,
    renderStatus,
  };
}

export function resolveRouteId(pathname, routes, defaultId = 'overview') {
  const normalized = String(pathname || '').replace(/\/+$/, '') || '/admin';
  const found = routes.find((route) => route.path === normalized);
  return found ? found.id : defaultId;
}

export function createRouter({ routes, defaultId = 'overview', historyApi = globalThis.history, locationApi = globalThis.location, onBeforeLeave, onActivate }) {
  const byId = new Map(routes.map((route) => [route.id, route]));
  let currentId = resolveRouteId(locationApi?.pathname, routes, defaultId);
  let activeScope = null;
  let navigationSerial = 0;

  function getRoute(id) {
    return byId.get(id) || byId.get(defaultId);
  }

  async function navigate(targetId, { replace = false, hash = '', fromPopState = false, force = false, preloaded = null } = {}) {
    const route = getRoute(targetId);
    if (!route) return false;

    if (!force && activeScope && route.id === currentId && !hash) {
      return true;
    }

    if (activeScope && route.id !== currentId && onBeforeLeave) {
      const allowed = await onBeforeLeave(currentId, route.id);
      if (!allowed) {
        if (fromPopState && historyApi?.pushState) {
          const prev = getRoute(currentId);
          historyApi.pushState({ page: prev.id }, '', prev.path + (locationApi?.hash || ''));
        }
        return false;
      }
    }

    const serial = ++navigationSerial;
    const previousId = currentId;

    if (activeScope) {
      activeScope.dispose();
      activeScope = null;
    }

    const nextScope = createScope();
    activeScope = nextScope;
    currentId = route.id;

    if (!fromPopState && historyApi) {
      const nextUrl = route.path + (hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '');
      const currentUrl = (locationApi?.pathname || '') + (locationApi?.hash || '');
      if (replace) {
        historyApi.replaceState({ page: route.id }, '', nextUrl);
      } else if (nextUrl !== currentUrl) {
        historyApi.pushState({ page: route.id }, '', nextUrl);
      }
    }

    await onActivate({
      route,
      previousId,
      scope: nextScope,
      hash: hash || (fromPopState ? locationApi?.hash || '' : ''),
      preloaded,
      isStale: () => serial !== navigationSerial || !nextScope.isActive(),
    });
    return true;
  }

  function reset() {
    ++navigationSerial;
    if (activeScope) {
      activeScope.dispose();
      activeScope = null;
    }
  }

  return {
    routes,
    getRoute,
    getCurrentId: () => currentId,
    getActiveScope: () => activeScope,
    resolvePath: (pathname) => resolveRouteId(pathname, routes, defaultId),
    navigate,
    reset,
  };
}

export function createDomHelpers(i18n) {
  function appendText(parent, tag, value, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    parent.appendChild(element);
    return element;
  }

  function labelCell(cell, label) {
    cell.dataset.label = i18n.t(label);
    return cell;
  }

  function appendEmptyRow(body, colSpan, title = 'No records', hint = '') {
    const row = document.createElement('tr');
    row.dataset.rowKey = 'empty';
    const cell = document.createElement('td');
    cell.className = 'empty';
    cell.colSpan = colSpan;
    appendText(cell, 'span', i18n.t(title), 'empty-title');
    if (hint) appendText(cell, 'span', i18n.t(hint), 'empty-hint');
    row.appendChild(cell);
    body.appendChild(row);
  }

  function appendDetailItem(parent, label, value, className, dataset) {
    const item = document.createElement('div');
    appendText(item, 'span', i18n.t(label));
    const strong = appendText(item, 'strong', value, className);
    if (dataset) {
      Object.keys(dataset).forEach((key) => {
        strong.dataset[key] = dataset[key];
      });
    }
    parent.appendChild(item);
    return strong;
  }

  function appendDetailGroup(parent, title) {
    const group = document.createElement('section');
    group.className = 'detail-group';
    appendText(group, 'h3', i18n.t(title));
    const fields = document.createElement('div');
    fields.className = 'detail-grid';
    group.appendChild(fields);
    parent.appendChild(group);
    return fields;
  }

  function syncSelectValue(select, value) {
    if (select && select.value !== value) select.value = value;
  }

  // Patch display markup without replacing unchanged text nodes or interactive controls.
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
    currentChildren.slice(nextChildren.length).forEach((child) => child.remove());
  }

  function reconcileListRows(body, fragment) {
    const scroll = body.closest('.table-wrap');
    const scrollTop = scroll ? scroll.scrollTop : 0;
    const scrollLeft = scroll ? scroll.scrollLeft : 0;
    const focused = body.contains(document.activeElement) ? document.activeElement : null;
    const currentRows = new Map(Array.from(body.children, (row) => [row.dataset.rowKey, row]));
    const nextRows = Array.from(fragment.children);
    const nextKeys = new Set(nextRows.map((row) => row.dataset.rowKey));
    for (const [key, row] of currentRows) {
      if (!nextKeys.has(key)) row.remove();
    }
    let cursor = body.firstChild;
    for (const next of nextRows) {
      const row = currentRows.get(next.dataset.rowKey) || next;
      if (row !== next) patchListNode(row, next);
      if (row !== cursor) body.insertBefore(row, cursor);
      cursor = row.nextSibling;
    }
    if (focused && focused.isConnected && document.activeElement !== focused) {
      focused.focus({ preventScroll: true });
    }
    if (scroll) {
      if (scroll.scrollTop !== scrollTop) scroll.scrollTop = scrollTop;
      if (scroll.scrollLeft !== scrollLeft) scroll.scrollLeft = scrollLeft;
    }
  }

  return {
    appendText,
    labelCell,
    appendEmptyRow,
    appendDetailItem,
    appendDetailGroup,
    syncSelectValue,
    patchListNode,
    reconcileListRows,
  };
}

export function createFormatters(i18n) {
  function formatTime(value) {
    if (!value) return '-';
    return new Date(value * 1000).toLocaleString(i18n.locale());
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
    if (days > 0) return i18n.t('{days}d {hours}h', { days, hours });
    if (hours > 0) return i18n.t('{hours}h {minutes}m', { hours, minutes });
    if (minutes > 0) return i18n.t('{minutes}m {seconds}s', { minutes, seconds });
    return i18n.t('{seconds}s', { seconds });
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

  function displayControllerId(id) {
    return String(id || '').replace(/^C-/, '');
  }

  function routeLabel(route) {
    return i18n.t(route === 'direct' ? 'Direct' : route === 'relay' ? 'Relay' : 'Unreported');
  }

  return {
    formatTime,
    formatDuration,
    platformLabel,
    displayControllerId,
    routeLabel,
  };
}
