import React, { useState } from 'react';
import { Check, Clipboard, ClipboardPaste, Code2, Copy, Link2, Pin, Plus, Search, Trash2 } from 'lucide-react';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import type { ClipboardItem } from '../types';

interface ClipboardViewProps {
  items: ClipboardItem[];
  autoSync: boolean;
  bridgeStatus: BridgeStatus;
  onToggleAutoSync: (enabled: boolean) => void;
  onAddClipboard: (content: string) => Promise<void>;
  onTogglePin: (item: ClipboardItem) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const ClipboardView: React.FC<ClipboardViewProps> = ({
  items,
  autoSync,
  bridgeStatus,
  onToggleAutoSync,
  onAddClipboard,
  onTogglePin,
  onDelete,
  onNotify,
}) => {
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = items
    .filter((c) => !search.trim() || c.content.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const handlePasteFromDevice = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        onNotify('Your local clipboard is empty.');
        return;
      }
      await onAddClipboard(text);
    } catch {
      onNotify('Browser blocked direct clipboard read — paste into the box below and press Sync.');
    }
  };

  const handleCopy = async (item: ClipboardItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
      if (bridgeStatus.connected) {
        bridgeClient.setOsClipboard(item.content);
      }
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
      onNotify(
        bridgeStatus.connected
          ? 'Copied to browser & native PC OS clipboard'
          : 'Copied to local clipboard',
      );
    } catch {
      onNotify('Unable to copy automatically — select the text manually.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    await onAddClipboard(draft);
    if (bridgeStatus.connected) {
      bridgeClient.setOsClipboard(draft);
    }
    setDraft('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Smart Clipboard</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Two-way live clipboard history shared across all your signed-in devices
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleAutoSync(!autoSync)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
              autoSync
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
            }`}
          >
            Auto-Sync: {autoSync ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={handlePasteFromDevice}
            className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
          >
            <ClipboardPaste className="h-4 w-4" />
            Capture Local Clipboard
          </button>
        </div>
      </div>

      {/* Add Entry + Search */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="qc-card flex flex-col gap-3 p-4 lg:col-span-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste or type text, code, or a link to push immediately to all paired devices..."
            className="h-20 resize-none rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-3 text-sm outline-none focus:border-indigo-400"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[var(--qc-text-muted)]">
              {bridgeStatus.connected
                ? 'OS Clipboard Bridge active — syncs with native desktop Ctrl+C / Ctrl+V'
                : 'Synced instantaneously across all Quantum Connect tabs & paired phones'}
            </span>
            <button
              type="submit"
              className="qc-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Push Clip
            </button>
          </div>
        </form>

        <div className="qc-card flex flex-col justify-center p-4">
          <label className="mb-2 text-xs font-semibold text-[var(--qc-text-muted)]">
            Search Clipboard History
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--qc-text-dim)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter clips..."
              className="w-full rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400"
            />
          </div>
        </div>
      </div>

      {/* Clipboard History Feed */}
      <div className="space-y-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="qc-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-center gap-2 text-[11px] text-[var(--qc-text-muted)]">
                {item.kind === 'code' ? (
                  <Code2 className="h-3.5 w-3.5 text-violet-400" />
                ) : item.kind === 'link' ? (
                  <Link2 className="h-3.5 w-3.5 text-sky-400" />
                ) : (
                  <Clipboard className="h-3.5 w-3.5 text-amber-400" />
                )}
                <span className="font-semibold text-[var(--qc-text)]">{item.sourceDeviceName}</span>
                <span>·</span>
                <span className="uppercase">{item.kind}</span>
              </div>
              <pre
                className={`max-h-32 overflow-auto whitespace-pre-wrap break-words text-sm ${
                  item.kind === 'code' ? 'rounded-xl bg-[var(--qc-surface-2)] p-2.5 font-mono text-xs' : 'font-sans'
                }`}
              >
                {item.content}
              </pre>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopy(item)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-1.5 text-xs font-semibold hover:border-indigo-400/60"
              >
                {copiedId === item.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedId === item.id ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => onTogglePin(item)}
                className={`rounded-full p-2 ${
                  item.pinned ? 'text-amber-400' : 'text-[var(--qc-text-dim)] hover:text-[var(--qc-text)]'
                }`}
                title="Pin clip"
              >
                <Pin className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="rounded-full p-2 text-[var(--qc-text-dim)] hover:text-rose-400"
                title="Delete clip"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
