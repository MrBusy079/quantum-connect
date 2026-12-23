export interface BridgeAdbDevice {
  serial: string;
  model: string;
  state: string;
  transport: 'usb' | 'wifi';
}

export interface BridgeLocalFile {
  name: string;
  path: string;
  isDir: boolean;
  sizeBytes: number;
  modifiedAt: string;
}

export interface BridgeStatus {
  connected: boolean;
  url: string;
  hostname?: string;
  platform?: string;
  adbAvailable?: boolean;
  scrcpyAvailable?: boolean;
  adbDevices: BridgeAdbDevice[];
  sharedFolder?: string;
  lastError?: string;
}

type BridgeListener = (status: BridgeStatus, event?: Record<string, unknown>) => void;

class QuantumBridgeClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<BridgeListener>();
  private status: BridgeStatus = {
    connected: false,
    url: 'ws://127.0.0.1:52021',
    adbDevices: [],
  };

  getStatus(): BridgeStatus {
    return this.status;
  }

  subscribe(listener: BridgeListener): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event?: Record<string, unknown>) {
    for (const fn of this.listeners) {
      fn({ ...this.status }, event);
    }
  }

  connect(url = 'ws://127.0.0.1:52021') {
    this.disconnect();
    this.status = { ...this.status, url, lastError: undefined };

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.status = { ...this.status, connected: true, lastError: undefined };
        this.send({ type: 'hello' });
        this.send({ type: 'adb_list' });
        this.emit({ type: 'connected' });
      };

      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(String(msg.data)) as Record<string, unknown>;
          if (data.type === 'hello_ack') {
            this.status = {
              ...this.status,
              hostname: String(data.hostname ?? 'Local PC'),
              platform: String(data.platform ?? 'unknown'),
              adbAvailable: Boolean(data.adbAvailable),
              scrcpyAvailable: Boolean(data.scrcpyAvailable),
              sharedFolder: String(data.sharedFolder ?? ''),
            };
          } else if (data.type === 'adb_devices' && Array.isArray(data.devices)) {
            this.status = {
              ...this.status,
              adbDevices: data.devices as BridgeAdbDevice[],
            };
          }
          this.emit(data);
        } catch {
          // Ignore malformed bridge frames
        }
      };

      ws.onerror = () => {
        this.status = {
          ...this.status,
          connected: false,
          lastError: 'Bridge not running on this machine yet. Start pc-bridge to unlock native OS features.',
        };
        this.emit();
      };

      ws.onclose = () => {
        this.status = { ...this.status, connected: false };
        this.ws = null;
        this.emit({ type: 'disconnected' });
      };
    } catch {
      this.status = {
        ...this.status,
        connected: false,
        lastError: 'Browser blocked local bridge socket. Run Quantum Connect over localhost or enable local bridge access.',
      };
      this.emit();
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.status = { ...this.status, connected: false };
    this.emit();
  }

  send(payload: Record<string, unknown>): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  setOsClipboard(text: string): boolean {
    return this.send({ type: 'clipboard_set', text });
  }

  requestOsClipboard(): boolean {
    return this.send({ type: 'clipboard_get' });
  }

  launchScrcpyMirror(serial?: string): boolean {
    return this.send({ type: 'scrcpy_mirror', serial });
  }

  launchScrcpyApp(packageName: string, serial?: string): boolean {
    return this.send({ type: 'scrcpy_app', packageName, serial });
  }

  sendCrossControlEvent(x: number, y: number, action: 'move' | 'click' | 'key', key?: string): boolean {
    return this.send({ type: 'cross_control', x, y, action, key });
  }

  lockPc(): boolean {
    return this.send({ type: 'lock_pc' });
  }

  listLocalFiles(subpath = ''): boolean {
    return this.send({ type: 'files_list', subpath });
  }
}

export const bridgeClient = new QuantumBridgeClient();
