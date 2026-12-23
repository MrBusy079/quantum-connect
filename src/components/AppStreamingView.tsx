import React, { useState } from 'react';
import { AppWindow, ArrowLeft, ExternalLink, Maximize2, Minimize2, Search, Smartphone, X } from 'lucide-react';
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

export const AppStreamingView: React.FC<AppStreamingViewProps> = ({
  deviceName,
  bridgeStatus,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PhoneAppEntry['category']>('All');
  const [openWindows, setOpenWindows] = useState<StreamedWindow[]>([]);

  const filtered = PHONE_APPS.filter((app) => {
    const matchCat = category === 'All' || app.category === category;
    const matchQ =
      !search.trim() ||
      app.name.toLowerCase().includes(search.toLowerCase()) ||
      app.packageName.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQ;
  });

  const launchApp = (app: PhoneAppEntry) => {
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
            Stream apps from <span className="font-semibold text-[var(--qc-text)]">{deviceName}</span> in resizable desktop windows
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

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Social', 'Productivity', 'Media', 'System'] as const).map((cat) => (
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
        ))}

        <div className="ml-auto flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3 py-1.5 text-xs text-[var(--qc-text-muted)]">
          <Smartphone className="h-3.5 w-3.5 text-indigo-400" />
          {bridgeStatus.connected && bridgeStatus.adbDevices.length > 0
            ? `Native ADB App Stream Ready (${bridgeStatus.adbDevices[0].model})`
            : 'Interactive Window Mode (Connect PC Bridge for native Android ADB streams)'}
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
                      <span className="text-[var(--qc-text-muted)]">Virtual Display Session</span>
                      <span className="font-semibold text-emerald-400">60 FPS · Low Latency</span>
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
                      placeholder={`Type or paste directly into ${win.app.name} using your PC keyboard...`}
                      className="h-36 w-full resize-none rounded-xl border border-[var(--qc-border)] bg-[var(--qc-bg)] p-3 text-sm outline-none focus:border-indigo-400"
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
                    <span className="font-mono text-[10px]">Esc = Back · Ctrl+Alt+H = Home</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (bridgeStatus.connected) {
                          bridgeClient.launchScrcpyApp(win.app.packageName);
                          onNotify(`Popped out ${win.app.name} via PC Bridge`);
                        } else {
                          onNotify('Start PC Bridge to pop out native Android scrcpy windows');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-indigo-400 hover:bg-[var(--qc-accent-soft)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Native Pop-out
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
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-2xl shadow-lg"
              style={{ backgroundColor: `${app.color}26`, border: `1px solid ${app.color}55` }}
            >
              {app.icon}
            </div>
            <div className="mt-3 text-sm font-semibold">{app.name}</div>
            <div className="mt-0.5 text-[11px] text-[var(--qc-text-muted)]">{app.category}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
