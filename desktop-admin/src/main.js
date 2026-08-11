const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULT_SERVER_URL = process.env.HOSTEL_REGISTRY_URL || 'http://localhost:3000';
let mainWindow;
let configWindow;

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function normalizeServerUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  const parsed = new URL(raw);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Use an http or https system URL.');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}

function readConfig() {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
    return { serverUrl: normalizeServerUrl(parsed.serverUrl || DEFAULT_SERVER_URL) };
  } catch {
    return { serverUrl: normalizeServerUrl(DEFAULT_SERVER_URL) };
  }
}

function writeConfig(config) {
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(config, null, 2));
}

function adminDesktopUrl() {
  const { serverUrl } = readConfig();
  const url = new URL(serverUrl);
  url.searchParams.set('adminDesktop', '1');
  return url.toString();
}

function sameOrigin(targetUrl) {
  try {
    return new URL(targetUrl).origin === new URL(readConfig().serverUrl).origin;
  } catch {
    return false;
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 700,
    title: 'Hostel Registry Admin',
    backgroundColor: '#1C2B39',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  mainWindow.webContents.setUserAgent(`${mainWindow.webContents.getUserAgent()} HostelRegistryAdminDesktop/1.0`);

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!sameOrigin(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (sameOrigin(url)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(adminDesktopUrl());
}

function createConfigWindow() {
  if (configWindow) {
    configWindow.focus();
    return;
  }

  configWindow = new BrowserWindow({
    width: 520,
    height: 360,
    resizable: false,
    title: 'Configure Hostel Registry Server',
    parent: mainWindow,
    modal: true,
    backgroundColor: '#1C2B39',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  configWindow.loadFile(path.join(__dirname, 'server-config.html'));
  configWindow.on('closed', () => {
    configWindow = null;
  });
}

function buildMenu() {
  return Menu.buildFromTemplate([
    {
      label: 'Hostel Registry',
      submenu: [
        { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.loadURL(adminDesktopUrl()) },
        { label: 'Configure System URL', click: createConfigWindow },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
  ]);
}

ipcMain.handle('server-config:get', () => readConfig());
ipcMain.handle('server-config:save', (_event, value) => {
  const serverUrl = normalizeServerUrl(value);
  writeConfig({ serverUrl });
  mainWindow?.loadURL(adminDesktopUrl());
  configWindow?.close();
  return readConfig();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(buildMenu());
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
