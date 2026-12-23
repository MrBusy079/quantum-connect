import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { WebSocketServer } from 'ws';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.QC_BRIDGE_PORT || 52021);
const HOST = '127.0.0.1';
const SHARED_DIR = path.resolve(process.env.QC_SHARED_DIR || os.homedir());
const PACKAGE_REGEX = /^[a-zA-Z0-9._]+$/;
const SERIAL_REGEX = /^[a-zA-Z0-9._:-]+$/;

async function commandExists(cmd) {
  const finder = process.platform === 'win32' ? 'where' : 'which';
  try {
    await execFileAsync(finder, [cmd]);
    return true;
  } catch {
    return false;
  }
}

async function readOsClipboard() {
  try {
    if (process.platform === 'darwin') {
      const { stdout } = await execFileAsync('pbpaste');
      return stdout;
    }
    if (process.platform === 'win32') {
      const { stdout } = await execFileAsync('powershell', [
        '-NoProfile',
        '-Command',
        'Get-Clipboard -Raw',
      ]);
      return stdout;
    }
    try {
      const { stdout } = await execFileAsync('wl-paste', ['--no-newline']);
      return stdout;
    } catch {
      const { stdout } = await execFileAsync('xclip', ['-o', '-selection', 'clipboard']);
      return stdout;
    }
  } catch {
    return null;
  }
}

async function writeOsClipboard(text) {
  const value = String(text ?? '');
  try {
    if (process.platform === 'darwin') {
      const child = spawn('pbcopy');
      child.stdin.end(value);
      return true;
    }
    if (process.platform === 'win32') {
      const child = spawn('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value $input']);
      child.stdin.end(value);
      return true;
    }
    const tool = (await commandExists('wl-copy')) ? 'wl-copy' : 'xclip';
    const args = tool === 'wl-copy' ? [] : ['-selection', 'clipboard'];
    const child = spawn(tool, args);
    child.stdin.end(value);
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

async function startBridge() {
  const [adbAvailable, scrcpyAvailable] = await Promise.all([
    commandExists('adb'),
    commandExists('scrcpy'),
  ]);

  const wss = new WebSocketServer({ host: HOST, port: PORT });
  let lastClipboard = (await readOsClipboard()) ?? '';

  console.log(`Quantum Connect PC Bridge listening on ws://${HOST}:${PORT}`);
  console.log(`Shared folder: ${SHARED_DIR}`);
  console.log(`ADB: ${adbAvailable ? 'available' : 'not found'} | scrcpy: ${scrcpyAvailable ? 'available' : 'not found'}`);

  const broadcast = (payload) => {
    const encoded = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(encoded);
      }
    }
  };

  // Poll OS clipboard for two-way sync
  setInterval(async () => {
    if (wss.clients.size === 0) return;
    const current = await readOsClipboard();
    if (typeof current === 'string' && current.trim() && current !== lastClipboard) {
      lastClipboard = current;
      broadcast({ type: 'clipboard_changed', text: current.slice(0, 50000) });
    }
  }, 1500);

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
        const text = await readOsClipboard();
        send({ type: 'clipboard_changed', text: text ?? '' });
      } else if (msg.type === 'clipboard_set' && typeof msg.text === 'string') {
        lastClipboard = msg.text;
        const ok = await writeOsClipboard(msg.text);
        send({ type: 'clipboard_set_ack', ok });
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
}

startBridge().catch((err) => {
  console.error('Failed to start Quantum Connect PC Bridge:', err);
  process.exit(1);
});
