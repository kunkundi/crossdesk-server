/**
 * Data management page module: device data query, JSON summary export,
 * offline cleanup, and retention runtime settings.
 */
export function createPage(ctx) {
  const { api, i18n, dom, format, runtime, setMessage, notifyOverviewDirty } = ctx;
  const { t } = i18n;
  const { appendText, labelCell, appendEmptyRow, appendDetailItem } = dom;
  const { formatTime, displayControllerId } = format;

  const translations = {
    zh: {
      'Query, export and clean device records': '查询设备记录、导出摘要与清理数据',
      'Device data requests': '设备数据请求',
      "Query one device and its controller identity. Export a database summary or clean offline records after verifying the requester's authority.": '查询单台设备及其控制端身份；核验申请权限后，可导出数据库摘要或清理离线记录。',
      'Request reference': '请求编号',
      'Query data': '查询数据',
      'Use an opaque case reference, not a name, email, password or verification evidence. For controllers, enter the original device ID.': '请求编号仅用字母、数字、连字符或下划线，不要填写姓名、邮箱、密码或核验材料。查询控制端时请填写原设备 ID。',
      "Exports exclude passwords, hashes, other devices' identifiers, legacy location fields, runtime subscriptions, logs and backups. Cleanups remove related database rows and current in-memory subscriptions; logs, backups and client-local data need separate handling.": '导出不包含密码及摘要、其他设备标识、旧地域字段、运行时订阅、日志或备份。清理会移除关联的数据库记录及当前内存订阅；日志、备份和客户端本地数据需另行处理。',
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
      'Too many related records for this tool. Arrange supervised offline processing.': '关联记录过多，超出此工具处理范围，请安排受控的离线处理。',
      'Invalid device ID or request reference.': '设备 ID 或请求编号格式无效。',
      'The operation failed. Query again to verify the current state before retrying.': '操作失败，请重新查询当前状态后再试。',
    },
  };

  let root = null;
  let dataPreview = null;
  let dataSerial = 0;
  let dataBusy = false;

  const dataElement = (id) => root?.querySelector(`#data-${id}`) || document.getElementById(`data-${id}`);

  function updateDataButtons() {
    if (!root) return;
    for (const id of ['device-id', 'request-ref', 'verified', 'scope', 'confirm-id']) {
      dataElement(id).disabled = dataBusy;
    }
    const password = dataElement('admin-password');
    if (password) password.disabled = dataBusy;
    dataElement('query').disabled = dataBusy;
    dataElement('export').disabled = dataBusy || !dataPreview;
    dataElement('cleanup').disabled = dataBusy || !dataPreview || !dataPreview.cleanup_allowed;
  }

  function resetDeviceData(clearSession = true) {
    ++dataSerial;
    dataPreview = null;
    if (!root) return;
    if (clearSession) {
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
    setMessage(dataElement('error'), '');
    setMessage(dataElement('status'), '');
    updateDataButtons();
  }

  function renderDataPreview() {
    if (!root) return;
    const scope = dataElement('scope').value;
    setMessage(
      dataElement('cleanup-help'),
      scope === 'identity'
        ? 'Also removes the registered device ID and password digest. This cannot be undone; reconnecting may register a new device ID.'
        : 'Removes offline state, version/platform, historical associations and daily activity records. The device ID and admission password remain valid.'
    );
    if (!dataPreview) return;
    const summary = dataElement('summary');
    summary.replaceChildren();
    for (const [label, value] of [
      ['Device ID', dataPreview.device_id],
      ['Credential records', dataPreview.credential_records],
      ['Association records', dataPreview.association_records],
      ['Session records', dataPreview.active_session_records],
      ['Daily activity records', dataPreview.daily_controller_activity?.length ?? 0],
      ['Cleanup available', t(dataPreview.cleanup_allowed ? 'Yes' : 'No — device or session is active')],
    ]) {
      appendDetailItem(summary, label, String(value));
    }
    const rows = dataElement('presence');
    rows.replaceChildren();
    for (const record of dataPreview.presence) {
      const row = document.createElement('tr');
      row.className = 'data-presence-row';
      const id = displayControllerId(record.device_id);
      const values = [id, t(record.online ? 'Online' : 'Offline'), formatTime(record.updated_at), `${record.client_platform || '-'} / ${record.client_version || '-'}`];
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
    return (
      {
        device_not_found: 'Device data not found.',
        device_busy: 'The device is online or has an active/recoverable session. Disconnect the device and retry after the session ends.',
        stale_preview: 'Data changed after the preview. Query again before cleaning.',
        reauthentication_failed: 'Admin password verification failed. After five failures, wait one minute before retrying.',
        invalid_csrf: 'The security token is invalid. Sign in again.',
        device_data_too_large: 'Too many related records for this tool. Arrange supervised offline processing.',
        invalid_request: 'Invalid device ID or request reference.',
        verification_required: 'Enter the admin password and confirm that you have verified the request.',
        confirmation_mismatch: 'The confirmation device ID does not match.',
      }[code] || 'The operation failed. Query again to verify the current state before retrying.'
    );
  }

  async function queryDeviceData(event) {
    event.preventDefault();
    if (dataBusy) return;
    resetDeviceData(false);
    const serial = dataSerial;
    dataBusy = true;
    updateDataButtons();
    try {
      const result = await api.request('/api/admin/device-data/query', {
        method: 'POST',
        csrf: true,
        body: {
          device_id: dataElement('device-id').value.trim(),
          request_ref: dataElement('request-ref').value.trim(),
        },
      });
      if (!result || serial !== dataSerial) return;
      dataPreview = result.data;
      const template = dataElement('password-template');
      template.after(template.content.cloneNode(true));
      renderDataPreview();
    } catch (error) {
      if (serial === dataSerial && !error.isUnauthorized && !error.isAbort) {
        setMessage(dataElement('error'), dataErrorMessage(error.code));
      }
    } finally {
      dataBusy = false;
      updateDataButtons();
    }
  }

  async function runDeviceDataAction(action) {
    if (dataBusy || !dataPreview) return;
    setMessage(dataElement('error'), '');
    setMessage(dataElement('status'), '');
    const passwordInput = dataElement('admin-password');
    const body = {
      device_id: dataPreview.device_id,
      request_ref: dataElement('request-ref').value.trim(),
      admin_password: passwordInput ? passwordInput.value : '',
      authorization_verified: dataElement('verified').checked,
      revision: dataPreview.revision,
      scope: dataElement('scope').value,
      confirm_device_id: dataElement('confirm-id').value.trim(),
    };
    if (!body.admin_password || !body.authorization_verified) {
      setMessage(dataElement('error'), 'Enter the admin password and confirm that you have verified the request.');
      return;
    }
    if (action === 'cleanup') {
      if (body.confirm_device_id !== body.device_id) {
        setMessage(dataElement('error'), 'The confirmation device ID does not match.');
        return;
      }
      const scopeLabel = t(body.scope === 'identity' ? 'History and device identity' : 'History only — keep device identity');
      if (!window.confirm(t('Clean {id} with scope: {scope}? Logs, backups and local client data will remain.', { id: body.device_id, scope: scopeLabel }))) {
        return;
      }
    }
    const serial = dataSerial;
    if (passwordInput) passwordInput.value = '';
    dataBusy = true;
    updateDataButtons();
    try {
      const result = await api.request(`/api/admin/device-data/${action}`, {
        method: 'POST',
        csrf: true,
        body,
      });
      if (!result || serial !== dataSerial) return;
      if (action === 'export') {
        const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `crossdesk-device-${body.device_id}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage(dataElement('status'), 'Export downloaded. Handle the file securely before sharing it with the verified requester.');
      } else {
        resetDeviceData(false);
        const statusEl = dataElement('status');
        statusEl.removeAttribute('data-i18n');
        statusEl.textContent = t(
          'Cleanup completed. Audit #{audit}. Removed: {presence} state records, {associations} associations, {credentials} credentials. Logs and backups were not deleted.',
          { audit: result.audit_id, ...result.removed }
        );
        notifyOverviewDirty();
      }
    } catch (error) {
      if (serial === dataSerial && !error.isUnauthorized && !error.isAbort) {
        if (action === 'cleanup' && ['stale_preview', 'device_busy', 'data_operation_failed'].includes(error.code)) {
          resetDeviceData(false);
        }
        setMessage(dataElement('error'), dataErrorMessage(error.code));
      }
    } finally {
      body.admin_password = '';
      dataBusy = false;
      updateDataButtons();
    }
  }

  function mount(sectionEl) {
    root = sectionEl;
    dataElement('query-form').addEventListener('submit', queryDeviceData);
    for (const id of ['device-id', 'request-ref']) {
      dataElement(id).addEventListener('input', () => resetDeviceData(false));
    }
    dataElement('scope').addEventListener('change', () => {
      dataElement('confirm-id').value = '';
      renderDataPreview();
    });
    dataElement('export').addEventListener('click', () => void runDeviceDataAction('export'));
    dataElement('cleanup').addEventListener('click', () => void runDeviceDataAction('cleanup'));
    renderDataPreview();
    updateDataButtons();
  }

  async function enter(scope) {
    await runtime.loadForPage(root, scope);
  }

  function onLanguageChange() {
    renderDataPreview();
  }

  function onLogout() {
    resetDeviceData(true);
    dataBusy = false;
    root = null;
  }

  return {
    id: 'data',
    translations,
    mount,
    enter,
    onLanguageChange,
    onLogout,
    hasUnsavedChanges: () => runtime.hasDirtyPanels(root),
  };
}
