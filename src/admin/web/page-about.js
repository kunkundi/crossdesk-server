/**
 * About & Server Update page module: product info, version display, and host-updater state machine.
 */
export function createPage(ctx) {
  const { api, i18n, setMessage, getServerVersion, setUpdatePending } = ctx;
  const { t } = i18n;

  const translations = {
    zh: {
      'Device registration, client presence and remote session services for CrossDesk.': '为 CrossDesk 提供设备注册、在线状态和远程会话服务。',
      'Server version': '服务端版本',
      'License': '开源许可证',
      'Project resources': '项目资源',
      'Source code': '源代码',
      'Documentation': '使用文档',
      'Report an issue': '问题反馈',
      'Desktop client': '桌面客户端',
      'Web client': '网页客户端',
      'Server update': '版本升级',
      'Install update': '安装更新',
      'Check for updates': '检查更新',
      'Install a tagged stable release on the host to enable upgrades.': '请先在宿主机安装带版本标签的稳定版，再使用后台升级。',
      'Update setup': '升级配置指南',
      'Check for a new stable release.': '检查是否有新的稳定版本。',
      'Enable the host updater to install releases here.': '在宿主机上启用升级程序后，即可在此安装新版本。',
      'The host updater is offline. Check its service and configuration.': '宿主机升级程序离线，请检查其运行状态和配置。',
      'Update request queued.': '升级程序已收到请求，正在排队。',
      'Checking releases…': '正在检查稳定版本…',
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
      'Install {target}? This restarts signaling, interrupts connections and requires signing in again.': '确定安装 {target}？信令服务将重启，现有连接会中断，完成后需要重新登录。',
    },
  };

  const updateMessages = {
    unversioned: 'Install a tagged stable release on the host to enable upgrades.',
    disabled: 'Enable the host updater to install releases here.',
    idle: 'Check for a new stable release.',
    queued: 'Update request queued.',
    checking: 'Checking releases…',
    available: 'Version {target} is available.',
    current: 'Latest stable release: {target}.',
    downloading: 'Downloading and verifying {target}…',
    installing: 'Backing up and restarting the signaling service…',
    recovering: 'Recovering the previous version…',
    success: 'Verified running version {target}.',
    failed: 'Update failed. Check the host updater log, then check again.',
    rolled_back: 'Restored version {current}. Check the host updater log.',
    recovery_failed: 'Recovery requires attention on the host.',
  };

  const imageErrors = {
    image_unavailable: 'No verified image is available for this platform and release.',
    release_image_unavailable: 'Unable to verify the image digest file from GitHub Releases.',
    hub_unavailable: 'Unable to verify the release on Docker Hub. Check again later.',
    image_changed: 'The image digest or platform changed. Check for updates again.',
  };

  let root = null;
  let updateTimer = null;
  let updateSerial = 0;
  let updateTarget = '';
  let updateImage = null;
  let updatePending = false;
  let updateRetry = false;

  const updateElement = (id) => root?.querySelector(`#update-${id}`) || document.getElementById(`update-${id}`);

  function resetUpdate() {
    ++updateSerial;
    if (updateTimer !== null) {
      clearTimeout(updateTimer);
      updateTimer = null;
    }
    updateTarget = '';
    updateImage = null;
    updatePending = false;
    updateRetry = false;
    setUpdatePending(false);
    if (root) {
      updateElement('password').value = '';
      updateElement('form').hidden = true;
      updateElement('check').hidden = true;
    }
  }

  async function loadUpdate(action) {
    if (!root) return;
    const serial = ++updateSerial;
    if (updateTimer !== null) {
      clearTimeout(updateTimer);
      updateTimer = null;
    }
    const form = updateElement('form');
    const button = updateElement('check');
    const passwordInput = updateElement('password');
    const password = passwordInput.value;
    if (action) passwordInput.value = '';
    button.disabled = form.querySelector('button').disabled = true;

    try {
      const options = { timeoutMs: 8000 };
      if (action) {
        options.method = 'POST';
        options.csrf = true;
        options.body = action === 'install' ? { action, target: updateTarget, image: updateImage, admin_password: password } : { action };
      }
      const state = await api.request('/api/admin/update', options);
      if (serial !== updateSerial || !root) return;
      if (state.server_version && state.server_version !== getServerVersion()) {
        window.location.reload();
        return;
      }
      updateTarget = state.target || '';
      updateImage = state.image || null;
      form.hidden = state.phase !== 'available';
      updatePending = ['queued', 'checking', 'downloading', 'installing', 'recovering'].includes(state.phase);
      setUpdatePending(updatePending);
      updateRetry = state.phase === 'recovery_failed';
      button.hidden = updatePending || state.phase === 'disabled';
      setMessage(button, updateRetry ? 'Refresh status' : 'Check for updates');
      if (state.phase === 'available' && updateImage) {
        setMessage(updateElement('status'), 'Verified {target} image for {platform} (SHA-256 prefix {digest}).', {
          target: updateTarget,
          platform: updateImage.platform,
          digest: updateImage.digest.slice(7, 19),
        });
      } else {
        setMessage(updateElement('status'), imageErrors[state.reason] || updateMessages[state.phase] || 'Connection error', state);
      }
      if (updatePending) {
        updateTimer = setTimeout(() => void loadUpdate(), 2000);
      }
    } catch (error) {
      if (serial !== updateSerial || !root || error.isUnauthorized || error.isAbort) return;
      const messages = {
        reauthentication_failed: 'Admin password verification failed. After five failures, wait one minute before retrying.',
        invalid_csrf: 'The security token is invalid. Sign in again.',
        updater_offline: 'The host updater is offline. Check its service and configuration.',
        update_busy: 'The release or update state changed. Refresh the status.',
        stale_update: 'The release or update state changed. Refresh the status.',
      };
      const retryPassword = error.code === 'reauthentication_failed';
      form.hidden = !retryPassword;
      button.hidden = false;
      updateRetry = true;
      setMessage(button, 'Refresh status');
      setMessage(updateElement('status'), messages[error.code] || (updatePending ? 'Waiting for the signaling service to reconnect…' : 'Connection error'));
      if (updatePending) {
        updateTimer = setTimeout(() => void loadUpdate(), 3000);
      }
    } finally {
      if (serial === updateSerial && root) {
        button.disabled = form.querySelector('button').disabled = false;
      }
    }
  }

  function mount(sectionEl) {
    root = sectionEl;
    const versionEl = root.querySelector('#about-server-version');
    if (versionEl) versionEl.textContent = getServerVersion() || '—';

    updateElement('check').addEventListener('click', () => void loadUpdate(updateRetry ? undefined : 'check'));
    updateElement('form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (
        !event.target.querySelector('button').disabled &&
        window.confirm(t('Install {target}? This restarts signaling, interrupts connections and requires signing in again.', { target: updateTarget }))
      ) {
        void loadUpdate('install');
      }
    });
  }

  async function enter() {
    const versionEl = root?.querySelector('#about-server-version');
    if (versionEl) versionEl.textContent = getServerVersion() || '—';
    if (!updatePending) {
      await loadUpdate();
    }
  }

  function leave() {
    // If an upgrade is actively running, keep updatePending polling alive so restart reload still triggers.
    if (!updatePending && updateTimer !== null) {
      clearTimeout(updateTimer);
      updateTimer = null;
    }
  }

  function onLogout() {
    resetUpdate();
    root = null;
  }

  return {
    id: 'about',
    translations,
    mount,
    enter,
    leave,
    refresh: () => loadUpdate(),
    onLogout,
  };
}
