import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Laptop,
  Lock,
  Plug,
  RefreshCw,
  Smartphone,
  Terminal,
  Unplug,
} from 'lucide-react';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';

interface BridgeSetupViewProps {
  bridgeStatus: BridgeStatus;
  onNotify: (msg: string) => void;
}

const RELEASES_URL = 'https://github.com/MrBusy079/quantum-connect/releases/latest';
const REPO_URL = 'https://github.com/MrBusy079/quantum-connect';

export const BridgeSetupView: React.FC<BridgeSetupViewProps> = ({ bridgeStatus, onNotify }) => {
  const [bridgeUrl, setBridgeUrl] = useState(bridgeStatus.url || 'ws://127.0.0.1:52021');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Download Apps &amp; PC Bridge</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Download native Quantum Connect installers for Windows, macOS, Linux, and Android — with built-in OS clipboard, local folders, and ADB/scrcpy streaming
          </p>
        </div>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 text-xs font-semibold hover:border-indigo-400/60"
        >
          <ExternalLink className="h-3.5 w-3.5 text-indigo-400" />
          View on GitHub
        </a>
      </div>

      {/* Native Download Center */}
      <div className="qc-card qc-hero-aurora p-6">
        <div className="relative z-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold">Download Quantum Connect</h2>
              <p className="text-xs text-[var(--qc-text-muted)]">
                Desktop apps include the Local PC Companion Bridge built in — just install and launch.
              </p>
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
            >
              <Download className="h-4 w-4" />
              Latest Releases
            </a>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                name: 'Windows',
                format: 'Setup .exe & Portable',
                desc: 'Windows 10 / 11 (x64) with system tray & built-in bridge',
                badge: 'Desktop',
              },
              {
                name: 'macOS',
                format: 'Universal .dmg',
                desc: 'macOS desktop app with native clipboard & ADB support',
                badge: 'Desktop',
              },
              {
                name: 'Linux',
                format: '.AppImage & .deb',
                desc: 'Works on Ubuntu, Fedora, Arch & Wayland/X11',
                badge: 'Desktop',
              },
              {
                name: 'Android',
                format: 'Installable .apk',
                desc: 'Companion app with Notification Sync & Share Sheet',
                badge: 'Mobile',
              },
            ].map((dl) => (
              <a
                key={dl.name}
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-4 transition hover:border-indigo-400/60 hover:bg-[var(--qc-card-hover)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold">{dl.name}</span>
                    <span className="rounded-full bg-[var(--qc-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                      {dl.badge}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-indigo-400">{dl.format}</div>
                  <p className="mt-1.5 text-xs text-[var(--qc-text-muted)]">{dl.desc}</p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--qc-text)]">
                  <Download className="h-3.5 w-3.5 text-indigo-400" />
                  Download for {dl.name}
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Live Local Bridge Connection Panel */}
      <div className="qc-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                bridgeStatus.connected
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
              }`}
            >
              <Laptop className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold">Local PC Companion Bridge</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    bridgeStatus.connected
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {bridgeStatus.connected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <p className="text-xs text-[var(--qc-text-muted)]">
                {bridgeStatus.connected
                  ? `${bridgeStatus.hostname} (${bridgeStatus.platform}) · ADB: ${
                      bridgeStatus.adbAvailable ? 'Ready' : 'Not found'
                    } · scrcpy: ${bridgeStatus.scrcpyAvailable ? 'Ready' : 'Not found'}`
                  : bridgeStatus.lastError || 'Run pc-bridge on Windows, macOS, or Linux, then click Connect.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={bridgeUrl}
              onChange={(e) => setBridgeUrl(e.target.value)}
              className="rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2 font-mono text-xs outline-none focus:border-indigo-400"
            />
            {bridgeStatus.connected ? (
              <>
                <button
                  type="button"
                  onClick={() => bridgeClient.send({ type: 'adb_list' })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh ADB
                </button>
                <button
                  type="button"
                  onClick={() => {
                    bridgeClient.lockPc();
                    onNotify('Sent OS Lock command to PC Bridge');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300"
                >
                  <Lock className="h-3.5 w-3.5" /> Lock PC
                </button>
                <button
                  type="button"
                  onClick={() => bridgeClient.disconnect()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-300"
                >
                  <Unplug className="h-3.5 w-3.5" /> Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => bridgeClient.connect(bridgeUrl)}
                className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
              >
                <Plug className="h-3.5 w-3.5" /> Connect Bridge
              </button>
            )}
          </div>
        </div>

        {/* Detected ADB Devices */}
        {bridgeStatus.connected && (
          <div className="mt-5 border-t border-[var(--qc-border)] pt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
              ADB Connected Android Devices ({bridgeStatus.adbDevices.length})
            </div>
            {bridgeStatus.adbDevices.length === 0 ? (
              <p className="text-xs text-[var(--qc-text-muted)]">
                No Android devices detected via ADB yet. Connect via USB-C with USB Debugging enabled, or run <code className="font-mono">adb connect &lt;phone-ip&gt;:5555</code>.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {bridgeStatus.adbDevices.map((d) => (
                  <div
                    key={d.serial}
                    className="flex items-center justify-between rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-3.5"
                  >
                    <div>
                      <div className="text-sm font-bold">{d.model}</div>
                      <div className="font-mono text-[11px] text-[var(--qc-text-muted)]">
                        {d.serial} · {d.transport.toUpperCase()} · {d.state}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        bridgeClient.launchScrcpyMirror(d.serial);
                        onNotify(`Launched scrcpy mirror for ${d.model}`);
                      }}
                      className="qc-gradient rounded-full px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Mirror Now
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Setup Instructions for Part 2 (PC Bridge) & Part 3 (Android Companion App) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="qc-card space-y-3 p-5">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-indigo-400" />
            <h3 className="font-display text-base font-bold">Run Local PC Companion Bridge</h3>
          </div>
          <p className="text-xs leading-relaxed text-[var(--qc-text-muted)]">
            Included in the <code className="font-mono text-[var(--qc-text)]">pc-bridge/</code> directory of your Quantum Connect workspace. Works on Windows, macOS, and Linux with zero native build headaches.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-black/50 p-3.5 font-mono text-xs text-emerald-300">
{`cd pc-bridge
npm install
npm start
# Listens on ws://127.0.0.1:52021`}
          </pre>
          <ul className="space-y-1.5 text-xs text-[var(--qc-text-muted)]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Native two-way OS Clipboard sync (Windows, macOS, Linux)
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ADB &amp; scrcpy native Phone Mirror + per-app window streaming
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Real local folder browsing + remote Lock PC command
            </li>
          </ul>
        </div>

        <div className="qc-card space-y-3 p-5">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-base font-bold">Install Quantum Connect Android App</h3>
          </div>
          <p className="text-xs leading-relaxed text-[var(--qc-text-muted)]">
            Full Kotlin &amp; Jetpack Compose Android project included in <code className="font-mono text-[var(--qc-text)]">android-app/</code>, styled in Hello UI Material 3.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-black/50 p-3.5 font-mono text-xs text-sky-300">
{`cd android-app
./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk`}
          </pre>
          <ul className="space-y-1.5 text-xs text-[var(--qc-text-muted)]">
            <li className="flex items-center gap-2">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              NotificationListenerService forwards live phone alerts to Quantum Connect
            </li>
            <li className="flex items-center gap-2">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              Android Share Sheet receiver (&ldquo;Share to Quantum Connect&rdquo;)
            </li>
            <li className="flex items-center gap-2">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              Embedded WebRTC hub + CameraX webcam + QR pairing scanner
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
