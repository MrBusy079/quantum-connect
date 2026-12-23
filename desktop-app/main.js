const path = require('node:path');
const {
  app,
  BrowserWindow,
  clipboard,
  Menu,
  nativeImage,
  session,
  shell,
  Tray,
} = require('electron');
const { startEmbeddedBridge, lockWorkstation } = require('./bridge');

const QUANTUM_HUB_URL =
  process.env.QUANTUM_HUB_URL || 'https://quantum-connect-744513474436.us-east1.run.app';

let mainWindow = null;
let tray = null;
let bridgeHandle = null;
let isQuitting = false;

const AUTH_HOSTS = [
  'accounts.google.com',
  'eloquent-mechanism-l3zd3.firebaseapp.com',
  'quantum-connect-744513474436.us-east1.run.app',
  'quantum-connect-ffltloeq5a-ue.a.run.app',
];

function isAllowedPopup(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return AUTH_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'Quantum Connect',
    backgroundColor: '#0B0D14',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          backgroundColor: '#0B0D14',
          autoHideMenuBar: true,
        },
      };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.loadURL(QUANTUM_HUB_URL).catch(() => {
    mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(`
        <!doctype html>
        <html>
          <body style="margin:0;background:#0B0D14;color:#F3F6FF;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;">
            <div style="max-width:440px;padding:32px;background:#171B2A;border-radius:24px;border:1px solid rgba(255,255,255,0.1);">
              <h1 style="margin:0 0 12px;">Quantum Connect</h1>
              <p style="color:#98A2BD;font-size:14px;">Unable to reach ${QUANTUM_HUB_URL}. Check your internet connection and click Retry.</p>
              <button onclick="location.href='${QUANTUM_HUB_URL}'" style="margin-top:16px;padding:10px 24px;border:0;border-radius:999px;background:#6366F1;color:#fff;font-weight:600;cursor:pointer;">Retry Connection</button>
            </div>
          </body>
        </html>
      `)}`,
    );
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const img = nativeImage.createFromPath(iconPath).resize({ width: 20, height: 20 });
  tray = new Tray(img);
  tray.setToolTip('Quantum Connect — Running with Local PC Bridge');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Quantum Connect',
      click: () => {
        if (!mainWindow) createWindow();
        mainWindow.show();
        mainWindow.focus();
      },
    },
    {
      label: 'Lock This PC',
      click: () => lockWorkstation(),
    },
    { type: 'separator' },
    {
      label: 'Quit Quantum Connect',
      click: () => {
        isQuitting = true;
        bridgeHandle?.stop();
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = [
      'media',
      'display-capture',
      'clipboard-read',
      'clipboard-sanitized-write',
      'notifications',
      'fullscreen',
    ];
    callback(allowed.includes(permission));
  });

  bridgeHandle = await startEmbeddedBridge({ electronClipboard: clipboard });
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  bridgeHandle?.stop();
});
