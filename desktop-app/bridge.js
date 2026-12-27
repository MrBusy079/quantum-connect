const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { WebSocketServer } = require('ws');

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.QC_BRIDGE_PORT || 52021);
const PROXY_PORT = Number(process.env.QC_PROXY_PORT || 52022);
const HOST = '127.0.0.1';
const SHARED_DIR = path.resolve(process.env.QC_SHARED_DIR || os.homedir());
const PACKAGE_REGEX = /^[a-zA-Z0-9._]+$/;
const SERIAL_REGEX = /^[a-zA-Z0-9._:-]+$/;

function isPrivateLanHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

function startPhoneProxyServer() {
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const reqUrl = new URL(req.url, `http://${HOST}:${PROXY_PORT}`);
      if (reqUrl.pathname !== '/phone-proxy') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const targetStr = reqUrl.searchParams.get('target') || '';
      const targetUrl = new URL(targetStr);
      if (targetUrl.protocol !== 'http:' || !isPrivateLanHost(targetUrl.hostname)) {
        res.writeHead(403);
        res.end('Only local LAN http phone streams are allowed');
        return;
      }

      const upstream = http.request(
        targetUrl,
        { method: req.method === 'POST' ? 'POST' : 'GET' },
        (upRes) => {
          res.writeHead(upRes.statusCode || 200, {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': upRes.headers['content-type'] || 'application/octet-stream',
            'Cache-Control': 'no-cache',
          });
          upRes.pipe(res);
        },
      );
      upstream.on('error', () => {
        if (!res.headersSent) res.writeHead(502);
        res.end('Unable to reach phone stream');
      });
      req.on('close', () => upstream.destroy());
      upstream.end();
    } catch {
      res.writeHead(400);
      res.end('Invalid target URL');
    }
  });
  server.on('error', () => {});
  server.listen(PROXY_PORT, HOST);
  return server;
}

async function commandExists(cmd) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  try {
    await execFileAsync(finder, [cmd]);
    return true;
  } catch {
    return false;
  }
}

async function listAdbDevices() {
  try {
    const { stdout } = await execFileAsync('adb', ['devices', '-l']);
    const lines = stdout.split(/\r?\n/).slice(1).filter((l) => l.trim().length > 0);
    return lines
      .map((line) => {
        const parts = line.trim().split(/\s+/);
        if (parts.length < 2) return null;
        const serial = parts[0];
        const state = parts[1];
        const modelToken = parts.find((p) => p.startsWith('model:'));
        const model = modelToken ? modelToken.replace('model:', '').replace(/_/g, ' ') : serial;
        const transport = serial.includes(':') ? 'wifi' : 'usb';
        return { serial, model, state, transport };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function safeResolveSharedPath(subpath = '') {
  const cleaned = String(subpath || '').replace(/^\/+/, '');
  const resolved = path.resolve(SHARED_DIR, cleaned);
  if (resolved !== SHARED_DIR && !resolved.startsWith(SHARED_DIR + path.sep)) {
    throw new Error('Path outside shared directory');
  }
  return resolved;
}

async function listSharedDirectory(subpath = '') {
  const targetDir = safeResolveSharedPath(subpath);
  const dirents = await fs.readdir(targetDir, { withFileTypes: true });
  const entries = [];
  for (const d of dirents) {
    if (d.name.startsWith('.')) continue;
    const full = path.join(targetDir, d.name);
    try {
      const stat = await fs.stat(full);
      const relPath = path.relative(SHARED_DIR, full).split(path.sep).join('/');
      entries.push({
        name: d.name,
        path: relPath,
        isDir: d.isDirectory(),
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
      });
    } catch {
      // Skip unreadable entries
    }
  }
  entries.sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
  return entries.slice(0, 200);
}

function lockWorkstation() {
  if (process.platform === 'win32') {
    spawn('rundll32.exe', ['user32.dll,LockWorkStation'], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('pmset', ['displaysleepnow'], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('loginctl', ['lock-session'], { detached: true, stdio: 'ignore' }).unref();
  }
}

async function startEmbeddedBridge({ electronClipboard }) {
  const [adbAvailable, scrcpyAvailable] = await Promise.all([
    commandExists('adb'),
    commandExists('scrcpy'),
  ]);

  const proxyServer = startPhoneProxyServer();

  let wss;
  try {
    wss = new WebSocketServer({ host: HOST, port: PORT });
  } catch (err) {
    console.warn('Quantum Connect embedded bridge port busy, skipping duplicate bind:', err.message);
    return {
      stop: () => {
        proxyServer.close();
      },
      lockWorkstation,
    };
  }

  let lastClipboard = electronClipboard ? electronClipboard.readText() : '';

  const broadcast = (payload) => {
    const encoded = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(encoded);
      }
    }
  };

  const clipInterval = setInterval(() => {
    if (!electronClipboard || wss.clients.size === 0) return;
    try {
      const current = electronClipboard.readText();
      if (current && current.trim() && current !== lastClipboard) {
        lastClipboard = current;
        broadcast({ type: 'clipboard_changed', text: current.slice(0, 50000) });
      }
    } catch {
      // ignore clipboard polling errors
    }
  }, 1200);

  wss.on('connection', (ws) => {
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj));
    };

    ws.on('message', async (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      if (msg.type === 'hello') {
        send({
          type: 'hello_ack',
          hostname: os.hostname(),
          platform: `${process.platform} (${os.arch()})`,
          adbAvailable,
          scrcpyAvailable,
          sharedFolder: SHARED_DIR,
        });
      } else if (msg.type === 'adb_list') {
        const devices = adbAvailable ? await listAdbDevices() : [];
        send({ type: 'adb_devices', devices });
      } else if (msg.type === 'clipboard_get') {
        const text = electronClipboard ? electronClipboard.readText() : '';
        send({ type: 'clipboard_changed', text });
      } else if (msg.type === 'clipboard_set' && typeof msg.text === 'string') {
        lastClipboard = msg.text;
        if (electronClipboard) {
          electronClipboard.writeText(msg.text);
        }
        send({ type: 'clipboard_set_ack', ok: true });
      } else if (msg.type === 'files_list') {
        try {
          const subpath = typeof msg.subpath === 'string' ? msg.subpath : '';
          const entries = await listSharedDirectory(subpath);
          send({ type: 'files_list_result', subpath, entries });
        } catch (err) {
          send({ type: 'error', message: err instanceof Error ? err.message : 'Unable to list folder' });
        }
      } else if (msg.type === 'scrcpy_mirror' && scrcpyAvailable) {
        const args = ['--window-title', 'Quantum Connect Mirror', '--max-fps', '60'];
        if (typeof msg.serial === 'string' && SERIAL_REGEX.test(msg.serial)) {
          args.unshift('-s', msg.serial);
        }
        spawn('scrcpy', args, { detached: true, stdio: 'ignore' }).unref();
        send({ type: 'scrcpy_started', mode: 'mirror' });
      } else if (
        msg.type === 'scrcpy_app' &&
        scrcpyAvailable &&
        typeof msg.packageName === 'string' &&
        PACKAGE_REGEX.test(msg.packageName)
      ) {
        const args = [
          '--new-display=1080x1920',
          `--start-app=${msg.packageName}`,
          '--window-title',
          `Quantum App: ${msg.packageName}`,
        ];
        if (typeof msg.serial === 'string' && SERIAL_REGEX.test(msg.serial)) {
          args.unshift('-s', msg.serial);
        }
        spawn('scrcpy', args, { detached: true, stdio: 'ignore' }).unref();
        send({ type: 'scrcpy_started', mode: 'app', packageName: msg.packageName });
      } else if (msg.type === 'cross_control' && adbAvailable) {
        if (msg.action === 'key' && typeof msg.key === 'string') {
          const escaped = msg.key.replace(/\s+/g, '%s').replace(/['"`$\\;&|<>()]/g, '');
          if (escaped) {
            spawn('adb', ['shell', 'input', 'text', escaped], { stdio: 'ignore' });
          }
        }
      } else if (msg.type === 'lock_pc') {
        lockWorkstation();
        send({ type: 'lock_pc_ack', ok: true });
      }
    });
  });

  return {
    stop: () => {
      clearInterval(clipInterval);
      proxyServer.close();
      wss.close();
    },
    lockWorkstation,
  };
}

module.exports = { startEmbeddedBridge, lockWorkstation };
