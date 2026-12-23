import React, { useRef, useState } from 'react';
import {
  Calculator,
  FolderOpen,
  Image,
  LayoutGrid,
  Maximize2,
  NotebookPen,
  Palette,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import type { SyncedFile } from '../types';

interface MobileDesktopViewProps {
  deviceName: string;
  files: SyncedFile[];
  onSaveNoteToShareHub: (title: string, content: string) => void;
}

type DesktopAppId = 'notes' | 'files' | 'gallery' | 'calc' | 'terminal';

interface WindowState {
  id: DesktopAppId;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

const WALLPAPERS = [
  'radial-gradient(circle at 20% 20%, #3b82f6 0%, #1e1b4b 45%, #090b12 100%)',
  'radial-gradient(circle at 80% 25%, #e11d48 0%, #311042 48%, #090b12 100%)',
  'radial-gradient(circle at 30% 80%, #10b981 0%, #0f2942 48%, #090b12 100%)',
  'radial-gradient(circle at 75% 75%, #f59e0b 0%, #2a183b 50%, #090b12 100%)',
];

export const MobileDesktopView: React.FC<MobileDesktopViewProps> = ({
  deviceName,
  files,
  onSaveNoteToShareHub,
}) => {
  const desktopRef = useRef<HTMLDivElement | null>(null);
  const [wallpaperIdx, setWallpaperIdx] = useState(0);
  const [startOpen, setStartOpen] = useState(false);
  const [topZ, setTopZ] = useState(10);
  const [windows, setWindows] = useState<WindowState[]>([
    { id: 'notes', title: 'Quantum Notes', x: 36, y: 28, w: 360, h: 270, z: 2 },
    { id: 'files', title: 'File Station', x: 420, y: 54, w: 360, h: 270, z: 3 },
  ]);

  const [noteTitle, setNoteTitle] = useState('Desktop Scratchpad');
  const [noteBody, setNoteBody] = useState(
    'Draft notes in Mobile Desktop mode and push them straight to Share Hub across your devices.',
  );
  const [calcExpr, setCalcExpr] = useState('128 * 4');
  const [calcResult, setCalcResult] = useState('512');
  const [termLines, setTermLines] = useState<string[]>([
    'Quantum Mobile Desktop v1.0 — Ready',
    `Attached device: ${deviceName}`,
    'Type "help" for available commands.',
  ]);
  const [termInput, setTermInput] = useState('');

  const dragRef = useRef<{ id: DesktopAppId; offsetX: number; offsetY: number } | null>(null);

  const openApp = (id: DesktopAppId) => {
    setStartOpen(false);
    const nextZ = topZ + 1;
    setTopZ(nextZ);
    setWindows((prev) => {
      if (prev.some((w) => w.id === id)) {
        return prev.map((w) => (w.id === id ? { ...w, z: nextZ } : w));
      }
      const titles: Record<DesktopAppId, string> = {
        notes: 'Quantum Notes',
        files: 'File Station',
        gallery: 'Gallery',
        calc: 'Calculator',
        terminal: 'Quantum Shell',
      };
      const offset = prev.length * 28;
      return [
        ...prev,
        { id, title: titles[id], x: 48 + offset, y: 36 + offset, w: 360, h: 280, z: nextZ },
      ];
    });
  };

  const focusWindow = (id: DesktopAppId) => {
    const nextZ = topZ + 1;
    setTopZ(nextZ);
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, z: nextZ } : w)));
  };

  const closeWindow = (id: DesktopAppId) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
  };

  const handlePointerDownHeader = (e: React.PointerEvent, win: WindowState) => {
    focusWindow(win.id);
    dragRef.current = {
      id: win.id,
      offsetX: e.clientX - win.x,
      offsetY: e.clientY - win.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === drag.id
          ? {
              ...w,
              x: Math.max(8, e.clientX - drag.offsetX),
              y: Math.max(8, e.clientY - drag.offsetY),
            }
          : w,
      ),
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const evaluateCalc = (expr: string) => {
    const safe = expr.replace(/[^0-9+\-*/().\s]/g, '');
    try {
      const fn = new Function(`"use strict"; return (${safe});`);
      const out = fn();
      setCalcResult(String(out));
    } catch {
      setCalcResult('Error');
    }
  };

  const runTerminalCmd = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = termInput.trim();
    if (!cmd) return;
    let reply = `Executed: ${cmd}`;
    if (cmd === 'help') reply = 'Commands: status, devices, files, clear, date';
    else if (cmd === 'status') reply = `Mobile Desktop active · Linked to ${deviceName} · 60Hz`;
    else if (cmd === 'files') reply = `${files.length} synced file(s) available in File Station`;
    else if (cmd === 'date') reply = new Date().toString();
    else if (cmd === 'clear') {
      setTermLines([]);
      setTermInput('');
      return;
    }
    setTermLines((prev) => [...prev, `$ ${cmd}`, reply]);
    setTermInput('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Mobile Desktop</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Full floating multi-window desktop environment modeled after Motorola Ready For / Smart Connect
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWallpaperIdx((i) => (i + 1) % WALLPAPERS.length)}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--qc-border-strong)]"
          >
            <Palette className="h-3.5 w-3.5 text-indigo-400" />
            Wallpaper
          </button>
          <button
            type="button"
            onClick={() => desktopRef.current?.requestFullscreen?.().catch(() => {})}
            className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Enter Fullscreen Desktop
          </button>
        </div>
      </div>

      {/* Desktop Canvas */}
      <div
        ref={desktopRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ background: WALLPAPERS[wallpaperIdx] }}
        className="relative flex h-[620px] w-full flex-col overflow-hidden rounded-3xl border border-white/15 shadow-2xl select-none"
      >
        {/* Desktop Shortcut Icons */}
        <div className="relative flex-1 overflow-hidden p-4">
          <div className="flex flex-col gap-3">
            {(
              [
                { id: 'notes', label: 'Notes', icon: NotebookPen },
                { id: 'files', label: 'Files', icon: FolderOpen },
                { id: 'gallery', label: 'Gallery', icon: Image },
                { id: 'calc', label: 'Calculator', icon: Calculator },
                { id: 'terminal', label: 'Shell', icon: Terminal },
              ] as const
            ).map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <button
                  key={shortcut.id}
                  type="button"
                  onDoubleClick={() => openApp(shortcut.id)}
                  onClick={() => openApp(shortcut.id)}
                  className="flex w-20 flex-col items-center gap-1 rounded-2xl p-2 text-white/90 transition hover:bg-white/15"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-black/40 ring-1 ring-white/20 backdrop-blur-md">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-[11px] font-medium drop-shadow">{shortcut.label}</span>
                </button>
              );
            })}
          </div>

          {/* Draggable Windows */}
          {windows.map((win) => (
            <div
              key={win.id}
              onPointerDown={() => focusWindow(win.id)}
              style={{
                left: win.x,
                top: win.y,
                width: win.w,
                height: win.h,
                zIndex: win.z,
              }}
              className="absolute flex max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#101420]/95 text-white shadow-2xl backdrop-blur-xl"
            >
              <div
                onPointerDown={(e) => handlePointerDownHeader(e, win)}
                className="flex cursor-grab items-center justify-between border-b border-white/10 bg-white/5 px-3.5 py-2 active:cursor-grabbing"
              >
                <span className="text-xs font-semibold">{win.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeWindow(win.id);
                  }}
                  className="rounded-md p-1 text-white/70 hover:bg-rose-500/30 hover:text-white"
                  aria-label={`Close ${win.title}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-3 text-xs select-text">
                {win.id === 'notes' && (
                  <div className="flex h-full flex-col gap-2">
                    <input
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      className="rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs font-semibold text-white outline-none"
                    />
                    <textarea
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      className="flex-1 resize-none rounded-lg border border-white/15 bg-black/30 p-2.5 text-xs text-white/90 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onSaveNoteToShareHub(noteTitle, noteBody)}
                      className="qc-gradient rounded-lg py-1.5 text-xs font-semibold text-white"
                    >
                      Send Note to Share Hub
                    </button>
                  </div>
                )}

                {win.id === 'files' && (
                  <div className="space-y-1.5">
                    {files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-2"
                      >
                        <span className="truncate font-medium">{f.name}</span>
                        <span className="text-[10px] text-white/60">{f.folder}</span>
                      </div>
                    ))}
                    {files.length === 0 && (
                      <div className="py-8 text-center text-white/50">No synced files yet</div>
                    )}
                  </div>
                )}

                {win.id === 'gallery' && (
                  <div className="grid grid-cols-2 gap-2">
                    {files
                      .filter((f) => f.mimeType.startsWith('image/'))
                      .map((img) => (
                        <div key={img.id} className="overflow-hidden rounded-xl border border-white/10 bg-black/40 p-2">
                          <img src={img.dataUrl} alt={img.name} className="h-24 w-full object-contain" />
                          <div className="mt-1 truncate text-[10px] text-white/80">{img.name}</div>
                        </div>
                      ))}
                    {files.filter((f) => f.mimeType.startsWith('image/')).length === 0 && (
                      <div className="col-span-2 py-8 text-center text-white/50">
                        Upload photos or webcam snapshots to see them here.
                      </div>
                    )}
                  </div>
                )}

                {win.id === 'calc' && (
                  <div className="flex h-full flex-col justify-between gap-2">
                    <div className="rounded-xl bg-black/40 p-3 text-right">
                      <input
                        value={calcExpr}
                        onChange={(e) => {
                          setCalcExpr(e.target.value);
                          evaluateCalc(e.target.value);
                        }}
                        className="w-full bg-transparent text-right font-mono text-xs text-white/70 outline-none"
                      />
                      <div className="mt-1 font-mono text-2xl font-bold text-indigo-300">
                        {calcResult}
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', 'C', '+'].map(
                        (btn) => (
                          <button
                            key={btn}
                            type="button"
                            onClick={() => {
                              const next = btn === 'C' ? '' : calcExpr + btn;
                              setCalcExpr(next);
                              if (next) evaluateCalc(next);
                              else setCalcResult('0');
                            }}
                            className="rounded-lg bg-white/10 py-2 font-mono font-semibold hover:bg-white/20"
                          >
                            {btn}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {win.id === 'terminal' && (
                  <div className="flex h-full flex-col font-mono">
                    <div className="flex-1 space-y-1 overflow-auto text-[11px] text-emerald-300">
                      {termLines.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                    <form onSubmit={runTerminalCmd} className="mt-2 flex gap-1.5">
                      <span className="text-indigo-400">$</span>
                      <input
                        value={termInput}
                        onChange={(e) => setTermInput(e.target.value)}
                        placeholder="Enter command..."
                        className="flex-1 bg-transparent text-[11px] text-white outline-none"
                      />
                    </form>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Start Menu Popover */}
          {startOpen && (
            <div className="absolute bottom-3 left-3 z-50 w-64 rounded-2xl border border-white/20 bg-[#111524]/95 p-3 text-white shadow-2xl backdrop-blur-xl">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                Quantum Mobile Desktop
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'notes', label: 'Notes' },
                    { id: 'files', label: 'File Station' },
                    { id: 'gallery', label: 'Gallery' },
                    { id: 'calc', label: 'Calculator' },
                    { id: 'terminal', label: 'Shell' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openApp(item.id)}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left text-xs font-medium hover:bg-white/20"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Taskbar */}
        <div className="flex items-center justify-between border-t border-white/15 bg-black/65 px-4 py-2 text-white backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStartOpen((s) => !s)}
              className="qc-gradient flex h-8 w-8 items-center justify-center rounded-xl text-white shadow"
              title="App Launcher"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            {windows.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => focusWindow(w.id)}
                className="rounded-lg bg-white/10 px-3 py-1 text-xs font-medium hover:bg-white/20"
              >
                {w.title}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-white/80">
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
            <span>{deviceName}</span>
            <span className="font-mono">
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
