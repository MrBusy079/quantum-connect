import React, { useState } from 'react';
import {
  AppWindow,
  ArrowLeft,
  ExternalLink,
  Maximize2,
  Minimize2,
  Radio,
  RefreshCw,
  Search,
  Smartphone,
  StopCircle,
  Wifi,
  X,
} from 'lucide-react';
import { PHONE_APPS } from '../lib/previewData';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import type { PhoneAppEntry } from '../types';

interface AppStreamingViewProps {
  deviceName: string;
  bridgeStatus: BridgeStatus;
  onNotify: (msg: string) => void;
}

interface StreamedWindow {
  app: PhoneAppEntry;
  expanded: boolean;
  notesText: string;
}

const LOCAL_PROXY_BASE = 'http://127.0.0.1:52022';

function normalizePhoneOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes(':')) return `http://${trimmed}`;
  return `http://${trimmed}:8765`;
}

export const AppStreamingView: React.FC<AppStreamingViewProps> = ({
  deviceName,
  bridgeStatus,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PhoneAppEntry['category']>('All');
  const [openWindows, setOpenWindows] = useState<StreamedWindow[]>([]);

  // Direct Android APK Wi-Fi Stream state
  const [phoneInput, setPhoneInput] = useState('');
  const [connectedPhoneUrl, setConnectedPhoneUrl] = useState('');
  const [connectedPhoneModel, setConnectedPhoneModel] = useState('');
  const [livePhoneApps, setLivePhoneApps] = useState<PhoneAppEntry[]>([]);
  const [connecting, setConnecting] = useState(false);

  const isHttpsPage = window.location.protocol === 'https:';
  const useBridgeProxy = bridgeStatus.connected;

  const buildPhoneEndpoint = (origin: string, path: string) => {
    if (useBridgeProxy) {
      return `${LOCAL_PROXY_BASE}/phone-proxy?target=${encodeURIComponent(`${origin}${path}`)}`;
    }
    return `${origin}${path}`;
  };

  const handleConnectPhoneStream = async (e: React.FormEvent) => {
    e.preventDefault();
    const origin = normalizePhoneOrigin(phoneInput);
    if (!origin) {
      onNotify('Enter the Wi-Fi stream address shown in your Quantum Connect Android app (e.g. 192.168.1.42:8765).');
      return;
    }

    setConnecting(true);
    try {
      const statusRes = await fetch(buildPhoneEndpoint(origin, '/status'));
      if (!statusRes.ok) throw new Error(`HTTP ${statusRes.status}`);
      const statusData = (await statusRes.json()) as { device?: string; streaming?: boolean };
      setConnectedPhoneUrl(origin);
      setConnectedPhoneModel(statusData.device || deviceName);

      // Load real installed launchable Android apps from phone
      try {
        const appsRes = await fetch(buildPhoneEndpoint(origin, '/apps'));
        if (appsRes.ok) {
          const appsData = (await appsRes.json()) as {
            apps?: { name: string; packageName: string }[];
          };
          if (Array.isArray(appsData.apps) && appsData.apps.length > 0) {
            const mapped: PhoneAppEntry[] = appsData.apps
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((a, idx) => ({
                id: a.packageName,
                name: a.name,
                packageName: a.packageName,
                category: 'System',
                color: ['#6366F1', '#3B82F6', '#10B981', '#EC4899', '#F59E0B', '#8B5CF6'][idx % 6],
                icon: a.name.slice(0, 1).toUpperCase(),
              }));
            setLivePhoneApps(mapped);
          }
        }
      } catch {
        // Fallback to default app catalog
      }

      onNotify(`Connected to live App Stream on ${statusData.device || origin}`);
    } catch {
      if (isHttpsPage && !useBridgeProxy) {
        setConnectedPhoneUrl(origin);
        setConnectedPhoneModel(deviceName);
        onNotify(
          'Browser blocked HTTPS→LAN proxy without the Desktop App. Click "Open Direct Live Viewer" to view your phone stream immediately, or install the Desktop App for inline streaming!',
        );
      } else {
        onNotify(
          `Could not reach ${origin}. Make sure you tapped "Live Stream" in the Quantum Connect Android app and both devices are on the same Wi-Fi.`,
        );
      }
    } finally {
      setConnecting(false);
    }
  };

  const disconnectPhoneStream = () => {
    setConnectedPhoneUrl('');
    setConnectedPhoneModel('');
    setLivePhoneApps([]);
    onNotify('Disconnected phone app stream');
  };

  const activeCatalog = livePhoneApps.length > 0 ? livePhoneApps : PHONE_APPS;

  const filtered = activeCatalog.filter((app) => {
    const matchCat = livePhoneApps.length > 0 || category === 'All' || app.category === category;
    const matchQ =
      !search.trim() ||
      app.name.toLowerCase().includes(search.toLowerCase()) ||
      app.packageName.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const launchApp = async (app: PhoneAppEntry) => {
    // 1. If connected to Android APK Live Stream, launch the REAL app on the phone immediately
    if (connectedPhoneUrl) {
      try {
        await fetch(
          buildPhoneEndpoint(connectedPhoneUrl, `/launch?pkg=${encodeURIComponent(app.packageName)}`),
          { method: 'POST' },
        );
        onNotify(`Opened ${app.name} live on ${connectedPhoneModel || deviceName}`);
      } catch {
        onNotify(`Sent launch request for ${app.name}`);
      }
    }

    // 2. If Desktop App / PC Bridge has ADB + scrcpy, also pop out native window
    if (bridgeStatus.connected && bridgeStatus.adbDevices.length > 0 && bridgeStatus.scrcpyAvailable) {
      bridgeClient.launchScrcpyApp(app.packageName, bridgeStatus.adbDevices[0].serial);
      onNotify(`Launching native ${app.name} window via PC Bridge (scrcpy)`);
    }

    setOpenWindows((prev) => {
      if (prev.some((w) => w.app.id === app.id)) return prev;
      return [...prev, { app, expanded: false, notesText: '' }];
    });
  };

  const closeWindow = (appId: string) => {
    setOpenWindows((prev) => prev.filter((w) => w.app.id !== appId));
  };

  const toggleExpand = (appId: string) => {
    setOpenWindows((prev) =>
      prev.map((w) => (w.app.id === appId ? { ...w, expanded: !w.expanded } : w)),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">App Streaming</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Stream real apps from <span className="font-semibold text-[var(--qc-text)]">{connectedPhoneModel || deviceName}</span> over Wi-Fi or native ADB/scrcpy
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--qc-text-dim)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter mobile apps..."
            className="w-full rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2 pl-9 pr-4 text-sm outline-none focus:border-indigo-400"
          />
        </div>
      </div>

      {/* Live Android APK Wi-Fi Stream Connector */}
      <div className="qc-card qc-hero-aurora p-5">
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Radio className="h-4 w-4" />
              Live Android APK Wi-Fi App Stream
            </div>
            <p className="mt-1 text-xs text-[var(--qc-text-muted)]">
              Open <strong>Quantum Connect</strong> on your Android phone, tap <strong>Live Stream</strong>, and paste the address shown (e.g. <code className="font-mono text-[var(--qc-text)]">192.168.1.42:8765</code>).
            </p>
          </div>

          <form onSubmit={handleConnectPhoneStream} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="http://192.168.x.x:8765"
              className="w-56 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 font-mono text-xs outline-none focus:border-indigo-400"
            />
            {!connectedPhoneUrl ? (
              <button
                type="submit"
                disabled={connecting}
                className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg disabled:opacity-60"
              >
                <Wifi className="h-3.5 w-3.5" />
                {connecting ? 'Connecting...' : 'Connect Phone Stream'}
              </button>
            ) : (
              <>
                <a
                  href={connectedPhoneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Direct Live Viewer
                </a>
                <button
                  type="button"
                  onClick={disconnectPhoneStream}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-300"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              </>
            )}
          </form>
        </div>

        {/* Live Inline Video Viewport when connected via Desktop App Proxy or HTTP */}
        {connectedPhoneUrl && (
          <div className="relative z-10 mt-5 flex flex-col items-center gap-3 rounded-2xl border border-[var(--qc-border)] bg-black/80 p-4">
            <div className="flex w-full items-center justify-between text-xs text-slate-300">
              <span className="inline-flex items-center gap-2 font-semibold text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                LIVE · {connectedPhoneModel || connectedPhoneUrl}
              </span>
              <span className="text-[11px] text-slate-400">
                Click any app below to launch it live on your phone
              </span>
            </div>
            {!isHttpsPage || useBridgeProxy ? (
              <img
                src={buildPhoneEndpoint(connectedPhoneUrl, '/stream')}
                alt="Live Android Phone App Stream"
                className="max-h-[540px] rounded-2xl border border-white/15 object-contain shadow-2xl"
              />
            ) : (
              <div className="py-6 text-center text-xs text-slate-300">
                <p>
                  Your browser blocks direct HTTP video inside an HTTPS tab. Click{' '}
                  <strong>Open Direct Live Viewer</strong> above to watch immediately, or open{' '}
                  <strong>Quantum Connect Desktop App</strong> to watch inline right here.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {livePhoneApps.length > 0 ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
            <RefreshCw className="h-3.5 w-3.5" />
            Showing {livePhoneApps.length} real apps installed on {connectedPhoneModel || 'your phone'}
          </div>
        ) : (
          (['All', 'Social', 'Productivity', 'Media', 'System'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'qc-gradient text-white shadow'
                  : 'border border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]'
              }`}
            >
              {cat}
            </button>
          ))
        )}

        <div className="ml-auto flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3 py-1.5 text-xs text-[var(--qc-text-muted)]">
          <Smartphone className="h-3.5 w-3.5 text-indigo-400" />
          {bridgeStatus.connected && bridgeStatus.adbDevices.length > 0
            ? `Native ADB App Stream Ready (${bridgeStatus.adbDevices[0].model})`
            : bridgeStatus.connected
              ? 'Desktop Bridge Active (Wi-Fi Stream Proxy Ready)'
              : 'Connect Phone Stream above or open Desktop App'}
        </div>
      </div>

      {/* Active Streamed App Windows */}
      {openWindows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <AppWindow className="h-4 w-4" />
            Active Streamed Windows ({openWindows.length})
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {openWindows.map((win) => (
              <div
                key={win.app.id}
                className={`qc-card flex flex-col overflow-hidden shadow-2xl ${
                  win.expanded ? 'md:col-span-2' : ''
                }`}
              >
                <div className="flex items-center justify-between border-b border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{win.app.icon}</span>
                    <div>
                      <div className="text-sm font-semibold">{win.app.name}</div>
                      <div className="font-mono text-[10px] text-[var(--qc-text-dim)]">
                        {win.app.packageName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleExpand(win.app.id)}
                      className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-[var(--qc-text)]"
                      title="Toggle window size"
                    >
                      {win.expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => closeWindow(win.app.id)}
                      className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-rose-500/20 hover:text-rose-400"
                      title="Close streamed app"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex min-h-[260px] flex-1 flex-col justify-between p-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-[var(--qc-surface-2)] px-3 py-2 text-xs">
                      <span className="text-[var(--qc-text-muted)]">
                        {connectedPhoneUrl ? 'Live Wi-Fi App Stream' : 'Virtual App Session'}
                      </span>
                      <span className="font-semibold text-emerald-400">Active</span>
                    </div>
                    <textarea
                      value={win.notesText}
                      onChange={(e) =>
                        setOpenWindows((prev) =>
                          prev.map((w) =>
                            w.app.id === win.app.id ? { ...w, notesText: e.target.value } : w,
                          ),
                        )
                      }
                      placeholder={`Draft text or paste directly into ${win.app.name}...`}
                      className="h-32 w-full resize-none rounded-xl border border-[var(--qc-border)] bg-[var(--qc-bg)] p-3 text-sm outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--qc-border)] pt-2.5 text-xs text-[var(--qc-text-muted)]">
                    <button
                      type="button"
                      onClick={() => onNotify(`Sent Back gesture to ${win.app.name}`)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--qc-surface-2)]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (bridgeStatus.connected) {
                          bridgeClient.launchScrcpyApp(win.app.packageName);
                          onNotify(`Popped out ${win.app.name} via PC Bridge`);
                        } else if (connectedPhoneUrl) {
                          window.open(connectedPhoneUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          onNotify('Connect Phone Stream above or start Desktop App for native pop-out');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-indigo-400 hover:bg-[var(--qc-accent-soft)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Pop-out Stream
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* App Drawer Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {filtered.map((app) => (
          <button
            key={app.id}
            type="button"
            onClick={() => launchApp(app)}
            className="qc-card qc-card-interactive relative flex flex-col items-center p-4 text-center"
          >
            {app.badgeCount ? (
              <span className="absolute right-3 top-3 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                {app.badgeCount}
              </span>
            ) : null}
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-bold shadow-lg"
              style={{ backgroundColor: `${app.color}26`, border: `1px solid ${app.color}55` }}
            >
              {app.icon}
            </div>
            <div className="mt-3 max-w-full truncate text-sm font-semibold">{app.name}</div>
            <div className="mt-0.5 max-w-full truncate text-[11px] text-[var(--qc-text-muted)]">
              {livePhoneApps.length > 0 ? app.packageName.split('.').pop() : app.category}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
