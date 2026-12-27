import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createWorldstateClient } from './worldstate-client.mjs';
import {
  fetchRivenTradePresetPage,
  fetchRivenTradeText,
} from './riven-trade-client.mjs';
import { setupAutoUpdater } from './update-controller.mjs';

const require = createRequire(import.meta.url);
const electron = require('electron');
const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, protocol, session, shell } = electron;
const { autoUpdater } = require('electron-updater');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.join(__dirname, '..');
const RENDERER_ROOT = path.join(APP_ROOT, 'docs');
const APP_SCHEME = 'wfnexus';
const APP_ORIGIN = `${APP_SCHEME}://app`;

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.gif': 'image/gif',
  '.gz': 'application/gzip',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true,
    },
  },
]);

const blockedRendererRequests = [];
const openedExternalLinks = [];
const diagnostics = {
  lastWorldstateSource: null,
  lastWorldstateFallbackReason: null,
  lastWorldstateAt: null,
};
const updaterState = {};

function configuredRenderBase() {
  return process.env.WF_NEXUS_RENDER_API_BASE || 'https://warframe-nexus-zjm.onrender.com';
}

function mimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

async function serveAppResource(request) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (url.hostname !== 'app') return new Response('Not found', { status: 404 });

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!pathname || pathname === '/') pathname = '/index.html';
  if (pathname.endsWith('/')) pathname += 'index.html';

  const root = path.resolve(RENDERER_ROOT);
  const target = path.resolve(root, `.${pathname}`);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
    return new Response('Forbidden', { status: 403 });
  }

  try {
    const fileStat = await stat(target);
    if (!fileStat.isFile()) return new Response('Not found', { status: 404 });
    const body = await readFile(target);
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': mimeType(target),
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function blockRendererNetwork() {
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*'] },
    (details, callback) => {
      blockedRendererRequests.push(details.url);
      if (blockedRendererRequests.length > 100) blockedRendererRequests.shift();
      console.warn(`[desktop] Blocked unexpected renderer network request: ${details.url}`);
      callback({ cancel: true });
    },
  );
  session.defaultSession.setSpellCheckerEnabled?.(false);
}

function allowedExternalUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') {
      return url.href;
    }
  } catch {
    // Ignore malformed URLs.
  }
  return null;
}

function openExternalUrl(value) {
  const url = allowedExternalUrl(value);
  if (!url) return false;
  openedExternalLinks.push(url);
  if (openedExternalLinks.length > 50) openedExternalLinks.shift();
  void shell.openExternal(url).catch((error) => {
    console.warn(`[desktop] Could not open external URL ${url}: ${error.message}`);
  });
  return true;
}

function registerIpc() {
  const worldstateClient = createWorldstateClient({ renderApiBase: configuredRenderBase() });

  ipcMain.handle('wf-nexus:worldstate', async (_event, options = {}) => {
    const result = await worldstateClient.fetchWorldstate({
      lang: options?.lang === 'en' ? 'en' : 'zh',
      region: options?.region === 'cn' ? 'cn' : 'global',
      fresh: Boolean(options?.fresh),
    });
    diagnostics.lastWorldstateSource = result.meta?.desktopSource || null;
    diagnostics.lastWorldstateFallbackReason = result.meta?.fallbackReason || null;
    diagnostics.lastWorldstateAt = new Date().toISOString();
    return result;
  });

  ipcMain.handle('wf-nexus:riven-trade', async () => {
    return fetchRivenTradeText();
  });

  ipcMain.handle('wf-nexus:riven-trade-preset', async (_event, options = {}) => {
    const preset = Number.parseInt(options?.preset, 10);
    if (!Number.isInteger(preset) || preset < 1) {
      throw new Error('Invalid Riven trade preset');
    }
    const lang = options?.lang === 'en' ? 'en' : 'zh';
    const offset = Math.max(0, Number.parseInt(options?.offset, 10) || 0);
    const limit = Math.min(100, Math.max(1, Number.parseInt(options?.limit, 10) || 100));
    return fetchRivenTradePresetPage({
      preset,
      lang,
      offset,
      limit,
      renderApiBase: configuredRenderBase(),
    });
  });

  ipcMain.handle('wf-nexus:weapon-stores', async () => worldstateClient.fetchWeaponStores());

  ipcMain.handle('wf-nexus:diagnostics', async () => ({
    source: diagnostics.lastWorldstateSource,
    fallbackReason: diagnostics.lastWorldstateFallbackReason,
    at: diagnostics.lastWorldstateAt,
    blockedRendererRequests: [...blockedRendererRequests],
    openedExternalLinks: [...openedExternalLinks],
    updater: { ...updaterState },
    appVersion: app.getVersion(),
    packaged: app.isPackaged,
  }));

  return worldstateClient;
}

async function createWindow(client) {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 650,
    show: false,
    title: 'Warframe Nexus',
    backgroundColor: '#0f141a',
    icon: path.join(RENDERER_ROOT, 'assets', 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternalUrl(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${APP_ORIGIN}/`)) return;
    event.preventDefault();
    openExternalUrl(url);
  });
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.webContents.on('will-redirect', (event, url) => {
    if (!url.startsWith(`${APP_ORIGIN}/`)) event.preventDefault();
  });

  void client;
  await win.loadURL(`${APP_ORIGIN}/index.html`);
  return win;
}

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
} else {
  app.setAppUserModelId('com.warframe.nexus');
  app.setName('Warframe Nexus');

  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(async () => {
    await protocol.handle(APP_SCHEME, serveAppResource);
    blockRendererNetwork();
    const client = registerIpc();
    const updater = setupAutoUpdater({
      app,
      autoUpdater,
      dialog,
      clipboard,
      state: updaterState,
      isZh: () => /^zh/i.test(app.getLocale() || ''),
    });
    app.on('before-quit', () => {
      client.dispose?.();
      updater.dispose();
    });
    Menu.setApplicationMenu(null);
    await createWindow(client);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow(client);
    });
  }).catch((error) => {
    console.error('Failed to start Warframe Nexus desktop:', error);
    app.exit(1);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
