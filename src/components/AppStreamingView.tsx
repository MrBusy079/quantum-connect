import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  Home,
  Laptop,
  MonitorUp,
  Radio,
  RefreshCw,
  Search,
  Smartphone,
  StopCircle,
  Wifi,
} from 'lucide-react';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import { detectCurrentDeviceInfo } from '../lib/previewData';
import { useWebRtcStream } from '../hooks/useWebRtcStream';
import type { RtcSession } from '../types';

interface QuantumAndroidBridge {
  isAndroidApp?: () => boolean;
  getDeviceModel?: () => string;
  isHosting?: () => boolean;
  getHostStreamUrl?: () => string;
  startHostStream?: () => void;
  stopHostStream?: () => void;
}

interface RemoteAndroidApp {
  name: string;
  packageName: string;
}

interface AppStreamingViewProps {
  deviceName: string;
  rtcSessions: RtcSession[];
  bridgeStatus: BridgeStatus;
  onEnsureAuth: () => Promise<unknown>;
  onPublishLanHost: (lanUrl: string, hostDeviceId: string, hostDeviceName: string) => Promise<string | null>;
  onEndRtcSession: (sessionId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const LOCAL_PROXY_BASE = 'http://127.0.0.1:52022';

function getAndroidBridge(): QuantumAndroidBridge | undefined {
  return (window as unknown as { quantumAndroid?: QuantumAndroidBridge }).quantumAndroid;
}

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes(':')) return `http://${trimmed}`;
  return `http://${trimmed}:8765`;
}

function parseLanStreamOffer(offerSdp: string): string | null {
  if (!offerSdp) return null;
  try {
    const parsed = JSON.parse(offerSdp) as { type?: string; lanUrl?: string };
    if (parsed.type === 'lan-app-stream' && typeof parsed.lanUrl === 'string' && parsed.lanUrl) {
      return parsed.lanUrl;
    }
  } catch {
    // WebRTC SDP JSON
  }
  return null;
}

export const AppStreamingView: React.FC<AppStreamingViewProps> = ({
  rtcSessions,
  bridgeStatus,
  onEnsureAuth,
  onPublishLanHost,
  onEndRtcSession,
  onNotify,
}) => {
  const androidBridge = getAndroidBridge();
  const isAndroidApk = Boolean(androidBridge?.isAndroidApp?.());
  const detectedInfo = useMemo(() => detectCurrentDeviceInfo(), []);
  const thisDeviceName =
    (isAndroidApk && androidBridge?.getDeviceModel?.()) || detectedInfo.name;

  // Stable per-tab device instance ID so a device never lists its own hosted stream as a remote target
  const instanceIdRef = useRef<string>(
    `dev-${Math.random().toString(36).slice(2, 10)}`,
  );

  // Explicit Role: 'receive' (pull apps FROM another device onto THIS screen) vs 'host' (share THIS device's apps to another screen)
  const [roleTab, setRoleTab] = useState<'receive' | 'host'>('receive');

  // Host state (when THIS device is sharing its own apps)
  const [thisHostUrl, setThisHostUrl] = useState<string>(() =>
    isAndroidApk && androidBridge?.isHosting?.() ? androidBridge.getHostStreamUrl?.() || '' : '',
  );
  const [publishedLanSessionId, setPublishedLanSessionId] = useState<string | null>(null);

  // Receiver state (streaming FROM a remote source device ONTO this device)
  const [remoteInput, setRemoteInput] = useState('');
  const [remoteSourceUrl, setRemoteSourceUrl] = useState('');
  const [remoteSourceName, setRemoteSourceName] = useState('');
  const [remoteApps, setRemoteApps] = useState<RemoteAndroidApp[]>([]);
  const [activeAppName, setActiveAppName] = useState('');
  const [search, setSearch] = useState('');
  const [connecting, setConnecting] = useState(false);

  // WebRTC streaming (for PC -> Tablet/Phone or cross-network streaming)
  const rtc = useWebRtcStream();
  const rtcVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveRtcStream = rtc.remoteStream || rtc.localStream;

  useEffect(() => {
    if (rtcVideoRef.current) {
      rtcVideoRef.current.srcObject = liveRtcStream;
    }
  }, [liveRtcStream]);

  // Listen for native Android host state events from MainActivity.kt
  useEffect(() => {
    const handler = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ streaming?: boolean; streamUrl?: string; deviceModel?: string }>).detail;
      if (!detail) return;
      if (detail.streaming && detail.streamUrl) {
        setThisHostUrl(detail.streamUrl);
        setRoleTab('host');
        const id = await onPublishLanHost(
          detail.streamUrl,
          instanceIdRef.current,
          detail.deviceModel || thisDeviceName,
        );
        if (id) setPublishedLanSessionId(id);
      } else {
        setThisHostUrl('');
        if (publishedLanSessionId) {
          await onEndRtcSession(publishedLanSessionId);
          setPublishedLanSessionId(null);
        }
      }
    };
    window.addEventListener('quantum-android-host-state', handler);
    return () => window.removeEventListener('quantum-android-host-state', handler);
  }, [onEndRtcSession, onPublishLanHost, publishedLanSessionId, thisDeviceName]);

  // Android APK WebView allows MIXED_CONTENT_ALWAYS_ALLOW, and Desktop App runs local 127.0.0.1:52022 proxy
  const isHttpsPage = window.location.protocol === 'https:';
  const canRenderInlineLan = !isHttpsPage || bridgeStatus.connected || isAndroidApk;

  const buildRemoteEndpoint = (origin: string, path: string) => {
    if (bridgeStatus.connected) {
      return `${LOCAL_PROXY_BASE}/phone-proxy?target=${encodeURIComponent(`${origin}${path}`)}`;
    }
    return `${origin}${path}`;
  };

  // Discover OTHER devices hosting apps on the user's account (explicitly excluding THIS device!)
  const otherHostingSessions = useMemo(() => {
    return rtcSessions
      .filter((s) => s.kind === 'app_stream' && s.status !== 'ended')
      .filter((s) => s.hostDeviceId !== instanceIdRef.current)
      .filter((s) => {
        const lanUrl = parseLanStreamOffer(s.offerSdp);
        if (lanUrl && thisHostUrl && lanUrl === thisHostUrl) return false;
        return true;
      });
  }, [rtcSessions, thisHostUrl]);

  const connectToRemoteLanDevice = async (rawOrigin: string, labelHint?: string) => {
    const origin = normalizeOrigin(rawOrigin);
    if (!origin) {
      onNotify('Enter the stream address from your OTHER device (the one whose apps you want to stream).');
      return;
    }

    // Prevent streaming a device back to itself!
    if (thisHostUrl && normalizeOrigin(thisHostUrl) === origin) {
      onNotify(
        'That is THIS device\'s own address. Enter the address from your OTHER device (e.g. your phone) to stream its apps here.',
      );
      return;
    }

    setConnecting(true);
    try {
      const statusRes = await fetch(buildRemoteEndpoint(origin, '/status'));
      if (!statusRes.ok) throw new Error(`HTTP ${statusRes.status}`);
      const statusData = (await statusRes.json()) as { device?: string };
      const remoteName = statusData.device || labelHint || origin;

      setRemoteSourceUrl(origin);
      setRemoteSourceName(remoteName);
      setActiveAppName('');

      // Fetch the REAL installed apps from the remote source device
      const appsRes = await fetch(buildRemoteEndpoint(origin, '/apps'));
      if (appsRes.ok) {
        const appsData = (await appsRes.json()) as { apps?: RemoteAndroidApp[] };
        const sorted = (appsData.apps || []).sort((a, b) => a.name.localeCompare(b.name));
        setRemoteApps(sorted);
      }

      onNotify(`Connected! Streaming apps FROM ${remoteName} TO ${thisDeviceName}`);
    } catch {
      if (!canRenderInlineLan) {
        setRemoteSourceUrl(origin);
        setRemoteSourceName(labelHint || origin);
        onNotify(
          'Your browser blocks direct HTTP video inside HTTPS without the Desktop App or Android APK. Click "Open Direct Live Viewer" to watch immediately!',
        );
      } else {
        onNotify(
          `Could not reach ${origin}. Make sure you tapped "Host My Apps" on the OTHER device and both are on the same Wi-Fi.`,
        );
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleLaunchRemoteApp = async (app: RemoteAndroidApp) => {
    if (!remoteSourceUrl) return;
    setActiveAppName(app.name);
    try {
      await fetch(
        buildRemoteEndpoint(remoteSourceUrl, `/launch?pkg=${encodeURIComponent(app.packageName)}`),
        { method: 'POST' },
      );
      onNotify(`Launched ${app.name} on ${remoteSourceName} — streaming here live`);
    } catch {
      onNotify(`Unable to launch ${app.name} on ${remoteSourceName}`);
    }

    if (bridgeStatus.connected && bridgeStatus.adbDevices.length > 0 && bridgeStatus.scrcpyAvailable) {
      bridgeClient.launchScrcpyApp(app.packageName, bridgeStatus.adbDevices[0].serial);
    }
  };

  const handleRemoteHome = async () => {
    if (!remoteSourceUrl) return;
    try {
      await fetch(buildRemoteEndpoint(remoteSourceUrl, '/nav?action=home'), { method: 'POST' });
    } catch {
      // ignore
    }
  };

  const handleStartHostThisDevice = async () => {
    if (isAndroidApk && androidBridge?.startHostStream) {
      androidBridge.startHostStream();
      return;
    }
    // PC / Desktop browser: host a PC screen or app window via WebRTC so Tablet/Phone can view it
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 60 },
        audio: true,
      });
      await onEnsureAuth();
      await rtc.startHosting(stream, 'app_stream', instanceIdRef.current, thisDeviceName);
      onNotify(`Now hosting ${thisDeviceName} — open App Streaming on your other device to view!`);
    } catch {
      onNotify('Screen/window capture was canceled or is not supported in this browser.');
    }
  };

  const handleStopHostThisDevice = async () => {
    if (isAndroidApk && androidBridge?.stopHostStream) {
      androidBridge.stopHostStream();
    }
    if (publishedLanSessionId) {
      await onEndRtcSession(publishedLanSessionId);
      setPublishedLanSessionId(null);
    }
    await rtc.stopStream();
    setThisHostUrl('');
    onNotify('Stopped hosting this device');
  };

  const filteredApps = remoteApps.filter(
    (a) =>
      !search.trim() ||
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.packageName.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* Header + Clear Direction Indicator */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">App Streaming</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Stream real apps from one device onto another — just like Motorola Smart Connect. This device:{' '}
            <span className="font-semibold text-[var(--qc-text)]">{thisDeviceName}</span>
          </p>
        </div>

        {/* Explicit Two-Role Switcher */}
        <div className="flex rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-1">
          <button
            type="button"
            onClick={() => setRoleTab('receive')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              roleTab === 'receive' ? 'qc-gradient text-white shadow' : 'text-[var(--qc-text-muted)]'
            }`}
          >
            Stream From Another Device
          </button>
          <button
            type="button"
            onClick={() => setRoleTab('host')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              roleTab === 'host' ? 'qc-gradient text-white shadow' : 'text-[var(--qc-text-muted)]'
            }`}
          >
            Host This Device&apos;s Apps
          </button>
        </div>
      </div>

      {roleTab === 'receive' ? (
        <>
          {/* Direction Banner + Auto-Discovered Remote Devices */}
          <div className="qc-card qc-hero-aurora p-5">
            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[var(--qc-accent-soft)] px-3 py-1 text-indigo-300">
                    Source: {remoteSourceName || 'Pick Another Device'}
                  </span>
                  <ArrowRight className="h-4 w-4 text-indigo-400" />
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-300">
                    Viewing On: {thisDeviceName}
                  </span>
                </div>

                {remoteSourceUrl && (
                  <div className="flex items-center gap-2">
                    <a
                      href={remoteSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-300"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Full Viewer
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoteSourceUrl('');
                        setRemoteSourceName('');
                        setRemoteApps([]);
                        setActiveAppName('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-rose-300"
                    >
                      <StopCircle className="h-3.5 w-3.5" />
                      Disconnect
                    </button>
                  </div>
                )}
              </div>

              {/* Auto-Discovered Other Devices Hosting Right Now */}
              {otherHostingSessions.length > 0 && (
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5">
                  <div className="mb-2 text-xs font-semibold text-emerald-300">
                    Other Devices Ready to Stream Their Apps to {thisDeviceName}:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {otherHostingSessions.map((session) => {
                      const lanUrl = parseLanStreamOffer(session.offerSdp);
                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => {
                            if (lanUrl) {
                              setRemoteInput(lanUrl);
                              connectToRemoteLanDevice(lanUrl, session.hostDeviceName);
                            } else {
                              rtc.joinSession(session, instanceIdRef.current);
                              setRemoteSourceName(session.hostDeviceName);
                              onNotify(`Connected to live WebRTC stream from ${session.hostDeviceName}`);
                            }
                          }}
                          className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
                        >
                          <Radio className="h-3.5 w-3.5" />
                          Stream Apps From {session.hostDeviceName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct LAN Connect Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  connectToRemoteLanDevice(remoteInput);
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <div className="flex-1 text-xs text-[var(--qc-text-muted)]">
                  On your <strong>other device</strong> (the one with the apps), tap <strong>Host My Apps</strong>, then enter its address here:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={remoteInput}
                    onChange={(e) => setRemoteInput(e.target.value)}
                    placeholder="e.g. 192.168.1.42:8765"
                    className="w-52 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 font-mono text-xs outline-none focus:border-indigo-400"
                  />
                  <button
                    type="submit"
                    disabled={connecting}
                    className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg disabled:opacity-60"
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    {connecting ? 'Connecting...' : 'Connect Source Device'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Live WebRTC Stream Receiver (e.g. PC -> Tablet/Phone) */}
          {liveRtcStream && rtc.role === 'viewer' && (
            <div className="qc-card overflow-hidden p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-400">
                  LIVE WebRTC Stream from {remoteSourceName}
                </span>
                <button
                  type="button"
                  onClick={() => rtc.stopStream()}
                  className="rounded-full bg-rose-500/20 px-3 py-1 font-semibold text-rose-300"
                >
                  Stop
                </button>
              </div>
              <video
                ref={rtcVideoRef}
                autoPlay
                playsInline
                className="max-h-[600px] w-full rounded-2xl bg-black object-contain"
              />
            </div>
          )}

          {/* Side-by-Side Live Remote Stream + REAL Remote Device Apps */}
          {remoteSourceUrl ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Live Stream Viewport */}
              <div className="qc-card flex flex-col items-center justify-between bg-black/80 p-4 lg:col-span-5">
                <div className="mb-3 flex w-full items-center justify-between text-xs text-slate-300">
                  <span className="inline-flex items-center gap-2 font-semibold text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {activeAppName ? `${activeAppName} (${remoteSourceName})` : `Live from ${remoteSourceName}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoteHome}
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    <Home className="h-3.5 w-3.5" /> Home
                  </button>
                </div>

                {canRenderInlineLan ? (
                  <img
                    src={buildRemoteEndpoint(remoteSourceUrl, '/stream')}
                    alt={`Live App Stream from ${remoteSourceName}`}
                    className="max-h-[580px] w-auto rounded-2xl border border-white/15 object-contain shadow-2xl"
                  />
                ) : (
                  <div className="py-12 text-center text-xs text-slate-300">
                    <p className="mb-3">
                      This web browser blocks direct HTTP video inside HTTPS tabs. Use the{' '}
                      <strong>Quantum Connect Android APK</strong> or <strong>Desktop App</strong> for inline streaming, or open the viewer directly:
                    </p>
                    <a
                      href={remoteSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Open Live Stream from {remoteSourceName}
                    </a>
                  </div>
                )}
              </div>

              {/* Real Installed Apps on the Remote Source Device */}
              <div className="qc-card flex flex-col p-5 lg:col-span-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold">
                      Apps on {remoteSourceName} ({remoteApps.length})
                    </h2>
                    <p className="text-xs text-[var(--qc-text-muted)]">
                      Tap any app below to launch it on {remoteSourceName} and stream it live on {thisDeviceName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--qc-text-dim)]" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search remote apps..."
                        className="w-44 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-400"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => connectToRemoteLanDevice(remoteSourceUrl, remoteSourceName)}
                      className="rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-2 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
                      title="Refresh remote apps"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid max-h-[520px] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                  {filteredApps.map((app) => (
                    <button
                      key={app.packageName}
                      type="button"
                      onClick={() => handleLaunchRemoteApp(app)}
                      className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                        activeAppName === app.name
                          ? 'border-indigo-400 bg-[var(--qc-accent-soft)]'
                          : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] hover:border-indigo-400/50'
                      }`}
                    >
                      {canRenderInlineLan ? (
                        <img
                          src={buildRemoteEndpoint(
                            remoteSourceUrl,
                            `/icon?pkg=${encodeURIComponent(app.packageName)}`,
                          )}
                          alt={app.name}
                          className="h-11 w-11 rounded-2xl object-cover shadow"
                          loading="lazy"
                        />
                      ) : (
                        <div className="qc-gradient flex h-11 w-11 items-center justify-center rounded-2xl text-base font-bold text-white">
                          {app.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <span className="mt-2 w-full truncate text-xs font-semibold">{app.name}</span>
                    </button>
                  ))}
                  {filteredApps.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs text-[var(--qc-text-muted)]">
                      No matching apps found on {remoteSourceName}.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="qc-card flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="qc-gradient mb-4 flex h-14 w-14 items-center justify-center rounded-3xl text-white shadow-xl">
                <Smartphone className="h-7 w-7" />
              </div>
              <h2 className="font-display text-lg font-bold">
                Ready to Stream Apps From Another Device
              </h2>
              <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[var(--qc-text-muted)]">
                To stream apps from your <strong>Phone ➔ Tablet or PC</strong> (or from <strong>PC ➔ Tablet</strong>), open Quantum Connect on the <strong>device that has the apps</strong>, tap <strong>Host My Apps</strong>, and select it above. This screen never streams {thisDeviceName}&apos;s own apps back to itself.
              </p>
            </div>
          )}
        </>
      ) : (
        /* HOST TAB: Share THIS device's apps so your OTHER devices can stream from here */
        <div className="qc-card qc-hero-aurora p-6">
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300">
                {isAndroidApk ? <Smartphone className="h-3.5 w-3.5" /> : <Laptop className="h-3.5 w-3.5" />}
                Source Device Mode · {thisDeviceName}
              </div>
              <h2 className="font-display text-xl font-bold">
                Host {thisDeviceName}&apos;s Apps for Your Other Devices
              </h2>
              <p className="text-xs leading-relaxed text-[var(--qc-text-muted)]">
                Use this tab on the device that <strong>has the apps you want to stream</strong>. Once active, open <strong>App Streaming ➔ Stream From Another Device</strong> on your main screen (Tablet or PC) to launch and view {thisDeviceName}&apos;s apps remotely.
              </p>

              {thisHostUrl && (
                <div className="mt-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3.5">
                  <div className="text-[11px] font-semibold text-emerald-300">
                    Hosting LIVE — connect from your OTHER device:
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">{thisHostUrl}</div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!thisHostUrl && !liveRtcStream ? (
                <button
                  type="button"
                  onClick={handleStartHostThisDevice}
                  className="qc-gradient inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-xl"
                >
                  <MonitorUp className="h-4 w-4" />
                  {isAndroidApk ? 'Start Hosting This Device\'s Apps' : 'Host PC Window / Screen'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopHostThisDevice}
                  className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-5 py-3 text-sm font-semibold text-rose-300 ring-1 ring-rose-500/40"
                >
                  <StopCircle className="h-4 w-4" />
                  Stop Hosting
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
