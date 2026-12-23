import React, { useState } from 'react';
import { Bell, BellOff, Check, Plus, Send, Trash2 } from 'lucide-react';
import type { DeviceNotification } from '../types';

interface NotificationsViewProps {
  notifications: DeviceNotification[];
  mutedApps: string[];
  onReply: (notif: DeviceNotification, replyText: string) => Promise<void>;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleMuteApp: (appName: string) => void;
  onCreateTestNotification: () => Promise<void>;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  mutedApps,
  onReply,
  onMarkRead,
  onDelete,
  onToggleMuteApp,
  onCreateTestNotification,
}) => {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showMuted, setShowMuted] = useState(false);

  const visible = notifications.filter((n) => showMuted || !mutedApps.includes(n.appName));

  const submitReply = async (e: React.FormEvent, notif: DeviceNotification) => {
    e.preventDefault();
    const text = (replyDrafts[notif.id] || '').trim();
    if (!text) return;
    await onReply(notif, text);
    setReplyDrafts((prev) => ({ ...prev, [notif.id]: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Notifications</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Real-time mirrored alerts from your paired phone with inline quick reply and per-app mute
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowMuted((s) => !s)}
            className="rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--qc-text-muted)]"
          >
            {showMuted ? 'Hide Muted Apps' : `Show Muted (${mutedApps.length})`}
          </button>
          <button
            type="button"
            onClick={onCreateTestNotification}
            className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
          >
            <Plus className="h-4 w-4" />
            Send Test Notification
          </button>
        </div>
      </div>

      {mutedApps.length > 0 && (
        <div className="qc-card flex flex-wrap items-center gap-2 p-3.5 text-xs">
          <span className="font-semibold text-[var(--qc-text-muted)]">Muted Apps:</span>
          {mutedApps.map((app) => (
            <button
              key={app}
              type="button"
              onClick={() => onToggleMuteApp(app)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--qc-surface-2)] px-3 py-1 font-medium hover:bg-[var(--qc-accent-soft)]"
            >
              <BellOff className="h-3 w-3 text-amber-400" />
              {app} (click to unmute)
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {visible.map((notif) => {
          const isMuted = mutedApps.includes(notif.appName);
          return (
            <div
              key={notif.id}
              className={`qc-card p-5 transition ${
                !notif.read ? 'border-indigo-400/50' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--qc-surface-2)] text-xl">
                    {notif.appIcon || '🔔'}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                        {notif.appName}
                      </span>
                      <span className="text-[11px] text-[var(--qc-text-dim)]">
                        · {notif.deviceName}
                      </span>
                      {!notif.read && (
                        <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                          NEW
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold">{notif.title}</h3>
                    <p className="mt-1 text-sm text-[var(--qc-text-muted)]">{notif.body}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(notif.id)}
                      className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-emerald-400"
                      title="Mark as read"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleMuteApp(notif.appName)}
                    className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-amber-400"
                    title={isMuted ? 'Unmute app' : 'Mute notifications from this app'}
                  >
                    {isMuted ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(notif.id)}
                    className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-rose-400"
                    title="Dismiss notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {notif.replyText && (
                <div className="mt-3 rounded-xl bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
                  <span className="font-semibold">You replied:</span> {notif.replyText}
                </div>
              )}

              <form onSubmit={(e) => submitReply(e, notif)} className="mt-3 flex gap-2">
                <input
                  type="text"
                  maxLength={1000}
                  value={replyDrafts[notif.id] || ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [notif.id]: e.target.value }))
                  }
                  placeholder={`Quick reply to ${notif.title}...`}
                  className="flex-1 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 text-xs outline-none focus:border-indigo-400"
                />
                <button
                  type="submit"
                  className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                  Reply
                </button>
              </form>
            </div>
          );
        })}

        {visible.length === 0 && (
          <div className="qc-card py-12 text-center text-sm text-[var(--qc-text-muted)]">
            All caught up! Incoming alerts from your Android Companion App appear here live.
          </div>
        )}
      </div>
    </div>
  );
};
