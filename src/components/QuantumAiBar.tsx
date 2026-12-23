import React, { useMemo, useState } from 'react';
import { ArrowRight, Clipboard, FileText, Search, Share2, Sparkles, X } from 'lucide-react';
import type {
  AccentTheme,
  ClipboardItem,
  DeviceNotification,
  NavSection,
  ShareItem,
  SyncedFile,
} from '../types';

interface QuantumAiBarProps {
  files: SyncedFile[];
  shareItems: ShareItem[];
  clipboardItems: ClipboardItem[];
  notifications: DeviceNotification[];
  onNavigate: (section: NavSection) => void;
  onSetAccent: (accent: AccentTheme) => void;
  onNotify: (msg: string) => void;
}

export const QuantumAiBar: React.FC<QuantumAiBarProps> = ({
  files,
  shareItems,
  clipboardItems,
  notifications,
  onNavigate,
  onSetAccent,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const normalized = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!normalized) return null;

    const actions: { label: string; sub: string; run: () => void }[] = [];
    if (/(desktop|dex|workspace|pc mode)/i.test(normalized)) {
      actions.push({
        label: 'Launch Mobile Desktop Mode',
        sub: 'Open multi-window desktop environment',
        run: () => onNavigate('mobile-desktop'),
      });
    }
    if (/(webcam|camera|video call)/i.test(normalized)) {
      actions.push({
        label: 'Start Webcam Mode',
        sub: 'Stream phone camera to PC',
        run: () => onNavigate('webcam'),
      });
    }
    if (/(mirror|phone screen)/i.test(normalized)) {
      actions.push({
        label: 'Open Phone Mirror',
        sub: 'View and control phone display',
        run: () => onNavigate('phone-mirror'),
      });
    }
    if (/(cast|tv|game|monitor)/i.test(normalized)) {
      actions.push({
        label: 'Cast to TV / External Display',
        sub: 'Open TV & Cast launcher',
        run: () => onNavigate('tv-cast'),
      });
    }
    if (/(cross control|mouse|keyboard|edge)/i.test(normalized)) {
      actions.push({
        label: 'Open Cross Control',
        sub: 'Arrange screens and share cursor',
        run: () => onNavigate('cross-control'),
      });
    }
    if (/(magenta|cobalt|emerald|amber|indigo|slate)/i.test(normalized)) {
      const match = normalized.match(/(magenta|cobalt|emerald|amber|indigo|slate)/i);
      if (match) {
        const theme = match[1].toLowerCase() as AccentTheme;
        actions.push({
          label: `Switch Hello UI accent to ${theme}`,
          sub: 'Update theme palette immediately',
          run: () => {
            onSetAccent(theme);
            onNotify(`Accent changed to ${theme}`);
          },
        });
      }
    }

    const terms = normalized
      .replace(/^(grab|find|show|open|get|search|my|the|for)\s+/g, '')
      .split(/\s+/)
      .filter((t) => t.length > 1);

    const matchesText = (haystack: string) => {
      const h = haystack.toLowerCase();
      if (h.includes(normalized)) return true;
      return terms.length > 0 && terms.some((t) => h.includes(t));
    };

    const matchedFiles = files.filter((f) => matchesText(`${f.name} ${f.folder} ${f.notes} ${f.deviceName}`));
    const matchedShares = shareItems.filter((s) => matchesText(`${s.title} ${s.content} ${s.sourceDeviceName}`));
    const matchedClips = clipboardItems.filter((c) => matchesText(`${c.content} ${c.sourceDeviceName}`));
    const matchedNotifs = notifications.filter((n) => matchesText(`${n.appName} ${n.title} ${n.body}`));

    return { actions, matchedFiles, matchedShares, matchedClips, matchedNotifs };
  }, [clipboardItems, files, normalized, notifications, onNavigate, onNotify, onSetAccent, shareItems]);

  const handleEnter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!results) return;
    if (results.actions.length > 0) {
      results.actions[0].run();
      setOpen(false);
      setQuery('');
    } else if (results.matchedFiles.length > 0) {
      onNavigate('files');
      setOpen(false);
    } else if (results.matchedShares.length > 0) {
      onNavigate('share-hub');
      setOpen(false);
    } else if (results.matchedClips.length > 0) {
      onNavigate('clipboard');
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full max-w-xl">
      <form onSubmit={handleEnter} className="relative flex items-center">
        <Sparkles className="pointer-events-none absolute left-3.5 h-4 w-4 text-indigo-400" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder='Ask Quantum AI... ("grab my receipt", "cast to TV", "open webcam")'
          className="w-full rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2 pl-10 pr-9 text-sm text-[var(--qc-text)] placeholder:text-[var(--qc-text-dim)] outline-none transition focus:border-indigo-400/70 focus:bg-[var(--qc-card-solid)]"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
            className="absolute right-3 rounded-full p-0.5 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {open && results && (
        <div className="qc-card absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
              Quantum AI Cross-Device Search
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
            >
              Close
            </button>
          </div>

          {results.actions.length > 0 && (
            <div className="mb-2 space-y-1">
              {results.actions.map((a, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    a.run();
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-[var(--qc-accent-soft)] px-3 py-2 text-left transition hover:brightness-110"
                >
                  <div>
                    <div className="text-sm font-semibold">{a.label}</div>
                    <div className="text-xs text-[var(--qc-text-muted)]">{a.sub}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-indigo-400" />
                </button>
              ))}
            </div>
          )}

          {results.matchedFiles.length > 0 && (
            <div className="mb-2">
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--qc-text-muted)]">
                Files ({results.matchedFiles.length})
              </div>
              {results.matchedFiles.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onNavigate('files');
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-[var(--qc-surface-2)]"
                >
                  <FileText className="h-4 w-4 shrink-0 text-sky-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{f.name}</div>
                    <div className="truncate text-xs text-[var(--qc-text-muted)]">
                      {f.deviceName} · {f.folder}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {results.matchedShares.length > 0 && (
            <div className="mb-2">
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--qc-text-muted)]">
                Share Hub ({results.matchedShares.length})
              </div>
              {results.matchedShares.slice(0, 3).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onNavigate('share-hub');
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-[var(--qc-surface-2)]"
                >
                  <Share2 className="h-4 w-4 shrink-0 text-violet-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{s.title}</div>
                    <div className="truncate text-xs text-[var(--qc-text-muted)]">{s.content}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {results.matchedClips.length > 0 && (
            <div className="mb-1">
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--qc-text-muted)]">
                Smart Clipboard ({results.matchedClips.length})
              </div>
              {results.matchedClips.slice(0, 3).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onNavigate('clipboard');
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-[var(--qc-surface-2)]"
                >
                  <Clipboard className="h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="truncate">{c.content}</div>
                </button>
              ))}
            </div>
          )}

          {results.actions.length === 0 &&
            results.matchedFiles.length === 0 &&
            results.matchedShares.length === 0 &&
            results.matchedClips.length === 0 &&
            results.matchedNotifs.length === 0 && (
              <div className="flex items-center gap-2 px-3 py-4 text-sm text-[var(--qc-text-muted)]">
                <Search className="h-4 w-4" />
                No matching items yet. Try &ldquo;receipt&rdquo;, &ldquo;webcam&rdquo;, or &ldquo;mobile desktop&rdquo;.
              </div>
            )}
        </div>
      )}
    </div>
  );
};
