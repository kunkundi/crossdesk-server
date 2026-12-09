/**
 * Announcements page module: paginated announcement list, draft/publish/delete editor
 * with unsaved-draft protection, and announcement delivery runtime settings.
 */
export function createPage(ctx) {
  const { api, i18n, runtime, setMessage } = ctx;
  const { t } = i18n;

  const translations = {
    zh: {
      'New announcement': '新建公告',
      'Edit announcement': '编辑公告',
      'Published announcements reach all clients. Editing or republishing makes them unread again.': '公告发布后下发到所有客户端。修改或重新发布后，客户端会重新显示为未读。',
      'Title': '标题',
      'Content': '正文',
      'Publish': '发布公告',
      'Save draft': '保存草稿',
      'Withdraw and save draft': '撤回并保存草稿',
      'Published': '已发布',
      'Draft': '草稿',
      'No announcements': '暂无公告',
      'Plain text. Title up to 240 UTF-8 bytes; content up to 8000 bytes.': '支持纯文本。标题最多 240 字节，正文最多 8000 字节（一个中文通常占 3 字节）。',
      'Announcement saved.': '公告已保存。',
      'Delete announcement': '删除公告',
      'Delete this announcement? This cannot be undone.': '确定删除这条公告吗？删除后无法恢复。',
      'Announcement deleted.': '公告已删除。',
      'Announcement changed or was deleted elsewhere. Refresh and select it again.': '公告已被其他管理员修改或删除，请刷新并重新选择。',
      'Announcement text is empty or exceeds the byte limit.': '公告内容为空或超过字节数限制。',
      'Unable to load, save or delete announcements. Please retry.': '加载、保存或删除公告失败，请重试。',
    },
  };

  let root = null;
  let activeScope = null;
  let items = [];
  let offset = 0;
  let total = 0;
  let editing = { id: 0, revision: 0, published: false };
  let baseline = { title: '', body: '' };
  let busy = false;
  let loadSerial = 0;

  const el = (id) => root?.querySelector(`#announcement-${id}`) || document.getElementById(`announcement-${id}`);

  function isEditorDirty() {
    if (!root) return false;
    return el('title').value !== baseline.title || el('body').value !== baseline.body;
  }

  function renderAnnouncements() {
    if (!root) return;
    const list = el('list');
    const focusedId = document.activeElement?.dataset.announcementId;
    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('p');
      empty.textContent = t('No announcements');
      list.append(empty);
    }
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'announcement-item';
      button.dataset.announcementId = String(item.id);
      button.disabled = busy;
      button.setAttribute('aria-pressed', String(item.id === editing.id));
      const top = document.createElement('span');
      top.className = 'announcement-item-top';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const badge = document.createElement('span');
      badge.className = `badge ${item.published ? 'green' : 'slate'}`;
      badge.textContent = t(item.published ? 'Published' : 'Draft');
      const meta = document.createElement('small');
      meta.textContent = new Date(item.updated_at * 1000).toLocaleString(i18n.locale());
      const excerpt = document.createElement('span');
      excerpt.className = 'announcement-excerpt';
      excerpt.textContent = item.body || '';
      top.append(title, badge);
      button.append(top, meta, excerpt);
      button.addEventListener('click', () => editAnnouncement(item));
      list.append(button);
      if (button.dataset.announcementId === focusedId) button.focus({ preventScroll: true });
    }
    el('prev').disabled = busy || offset === 0;
    el('next').disabled = busy || offset + 20 >= total;
    el('refresh').disabled = busy;
    el('delete').classList.toggle('hidden', !editing.id || editing.published);
    el('page').textContent = `${total ? offset + 1 : 0}–${Math.min(offset + 20, total)} / ${total}`;
    setMessage(el('editor-heading'), editing.id ? 'Edit announcement' : 'New announcement');
    setMessage(el('draft'), editing.published ? 'Withdraw and save draft' : 'Save draft');
  }

  function editAnnouncement(item = { id: 0, revision: 0, published: false, title: '', body: '' }) {
    editing = { id: item.id, revision: item.revision, published: item.published };
    baseline = { title: item.title || '', body: item.body || '' };
    if (root) {
      el('title').value = baseline.title;
      el('body').value = baseline.body;
      setMessage(el('status'), '');
      setMessage(el('error'), '');
    }
    renderAnnouncements();
  }

  function showAnnouncementError(error) {
    setMessage(
      el('error'),
      error.code === 'stale_announcement'
        ? 'Announcement changed or was deleted elsewhere. Refresh and select it again.'
        : error.code === 'invalid_announcement_text'
          ? 'Announcement text is empty or exceeds the byte limit.'
          : 'Unable to load, save or delete announcements. Please retry.'
    );
  }

  async function loadAnnouncements() {
    if (!activeScope?.isActive()) return;
    const serial = ++loadSerial;
    try {
      const data = await api.request(`/api/admin/announcements?offset=${offset}`, { signal: activeScope.signal });
      if (serial !== loadSerial || !activeScope?.isActive()) return;
      items = data.items;
      offset = data.offset;
      total = data.total;
      renderAnnouncements();
    } catch (error) {
      if (serial === loadSerial && activeScope?.isActive() && !error.isUnauthorized && !error.isAbort) {
        showAnnouncementError(error);
      }
    }
  }

  async function mutateAnnouncement(body) {
    if (!root) return;
    busy = true;
    ++loadSerial;
    el('form')
      .querySelectorAll('button,input,textarea')
      .forEach((node) => {
        node.disabled = true;
      });
    el('new').disabled = true;
    renderAnnouncements();
    setMessage(el('error'), '');
    setMessage(el('status'), '');
    try {
      const result = await api.request('/api/admin/announcements', {
        method: 'POST',
        csrf: true,
        body,
      });
      if (!root) return;
      if (body.action === 'delete') {
        editAnnouncement();
        setMessage(el('status'), 'Announcement deleted.');
      } else {
        editing = { id: result.id, revision: result.revision, published: body.published };
        baseline = { title: body.title, body: body.body };
        el('title').value = body.title;
        el('body').value = body.body;
        setMessage(el('status'), 'Announcement saved.');
        offset = 0;
      }
      await loadAnnouncements();
    } catch (error) {
      if (root && !error.isUnauthorized && !error.isAbort) showAnnouncementError(error);
    } finally {
      busy = false;
      if (root) {
        el('form')
          .querySelectorAll('button,input,textarea')
          .forEach((node) => {
            node.disabled = false;
          });
        el('new').disabled = false;
        renderAnnouncements();
      }
    }
  }

  function mount(sectionEl) {
    root = sectionEl;
    el('form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      const body = {
        ...editing,
        title: el('title').value.trim(),
        body: el('body').value.trim(),
        published: event.submitter?.value === 'publish',
      };
      const bytes = new TextEncoder();
      if (!body.title || !body.body || bytes.encode(body.title).length > 240 || bytes.encode(body.body).length > 8000) {
        showAnnouncementError({ code: 'invalid_announcement_text' });
        return;
      }
      await mutateAnnouncement(body);
    });
    el('delete').addEventListener('click', async () => {
      if (busy || !editing.id || editing.published) return;
      if (!window.confirm(t('Delete this announcement? This cannot be undone.'))) return;
      await mutateAnnouncement({ action: 'delete', id: editing.id, revision: editing.revision });
    });
    el('new').addEventListener('click', () => editAnnouncement());
    el('refresh').addEventListener('click', () => void loadAnnouncements());
    el('prev').addEventListener('click', () => {
      offset = Math.max(0, offset - 20);
      void loadAnnouncements();
    });
    el('next').addEventListener('click', () => {
      offset += 20;
      void loadAnnouncements();
    });
    renderAnnouncements();
  }

  async function enter(scope) {
    activeScope = scope;
    await Promise.all([loadAnnouncements(), runtime.loadForPage(root, scope)]);
  }

  function leave() {
    ++loadSerial;
    activeScope = null;
  }

  function onLanguageChange() {
    renderAnnouncements();
  }

  function onLogout() {
    ++loadSerial;
    items = [];
    offset = 0;
    total = 0;
    editing = { id: 0, revision: 0, published: false };
    baseline = { title: '', body: '' };
    busy = false;
    root = null;
    activeScope = null;
  }

  return {
    id: 'announcements',
    translations,
    mount,
    enter,
    leave,
    refresh: loadAnnouncements,
    onLanguageChange,
    onLogout,
    hasUnsavedChanges: () => isEditorDirty() || runtime.hasDirtyPanels(root),
  };
}
