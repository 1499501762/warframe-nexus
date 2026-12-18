export const DEFAULT_FIRST_CHECK_DELAY_MS = 15_000;
export const DEFAULT_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const QQ_GROUP_NUMBER = '1140291527';

/**
 * Wire electron-updater to the packaged app. Checks are deliberately silent
 * when offline or when no update exists. A native dialog is shown after an
 * update downloads successfully, or when a known update fails to download.
 */
export function setupAutoUpdater({
  app,
  autoUpdater,
  dialog,
  clipboard,
  state = {},
  isZh = () => false,
  logger = console,
  autoStart = true,
  firstCheckDelayMs = DEFAULT_FIRST_CHECK_DELAY_MS,
  checkIntervalMs = DEFAULT_CHECK_INTERVAL_MS,
  setTimer = setTimeout,
  setRepeat = setInterval,
  clearTimer = clearTimeout,
  clearRepeat = clearInterval,
} = {}) {
  if (!app?.isPackaged || process.env.WF_NEXUS_DISABLE_UPDATER === '1') {
    Object.assign(state, { status: 'disabled', error: null });
    return { checkNow: async () => null, dispose() {}, state };
  }
  if (!autoUpdater || !dialog || !clipboard) throw new Error('auto updater dependencies are missing');

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = {
    info: (...args) => logger.info?.('[updater]', ...args),
    warn: (...args) => logger.warn?.('[updater]', ...args),
    error: (...args) => logger.error?.('[updater]', ...args),
    debug: () => {},
  };
  Object.assign(state, {
    status: 'idle',
    version: null,
    percent: null,
    error: null,
    lastCheckedAt: null,
    lastAction: null,
  });

  let checking = false;
  let disposed = false;
  let promptedVersion = null;
  let downloadFailurePromptedVersion = null;
  let availableVersion = null;
  let firstTimer = null;
  let interval = null;

  function handleError(error) {
    const message = String(error?.message || error).split('\n')[0].slice(0, 300);
    logger.warn?.(`[updater] ${message}`);
    if (availableVersion) {
      Object.assign(state, { status: 'download-failed', version: availableVersion, error: message });
      if (downloadFailurePromptedVersion !== availableVersion) {
        downloadFailurePromptedVersion = availableVersion;
        void promptDownloadFailure(availableVersion).catch((promptError) => {
          const promptMessage = String(promptError?.message || promptError).split('\n')[0].slice(0, 300);
          Object.assign(state, { error: promptMessage });
          logger.warn?.(`[updater] ${promptMessage}`);
        });
      }
      return;
    }
    Object.assign(state, { status: 'error', error: message });
  }

  async function promptInstall(info) {
    const version = String(info?.version || '');
    if (promptedVersion === version) return;
    promptedVersion = version;
    const zh = Boolean(isZh());
    const result = await dialog.showMessageBox({
      type: 'info',
      title: zh ? '更新已就绪' : 'Update ready',
      message: zh
        ? `Warframe Nexus ${version} 已下载完成`
        : `Warframe Nexus ${version} is ready to install`,
      detail: zh
        ? '可以立即重启并安装，或者选择稍后并在退出应用时自动安装。'
        : 'Restart now to install, or choose Later to install automatically when you quit.',
      buttons: zh
        ? ['稍后', '立即重启并安装']
        : ['Later', 'Restart and install'],
      defaultId: 1,
      cancelId: 0,
      noLink: true,
    });
    if (result?.response === 1) {
      Object.assign(state, { status: 'installing', lastAction: 'restart' });
      autoUpdater.quitAndInstall();
    } else {
      Object.assign(state, { lastAction: 'later' });
    }
  }

  async function promptDownloadFailure(version) {
    const zh = Boolean(isZh());
    const displayVersion = /^v/i.test(version) ? version : `v${version}`;
    const result = await dialog.showMessageBox({
      type: 'warning',
      title: zh ? '更新下载失败' : 'Update download failed',
      message: zh
        ? `发现新版本 ${displayVersion}，但更新包下载失败`
        : `Update ${displayVersion} is available, but its download failed`,
      detail: zh
        ? `请加入 QQ 群 ${QQ_GROUP_NUMBER} 下载最新更新包。`
        : `Join QQ group ${QQ_GROUP_NUMBER} to download the latest installer.`,
      buttons: zh
        ? ['复制 QQ 群号', '稍后']
        : ['Copy QQ group number', 'Later'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (result?.response === 0) {
      clipboard.writeText(QQ_GROUP_NUMBER);
      Object.assign(state, { lastAction: 'copy-qq', qqGroup: QQ_GROUP_NUMBER });
      await dialog.showMessageBox({
        type: 'info',
        title: zh ? '已复制 QQ 群号' : 'QQ group number copied',
        message: zh
          ? `QQ 群号 ${QQ_GROUP_NUMBER} 已复制到剪贴板`
          : `QQ group number ${QQ_GROUP_NUMBER} was copied`,
        detail: zh
          ? '请在 QQ 中搜索该群号并申请加入，获取最新安装包。'
          : 'Search for this group in QQ to get the latest installer.',
        buttons: [zh ? '好的' : 'OK'],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
    } else {
      Object.assign(state, { lastAction: 'later' });
    }
  }

  const listeners = {
    'checking-for-update': () => {
      availableVersion = null;
      Object.assign(state, { status: 'checking', error: null });
    },
    'update-not-available': () => {
      availableVersion = null;
      Object.assign(state, {
        status: 'not-available',
        version: null,
        percent: null,
        error: null,
        lastCheckedAt: new Date().toISOString(),
      });
    },
    'update-available': (info) => {
      availableVersion = String(info?.version || '');
      Object.assign(state, {
        status: 'available',
        version: availableVersion,
        percent: null,
        error: null,
      });
    },
    'download-progress': (progress) => {
      Object.assign(state, {
        status: 'downloading',
        percent: Math.min(100, Math.max(0, Math.round(Number(progress?.percent) || 0))),
      });
    },
    'update-downloaded': (info) => {
      availableVersion = null;
      Object.assign(state, {
        status: 'downloaded',
        version: String(info?.version || ''),
        percent: 100,
        error: null,
      });
      void promptInstall(info).catch(handleError);
    },
    error: (error) => handleError(error),
  };
  for (const [event, listener] of Object.entries(listeners)) autoUpdater.on(event, listener);

  async function checkNow() {
    if (disposed || checking) return null;
    checking = true;
    Object.assign(state, {
      status: 'checking',
      error: null,
      lastCheckedAt: new Date().toISOString(),
    });
    try {
      return await autoUpdater.checkForUpdates();
    } catch (error) {
      handleError(error);
      return null;
    } finally {
      checking = false;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (firstTimer) clearTimer(firstTimer);
    if (interval) clearRepeat(interval);
    for (const [event, listener] of Object.entries(listeners)) {
      autoUpdater.removeListener?.(event, listener);
    }
  }

  if (autoStart) {
    firstTimer = setTimer(() => {
      firstTimer = null;
      void checkNow();
    }, firstCheckDelayMs);
    interval = setRepeat(() => void checkNow(), checkIntervalMs);
    firstTimer?.unref?.();
    interval?.unref?.();
  }

  return { checkNow, dispose, state };
}
