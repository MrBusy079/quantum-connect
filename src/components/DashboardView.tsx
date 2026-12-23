import React, { useState } from 'react';
import {
  AppWindow,
  BatteryCharging,
  Bell,
  Camera,
  Check,
  Clipboard,
  FolderOpen,
  Laptop,
  Lock,
  Monitor,
  MousePointer2,
  Plus,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Tv,
  Unlock,
  Usb,
  Wifi,
} from 'lucide-react';
import { DEFAULT_DASHBOARD_TILES } from '../lib/previewData';
import type { ClipboardItem, NavSection, PairedDevice, ShareItem } from '../types';

interface DashboardViewProps {
  devices: PairedDevice[];
  selectedDevice: PairedDevice | null;
  onSelectDevice: (id: string) => void;
  onOpenPairing: () => void;
  onNavigate: (section: NavSection) => void;
  dashboardTiles: string[];
  onSaveDashboardTiles: (tiles: string[]) => void;
  onToggleHotspot: (device: PairedDevice) => void;
  onToggleLock: (device: PairedDevice) => void;
  shareItems: ShareItem[];
  clipboardItems: ClipboardItem[];
  unreadNotifCount: number;
  bridgeConnected: boolean;
}

const TILE_META: Record<
  string,
  {
    title: string;
    subtitle: string;
    section: NavSection;
    icon: React.ComponentType<{ className?: string }>;
    gradient: string;
  }
> = {
  'mobile-desktop': {
    title: 'Mobile Desktop',
    subtitle: 'Full PC-style workspace powered by your phone',
    section: 'mobile-desktop',
    icon: Monitor,
    gradient: 'from-blue-500 to-indigo-600',
  },
  'app-streaming': {
    title: 'App Streaming',
    subtitle: 'Run mobile apps in resizable desktop windows',
    section: 'app-streaming',
    icon: AppWindow,
    gradient: 'from-indigo-500 to-violet-600',
  },
  'phone-mirror': {
    title: 'Phone Mirror',
    subtitle: 'Interact with your phone screen directly',
    section: 'phone-mirror',
    icon: Smartphone,
    gradient: 'from-sky-500 to-blue-600',
  },
  webcam: {
    title: 'Webcam',
    subtitle: 'High-res phone camera with subject tracking',
    section: 'webcam',
    icon: Camera,
    gradient: 'from-emerald-500 to-teal-600',
  },
  'cross-control': {
    title: 'Cross Control',
    subtitle: 'One mouse & keyboard across phone, tablet & PC',
    section: 'cross-control',
    icon: MousePointer2,
    gradient: 'from-violet-500 to-fuchsia-600',
  },
  'share-hub': {
    title: 'Share Hub',
    subtitle: 'Drag & drop files, photos, and text instantly',
    section: 'share-hub',
    icon: Share2,
    gradient: 'from-rose-500 to-pink-600',
  },
  clipboard: {
    title: 'Smart Clipboard',
    subtitle: 'Copy on one device, paste on another',
    section: 'clipboard',
    icon: Clipboard,
    gradient: 'from-amber-500 to-orange-600',
  },
  files: {
    title: 'Files',
    subtitle: 'Browse & transfer storage across devices',
    section: 'files',
    icon: FolderOpen,
    gradient: 'from-cyan-500 to-sky-600',
  },
  notifications: {
    title: 'Notifications',
    subtitle: 'Read alerts & send inline quick replies',
    section: 'notifications',
    icon: Bell,
    gradient: 'from-purple-500 to-indigo-600',
  },
  'tv-cast': {
    title: 'TV & External Display',
    subtitle: 'Cast media, gaming, or video chat to big screen',
    section: 'tv-cast',
    icon: Tv,
    gradient: 'from-blue-600 to-cyan-500',
  },
};

function DeviceIcon({ type, className }: { type: PairedDevice['type']; className?: string }) {
  if (type === 'pc') return <Laptop className={className} />;
  if (type === 'tablet') return <Tablet className={className} />;
  if (type === 'tv') return <Tv className={className} />;
  return <Smartphone className={className} />;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  devices,
  selectedDevice,
  onSelectDevice,
  onOpenPairing,
  onNavigate,
  dashboardTiles,
  onSaveDashboardTiles,
  onToggleHotspot,
  onToggleLock,
  shareItems,
  clipboardItems,
  unreadNotifCount,
  bridgeConnected,
}) => {
  const [customizing, setCustomizing] = useState(false);

  const toggleTile = (tileId: string) => {
    const exists = dashboardTiles.includes(tileId);
    const next = exists
      ? dashboardTiles.filter((id) => id !== tileId)
      : [...dashboardTiles, tileId];
    if (next.length === 0) return;
    onSaveDashboardTiles(next);
  };

  const moveTileLeft = (tileId: string) => {
    const idx = dashboardTiles.indexOf(tileId);
    if (idx <= 0) return;
    const next = [...dashboardTiles];
    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    onSaveDashboardTiles(next);
  };

  return (
    <div className="space-y-6">
      {/* Active Device Hero Card (Motorola Smart Connect Signature Layout) */}
      <div className="qc-card qc-hero-aurora p-6">
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="qc-gradient flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl text-white shadow-xl">
              <DeviceIcon type={selectedDevice?.type ?? 'phone'} className="h-8 w-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  {selectedDevice?.name ?? 'No Device Selected'}
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {selectedDevice?.status === 'online' ? 'Connected' : selectedDevice?.status ?? 'Ready'}
                </span>
                {bridgeConnected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
                    PC Bridge Active
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-[var(--qc-text-muted)]">
                <span>
                  {selectedDevice?.model ?? 'Personal Device'} · {selectedDevice?.os ?? 'Multi-OS'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                  {selectedDevice?.battery ?? 90}%{selectedDevice?.charging ? ' Charging' : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  {selectedDevice?.connectionType === 'usb' ? (
                    <Usb className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                  {selectedDevice?.connectionType === 'usb'
                    ? 'USB-C Tethered'
                    : selectedDevice?.connectionType === 'cloud'
                      ? 'Cloud Relay'
                      : 'Wi-Fi Direct'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedDevice && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleHotspot(selectedDevice)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    selectedDevice.hotspotEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text)] hover:border-[var(--qc-border-strong)]'
                  }`}
                >
                  <Wifi className="h-3.5 w-3.5" />
                  Instant Hotspot: {selectedDevice.hotspotEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLock(selectedDevice)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    selectedDevice.locked
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                      : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text)] hover:border-[var(--qc-border-strong)]'
                  }`}
                >
                  {selectedDevice.locked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                  {selectedDevice.locked ? 'Device Locked' : 'Lock PC / Device'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenPairing}
              className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg transition hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Pair Device
            </button>
          </div>
        </div>

        {/* Paired Devices Strip */}
        <div className="relative z-10 mt-6 flex gap-3 overflow-x-auto pb-1">
          {devices.map((dev) => {
            const active = selectedDevice?.id === dev.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => onSelectDevice(dev.id)}
                className={`flex min-w-[190px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'border-indigo-400/60 bg-[var(--qc-accent-soft)]'
                    : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] hover:border-[var(--qc-border-strong)]'
                }`}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--qc-card-solid)]">
                  <DeviceIcon type={dev.type} className="h-4 w-4 text-indigo-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{dev.name}</div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--qc-text-muted)]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        dev.status === 'online'
                          ? 'bg-emerald-400'
                          : dev.status === 'idle'
                            ? 'bg-amber-400'
                            : 'bg-slate-500'
                      }`}
                    />
                    {dev.battery}% · {dev.os}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Customizable Smart Connect Experiences Grid */}
      <div>
        <div className="mb-3.5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Quantum Experiences</h2>
            <p className="text-xs text-[var(--qc-text-muted)]">
              Launch any cross-device workspace or customize your dashboard tiles
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCustomizing((c) => !c)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              customizing
                ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)] text-[var(--qc-text)]'
                : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]'
            }`}
          >
            {customizing ? <Check className="h-3.5 w-3.5" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
            {customizing ? 'Done Customizing' : 'Customize Dashboard'}
          </button>
        </div>

        {customizing && (
          <div className="qc-card mb-4 p-4">
            <div className="mb-2 text-xs font-semibold text-[var(--qc-text-muted)]">
              Toggle visible tiles or click an active tile to move it earlier in the grid:
            </div>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_DASHBOARD_TILES.map((id) => {
                const meta = TILE_META[id];
                const enabled = dashboardTiles.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTile(id)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      enabled
                        ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)] text-[var(--qc-text)]'
                        : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-dim)]'
                    }`}
                  >
                    {enabled ? '✓ ' : '+ '}
                    {meta.title}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {dashboardTiles.map((tileId) => {
            const meta = TILE_META[tileId];
            if (!meta) return null;
            const Icon = meta.icon;
            const badge =
              tileId === 'notifications' && unreadNotifCount > 0
                ? `${unreadNotifCount} new`
                : tileId === 'share-hub'
                  ? `${shareItems.length} items`
                  : tileId === 'clipboard'
                    ? `${clipboardItems.length} clips`
                    : null;

            return (
              <div
                key={tileId}
                onClick={() => {
                  if (customizing) {
                    moveTileLeft(tileId);
                  } else {
                    onNavigate(meta.section);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (customizing) moveTileLeft(tileId);
                    else onNavigate(meta.section);
                  }
                }}
                className="qc-card qc-card-interactive group cursor-pointer p-5"
              >
                <div className="flex items-start justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${meta.gradient} text-white shadow-lg transition group-hover:scale-105`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  {customizing ? (
                    <span className="rounded-full bg-[var(--qc-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                      Click to move left
                    </span>
                  ) : badge ? (
                    <span className="rounded-full bg-[var(--qc-surface-2)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--qc-text-muted)]">
                      {badge}
                    </span>
                  ) : null}
                </div>
                <h3 className="font-display mt-4 text-base font-bold">{meta.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--qc-text-muted)]">
                  {meta.subtitle}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Dock: Recent Share Hub + Smart Clipboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="qc-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-rose-400" />
              <h3 className="font-display text-sm font-bold">Recent Share Hub</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('share-hub')}
              className="text-xs font-semibold text-indigo-400 hover:underline"
            >
              Open Share Hub
            </button>
          </div>
          <div className="space-y-2">
            {shareItems.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-sm font-medium">{item.title}</div>
                  <div className="truncate text-xs text-[var(--qc-text-muted)]">
                    {item.sourceDeviceName} · {item.kind}
                  </div>
                </div>
                <span className="rounded-full bg-[var(--qc-card-solid)] px-2 py-0.5 text-[10px] uppercase text-[var(--qc-text-muted)]">
                  {item.kind}
                </span>
              </div>
            ))}
            {shareItems.length === 0 && (
              <p className="py-4 text-center text-xs text-[var(--qc-text-muted)]">
                Drop files, photos, or text into Share Hub to access them on all devices.
              </p>
            )}
          </div>
        </div>

        <div className="qc-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clipboard className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-bold">Latest Smart Clipboard</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clipboard')}
              className="text-xs font-semibold text-indigo-400 hover:underline"
            >
              Open Clipboard
            </button>
          </div>
          <div className="space-y-2">
            {clipboardItems.slice(0, 3).map((clip) => (
              <div
                key={clip.id}
                className="flex items-center justify-between rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate font-mono text-xs">{clip.content}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--qc-text-muted)]">
                    From {clip.sourceDeviceName}
                  </div>
                </div>
              </div>
            ))}
            {clipboardItems.length === 0 && (
              <p className="py-4 text-center text-xs text-[var(--qc-text-muted)]">
                Copy text on any paired device and it appears here instantly.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
