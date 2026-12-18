import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { QQ_GROUP_NUMBER, setupAutoUpdater } from '../electron/update-controller.mjs';

const logger = { info() {}, warn() {}, error() {} };
const fakeClipboard = () => ({ value: null, writeText(text) { this.value = text; } });

function fakeUpdater() {
  const updater = new EventEmitter();
  updater.checkForUpdates = async () => {
    updater.emit('checking-for-update');
    updater.emit('update-not-available');
    return { isUpdateAvailable: false };
  };
  updater.quitAndInstall = () => { updater.quitCalls = (updater.quitCalls || 0) + 1; };
  return updater;
}

test('updater stays disabled outside a packaged app', async () => {
  const state = {};
  const controller = setupAutoUpdater({
    app: { isPackaged: false },
    autoUpdater: fakeUpdater(),
    dialog: {},
    state,
    autoStart: false,
    logger,
  });
  assert.equal(state.status, 'disabled');
  assert.equal(await controller.checkNow(), null);
  controller.dispose();
});

test('updater checks silently, downloads automatically, and offers restart after download', async () => {
  const state = {};
  const updater = fakeUpdater();
  updater.checkForUpdates = async () => {
    updater.emit('checking-for-update');
    updater.emit('update-available', { version: '1.1.11' });
    return { isUpdateAvailable: true };
  };
  const dialogCalls = [];
  const dialog = {
    showMessageBox: async (options) => {
      dialogCalls.push(options);
      return { response: 1 };
    },
  };
  const controller = setupAutoUpdater({
    app: { isPackaged: true, getLocale: () => 'zh-CN' },
    autoUpdater: updater,
    dialog,
    clipboard: fakeClipboard(),
    state,
    isZh: () => true,
    logger,
    autoStart: false,
  });
  assert.equal(updater.autoDownload, true);
  assert.equal(updater.autoInstallOnAppQuit, true);
  await controller.checkNow();
  assert.equal(state.status, 'available');
  assert.equal(state.version, '1.1.11');

  updater.emit('update-downloaded', { version: '1.1.11' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(dialogCalls.length, 1);
  assert.equal(dialogCalls[0].defaultId, 1);
  assert.equal(dialogCalls[0].buttons[1], '立即重启并安装');
  assert.equal(state.lastAction, 'restart');
  assert.equal(updater.quitCalls, 1);
  controller.dispose();
});

test('choosing later keeps the downloaded update for install-on-quit', async () => {
  const state = {};
  const updater = fakeUpdater();
  const dialog = { showMessageBox: async () => ({ response: 0 }) };
  const controller = setupAutoUpdater({
    app: { isPackaged: true, getLocale: () => 'en-US' },
    autoUpdater: updater,
    dialog,
    clipboard: fakeClipboard(),
    state,
    isZh: () => false,
    logger,
    autoStart: true,
    firstCheckDelayMs: 60_000,
    checkIntervalMs: 60_000,
  });
  updater.emit('update-downloaded', { version: '1.1.11' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.lastAction, 'later');
  assert.equal(updater.quitCalls, undefined);
  assert.equal(updater.autoInstallOnAppQuit, true);
  controller.dispose();
});

test('updater errors are contained and leave the app usable', async () => {
  const state = {};
  const updater = fakeUpdater();
  updater.checkForUpdates = async () => { throw new Error('network unavailable'); };
  let dialogCalls = 0;
  const dialog = { showMessageBox: async () => { dialogCalls += 1; return { response: 0 }; } };
  const controller = setupAutoUpdater({
    app: { isPackaged: true },
    autoUpdater: updater,
    dialog,
    clipboard: fakeClipboard(),
    state,
    logger,
    autoStart: false,
  });
  assert.equal(await controller.checkNow(), null);
  assert.equal(state.status, 'error');
  assert.match(state.error, /network unavailable/);
  assert.equal(dialogCalls, 0, 'a failed update check alone must not show the QQ prompt');
  controller.dispose();
});

test('a known update that fails to download suggests the QQ group and copies its number', async () => {
  const state = {};
  const updater = fakeUpdater();
  updater.checkForUpdates = async () => {
    updater.emit('checking-for-update');
    updater.emit('update-available', { version: '1.1.12' });
    return { isUpdateAvailable: true };
  };
  const dialogCalls = [];
  const dialog = {
    showMessageBox: async (options) => {
      dialogCalls.push(options);
      return { response: 0 };
    },
  };
  const clipboard = fakeClipboard();
  const controller = setupAutoUpdater({
    app: { isPackaged: true },
    autoUpdater: updater,
    dialog,
    clipboard,
    state,
    isZh: () => true,
    logger,
    autoStart: false,
  });
  await controller.checkNow();
  updater.emit('error', new Error('net::ERR_CONNECTION_TIMED_OUT'));
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(state.status, 'download-failed');
  assert.match(state.error, /ERR_CONNECTION_TIMED_OUT/);
  assert.equal(dialogCalls.length, 2);
  assert.equal(dialogCalls[0].type, 'warning');
  assert.match(dialogCalls[0].message, /v1\.1\.12/);
  assert.match(dialogCalls[0].detail, /1140291527/);
  assert.doesNotMatch(dialogCalls[0].detail, /GitHub|不稳定/);
  assert.deepEqual(dialogCalls[0].buttons, ['复制 QQ 群号', '稍后']);
  assert.equal(clipboard.value, QQ_GROUP_NUMBER);
  assert.match(dialogCalls[1].message, /已复制到剪贴板/);
  assert.equal(state.lastAction, 'copy-qq');
  assert.equal(state.qqGroup, QQ_GROUP_NUMBER);

  updater.emit('error', new Error('duplicate error'));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(dialogCalls.length, 2, 'the same update failure should only prompt once');
  controller.dispose();
});
