import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  Bell,
  Camera,
  Clipboard,
  ExternalLink,
  FolderOpen,
  Laptop,
  LayoutDashboard,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  MousePointer2,
  Palette,
  Plus,
  Share2,
  Smartphone,
  Sun,
  Tv,
  X,
} from 'lucide-react';
import { getStandaloneBrowserUrl } from './firebase';
import { useQuantumStore } from './hooks/useQuantumStore';
import { bridgeClient, type BridgeStatus } from './lib/bridgeClient';
import { AppStreamingView } from './components/AppStreamingView';
import { BridgeSetupView } from './components/BridgeSetupView';
import { ClipboardView } from './components/ClipboardView';
import { CrossControlView } from './components/CrossControlView';
import { DashboardView } from './components/DashboardView';
import { FilesView } from './components/FilesView';
import { MobileDesktopView } from './components/MobileDesktopView';
import { NotificationsView } from './components/NotificationsView';
import { PairingModal } from './components/PairingModal';
import { PhoneMirrorView } from './components/PhoneMirrorView';
import { QuantumAiBar } from './components/QuantumAiBar';
import { ShareHubView } from './components/ShareHubView';
import { TvCastView } from './components/TvCastView';
import { WebcamView } from './components/WebcamView';
import type { AccentTheme, NavSection } from './types';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'mobile-desktop', label: 'Mobile Desktop', icon: Monitor },
  { id: 'app-streaming', label: 'App Streaming', icon: AppWindow },
  { id: 'phone-mirror', label: 'Phone Mirror', icon: Smartphone },
  { id: 'webcam', label: 'Webcam', icon: Camera },
  { id: 'cross-control', label: 'Cross Control', icon: MousePointer2 },
  { id: 'share-hub', label: 'Share Hub', icon: Share2 },
  { id: 'clipboard', label: 'Smart Clipboard', icon: Clipboard },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'tv-cast', label: 'TV & Cast', icon: Tv },
  { id: 'bridge', label: 'PC Bridge & App', icon: Laptop },
];

const ACCENTS: { id: AccentTheme; label: string; swatch: string }[] = [
  { id: 'indigo', label: 'Quantum Indigo', swatch: '#6366f1' },
  { id: 'cobalt', label: 'Cobalt Blue', swatch: '#2563eb' },
  { id: 'magenta', label: 'Magenta Pulse', swatch: '#e11d48' },
  { id: 'emerald', label: 'Emerald Mint', swatch: '#10b981' },
  { id: 'amber', label: 'Amber Sunset', swatch: '#f59e0b' },
  { id: 'slate', label: 'Monochrome Slate', swatch: '#64748b' },
];

export default function App() {
  const store = useQuantumStore();
  const [section, setSection] = useState<NavSection>('dashboard');
  const [pairingOpen, setPairingOpen] = useState(false);
  const [accentMenuOpen, setAccentMenuOpen] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>(bridgeClient.getStatus());

  useEffect(() => {
    const unsub = bridgeClient.subscribe((status, event) => {
      setBridgeStatus(status);
      if (
        event?.type === 'clipboard_changed' &&
        typeof event.text === 'string' &&
        event.text.trim() &&
        store.user &&
        (store.preferences?.autoClipboardSync ?? true)
      ) {
        store.addClipboardItem(event.text).catch(() => {});
      }
    });
    return unsub;
  }, [store.user, store.preferences?.autoClipboardSync]);

  // Auto-connect embedded PC Bridge when running inside the Quantum Connect Desktop App
  useEffect(() => {
    const desktop = (window as unknown as { quantumDesktop?: { isDesktopApp?: boolean; bridgeUrl?: string } })
      .quantumDesktop;
    if (desktop?.isDesktopApp) {
      bridgeClient.connect(desktop.bridgeUrl || 'ws://127.0.0.1:52021');
    }
  }, []);

  // Open pairing modal automatically if launched with ?pair=PIN
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('pair')) {
      setPairingOpen(true);
    }
  }, []);

  const unreadNotifCount = store.notifications.filter((n) => !n.read).length;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--qc-bg)] text-[var(--qc-text)] lg:flex-row">
      {/* Desktop Left Navigation Rail (Motorola Smart Connect Style) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--qc-border)] bg-[var(--qc-bg-elevated)] p-4 lg:flex">
        {/* Brand Emblem */}
        <div className="mb-5 flex items-center gap-3 px-1">
          <img src="/icon.svg" alt="Quantum Connect" className="h-10 w-10 rounded-2xl shadow-lg" />
          <div>
            <div className="font-display text-base font-extrabold tracking-tight">
              Quantum Connect
            </div>
            <div className="text-[11px] text-[var(--qc-text-muted)]">Personal Device Hub</div>
          </div>
        </div>

        {/* Active Device Switcher Pill */}
        <button
          type="button"
          onClick={() => setPairingOpen(true)}
          className="mb-4 flex items-center justify-between rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-left transition hover:border-indigo-400/50"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="truncate">{store.selectedDevice?.name ?? 'Pair a Device'}</span>
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[var(--qc-text-muted)]">
              {store.devices.length} device{store.devices.length === 1 ? '' : 's'} · + Add new
            </div>
          </div>
          <Plus className="h-4 w-4 shrink-0 text-indigo-400" />
        </button>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'qc-gradient text-white shadow-md'
                    : 'text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-[var(--qc-text)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadNotifCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-indigo-500/20 text-indigo-300'
                    }`}
                  >
                    {unreadNotifCount}
                  </span>
                )}
                {item.id === 'bridge' && bridgeStatus.connected && (
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Account Status Card */}
        <div className="mt-4 border-t border-[var(--qc-border)] pt-3">
          {store.user ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--qc-surface-2)] p-2.5">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">
                  {store.user.displayName || 'Personal Account'}
                </div>
                <div className="truncate text-[10px] text-[var(--qc-text-muted)]">
                  {store.user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={store.handleSignOut}
                className="rounded-xl p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-card-solid)] hover:text-rose-400"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={store.handleSignIn}
              className="qc-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold text-white shadow-lg"
            >
              <LogIn className="h-4 w-4" />
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--qc-border)] bg-[var(--qc-bg)]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img src="/icon.svg" alt="Quantum Connect" className="h-8 w-8 rounded-xl" />
            <span className="font-display text-sm font-extrabold">Quantum Connect</span>
          </div>

          <QuantumAiBar
            files={store.files}
            shareItems={store.shareItems}
            clipboardItems={store.clipboardItems}
            notifications={store.notifications}
            onNavigate={setSection}
            onSetAccent={(a) => store.updatePreferences({ accentTheme: a })}
            onNotify={store.showToast}
          />

          <div className="flex items-center gap-2">
            {/* Bridge Quick Indicator */}
            <button
              type="button"
              onClick={() => setSection('bridge')}
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold sm:inline-flex ${
                bridgeStatus.connected
                  ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-400'
                  : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  bridgeStatus.connected ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
              {bridgeStatus.connected ? 'Bridge Live' : 'PC Bridge'}
            </button>

            {/* Hello UI Accent Picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccentMenuOpen((o) => !o)}
                className="rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-2 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
                title="Hello UI Accent Theme"
              >
                <Palette className="h-4 w-4" />
              </button>
              {accentMenuOpen && (
                <div className="qc-card absolute right-0 top-11 z-50 w-52 p-3 shadow-2xl">
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--qc-text-muted)]">
                    Hello UI Accent
                  </div>
                  <div className="space-y-1">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          store.updatePreferences({ accentTheme: a.id });
                          setAccentMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                          store.accentTheme === a.id
                            ? 'bg-[var(--qc-accent-soft)] text-[var(--qc-text)]'
                            : 'text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: a.swatch }}
                        />
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                store.updatePreferences({
                  themeMode: store.themeMode === 'dark' ? 'light' : 'dark',
                })
              }
              className="rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-2 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
              title="Toggle Dark / Light Mode"
            >
              {store.themeMode === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Mobile Sign-In / Pair */}
            <button
              type="button"
              onClick={() => setPairingOpen(true)}
              className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white shadow"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pair</span>
            </button>
          </div>
        </header>

        {/* Preview Sync Banner & Auth Notice */}
        {store.isPreview && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--qc-border)] bg-[var(--qc-accent-soft)] px-4 py-2.5 text-xs sm:px-6">
            <span>
              Exploring <strong>Quantum Connect</strong> in preview mode. Sign in with Google to pair your real devices and sync Share Hub, Smart Clipboard, Files, Webcam, and Notifications live.
            </span>
            <button
              type="button"
              onClick={store.handleSignIn}
              className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shadow"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in with Google
            </button>
          </div>
        )}

        {store.authNotice && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200 sm:px-6"
          >
            <span>{store.authNotice.message}</span>
            <div className="flex items-center gap-2">
              {store.authNotice.needsExternalBrowser && (
                <a
                  href={getStandaloneBrowserUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 font-semibold text-slate-950"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in Browser to Sign In
                </a>
              )}
              <button
                type="button"
                onClick={() => store.setAuthNotice(null)}
                className="rounded-full p-1 hover:bg-black/20"
                aria-label="Dismiss notice"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active Section Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-8">
          {section === 'dashboard' && (
            <DashboardView
              devices={store.devices}
              selectedDevice={store.selectedDevice}
              onSelectDevice={store.setSelectedDeviceId}
              onOpenPairing={() => setPairingOpen(true)}
              onNavigate={setSection}
              dashboardTiles={store.dashboardTiles}
              onSaveDashboardTiles={(tiles) =>
                store.updatePreferences({ dashboardTiles: JSON.stringify(tiles) })
              }
              onToggleHotspot={(dev) =>
                store.updateDevice(dev.id, { hotspotEnabled: !dev.hotspotEnabled })
              }
              onToggleLock={(dev) => {
                if (bridgeStatus.connected && dev.type === 'pc') {
                  bridgeClient.lockPc();
                }
                store.updateDevice(dev.id, { locked: !dev.locked });
              }}
              shareItems={store.shareItems}
              clipboardItems={store.clipboardItems}
              unreadNotifCount={unreadNotifCount}
              bridgeConnected={bridgeStatus.connected}
            />
          )}

          {section === 'app-streaming' && (
            <AppStreamingView
              deviceName={store.selectedDevice?.name ?? 'My Device'}
              rtcSessions={store.rtcSessions}
              bridgeStatus={bridgeStatus}
              onEnsureAuth={store.ensureAuthenticated}
              onPublishLanHost={store.publishLanAppStreamHost}
              onEndRtcSession={store.endRtcSession}
              onNotify={store.showToast}
            />
          )}

          {section === 'phone-mirror' && (
            <PhoneMirrorView
              selectedDevice={store.selectedDevice}
              rtcSessions={store.rtcSessions}
              bridgeStatus={bridgeStatus}
              onEnsureAuth={store.ensureAuthenticated}
              onSaveScreenshot={(dataUrl, name) =>
                store.addSyncedFile({
                  name,
                  folder: 'Images',
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(dataUrl.length * 0.75),
                  dataUrl,
                  notes: 'Captured from Phone Mirror',
                })
              }
              onNotify={store.showToast}
            />
          )}

          {section === 'mobile-desktop' && (
            <MobileDesktopView
              deviceName={store.selectedDevice?.name ?? 'My Phone'}
              files={store.files}
              onSaveNoteToShareHub={(title, content) =>
                store.addShareItem({ title, kind: 'text', content })
              }
            />
          )}

          {section === 'webcam' && (
            <WebcamView
              selectedDevice={store.selectedDevice}
              rtcSessions={store.rtcSessions}
              onEnsureAuth={store.ensureAuthenticated}
              onSaveSnapshot={(dataUrl, name) =>
                store.addSyncedFile({
                  name,
                  folder: 'Images',
                  mimeType: 'image/jpeg',
                  sizeBytes: Math.round(dataUrl.length * 0.75),
                  dataUrl,
                  notes: 'Captured from Quantum Webcam',
                })
              }
              onNotify={store.showToast}
            />
          )}

          {section === 'cross-control' && (
            <CrossControlView
              selectedDevice={store.selectedDevice}
              bridgeStatus={bridgeStatus}
              onUpdateCrossControl={store.updateCrossControl}
              onNotify={store.showToast}
            />
          )}

          {section === 'share-hub' && (
            <ShareHubView
              items={store.shareItems}
              onAddShareItem={store.addShareItem}
              onTogglePin={store.togglePinShareItem}
              onDelete={store.deleteShareItem}
              onNotify={store.showToast}
            />
          )}

          {section === 'clipboard' && (
            <ClipboardView
              items={store.clipboardItems}
              autoSync={store.preferences?.autoClipboardSync ?? true}
              bridgeStatus={bridgeStatus}
              onToggleAutoSync={(enabled) =>
                store.updatePreferences({ autoClipboardSync: enabled })
              }
              onAddClipboard={store.addClipboardItem}
              onTogglePin={store.togglePinClipboard}
              onDelete={store.deleteClipboardItem}
              onNotify={store.showToast}
            />
          )}

          {section === 'files' && (
            <FilesView
              files={store.files}
              bridgeStatus={bridgeStatus}
              onUploadFile={store.addSyncedFile}
              onDeleteFile={store.deleteSyncedFile}
              onNotify={store.showToast}
            />
          )}

          {section === 'notifications' && (
            <NotificationsView
              notifications={store.notifications}
              mutedApps={store.mutedApps}
              onReply={store.replyNotification}
              onMarkRead={store.markNotificationRead}
              onDelete={store.deleteNotification}
              onToggleMuteApp={store.toggleMuteApp}
              onCreateTestNotification={() =>
                store.addNotification({
                  appName: 'Messages',
                  appIcon: '💬',
                  title: 'Quantum Connect Test',
                  body: 'Live notification sync verified! Reply inline below to test two-way sync.',
                })
              }
            />
          )}

          {section === 'tv-cast' && (
            <TvCastView
              deviceName={store.selectedDevice?.name ?? 'My Phone'}
              onNavigate={setSection}
              onNotify={store.showToast}
            />
          )}

          {section === 'bridge' && (
            <BridgeSetupView bridgeStatus={bridgeStatus} onNotify={store.showToast} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Scrollable Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center gap-1 overflow-x-auto border-t border-[var(--qc-border)] bg-[var(--qc-bg-elevated)]/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex shrink-0 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] font-semibold ${
                active ? 'qc-gradient text-white' : 'text-[var(--qc-text-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* QR & Device Pairing Modal */}
      <PairingModal
        open={pairingOpen}
        onClose={() => setPairingOpen(false)}
        pairingPin={store.pairingPin}
        onRegeneratePin={() =>
          store.updatePreferences({
            pairingPin: String(Math.floor(100000 + Math.random() * 900000)),
          })
        }
        onRegisterThisDevice={store.registerThisDevice}
        onPairCustomDevice={store.pairDevice}
      />

      {/* Toast Notification Pill */}
      {store.toast && (
        <div className="fixed bottom-20 right-4 z-50 rounded-full border border-indigo-400/40 bg-[#121623]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-xl lg:bottom-6">
          {store.toast}
        </div>
      )}
    </div>
  );
}
