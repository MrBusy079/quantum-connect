import React, { useState } from 'react';
import { Copy, Keyboard, Laptop, Monitor, MousePointer2, Smartphone } from 'lucide-react';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import type { CrossControlEdge, CrossControlMode, PairedDevice } from '../types';

interface CrossControlViewProps {
  selectedDevice: PairedDevice | null;
  bridgeStatus: BridgeStatus;
  onUpdateCrossControl: (deviceId: string, edge: CrossControlEdge, mode: CrossControlMode) => void;
  onNotify: (msg: string) => void;
}

export const CrossControlView: React.FC<CrossControlViewProps> = ({
  selectedDevice,
  bridgeStatus,
  onUpdateCrossControl,
  onNotify,
}) => {
  const [edge, setEdge] = useState<CrossControlEdge>(selectedDevice?.crossControlEdge ?? 'right');
  const [mode, setMode] = useState<CrossControlMode>(selectedDevice?.crossControlMode ?? 'shared');
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; activeScreen: 'pc' | 'phone' }>({
    x: 42,
    y: 50,
    activeScreen: 'pc',
  });
  const [typedText, setTypedText] = useState('');

  const handleApply = () => {
    if (selectedDevice) {
      onUpdateCrossControl(selectedDevice.id, edge, mode);
    }
  };

  const handlePadMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    let onPhone = false;
    if (edge === 'right' && xPct > 65) onPhone = true;
    else if (edge === 'left' && xPct < 35) onPhone = true;
    else if (edge === 'top' && yPct < 35) onPhone = true;
    else if (edge === 'bottom' && yPct > 65) onPhone = true;

    setCursorPos({ x: xPct, y: yPct, activeScreen: onPhone ? 'phone' : 'pc' });

    if (onPhone && bridgeStatus.connected) {
      bridgeClient.sendCrossControlEvent(Math.round(xPct), Math.round(yPct), 'move');
    }
  };

  const handleSendKeystroke = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    if (bridgeStatus.connected) {
      bridgeClient.sendCrossControlEvent(0, 0, 'key', typedText);
      onNotify(`Forwarded keyboard text to ${selectedDevice?.name ?? 'Phone'} via PC Bridge`);
    } else {
      onNotify(`Cross Control input queued for ${selectedDevice?.name ?? 'Phone'}: "${typedText}"`);
    }
    setTypedText('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Cross Control</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Glide one mouse and keyboard seamlessly across your PC, phone, and tablet — or extend your display
          </p>
        </div>

        <button
          type="button"
          onClick={handleApply}
          className="qc-gradient inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          <MousePointer2 className="h-4 w-4" />
          Save Screen Arrangement
        </button>
      </div>

      {/* Mode Selector (Exact Smart Connect 3 Modes) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(
          [
            {
              id: 'shared',
              title: 'Shared Mouse & Keyboard',
              desc: 'Move your cursor off the screen edge onto your phone or tablet.',
              icon: MousePointer2,
            },
            {
              id: 'extend',
              title: 'Extend Display',
              desc: 'Use your phone or tablet as a wireless second monitor.',
              icon: Monitor,
            },
            {
              id: 'duplicate',
              title: 'Duplicate Display',
              desc: 'Mirror your PC desktop onto your tablet or phone.',
              icon: Copy,
            },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`qc-card flex items-start gap-3.5 p-4 text-left transition ${
                active ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)]' : ''
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  active ? 'qc-gradient text-white' : 'bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">{m.title}</div>
                <div className="mt-0.5 text-xs text-[var(--qc-text-muted)]">{m.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Visual Arrangement Editor + Live Glide Pad */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="qc-card p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">Display Position & Live Cursor Glide</div>
              <div className="text-xs text-[var(--qc-text-muted)]">
                Choose where your phone sits relative to your PC monitor, then glide your cursor across the canvas below
              </div>
            </div>
            <div className="flex gap-1.5">
              {(['left', 'right', 'top', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setEdge(pos)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    edge === pos
                      ? 'qc-gradient text-white'
                      : 'border border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          <div
            onMouseMove={handlePadMove}
            className="relative flex h-72 w-full cursor-crosshair items-center justify-center overflow-hidden rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-bg)] p-6"
          >
            <div
              className={`flex items-center justify-center gap-4 ${
                edge === 'left'
                  ? 'flex-row-reverse'
                  : edge === 'right'
                    ? 'flex-row'
                    : edge === 'top'
                      ? 'flex-col-reverse'
                      : 'flex-col'
              }`}
            >
              {/* PC Monitor */}
              <div
                className={`flex h-36 w-56 flex-col items-center justify-center rounded-2xl border-2 transition ${
                  cursorPos.activeScreen === 'pc'
                    ? 'border-indigo-400 bg-indigo-500/15 shadow-lg'
                    : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)]'
                }`}
              >
                <Laptop className="h-8 w-8 text-indigo-400" />
                <div className="mt-2 text-xs font-bold">Primary PC Display</div>
                <div className="text-[10px] text-[var(--qc-text-muted)]">1920 × 1080</div>
              </div>

              {/* Paired Phone / Tablet */}
              <div
                className={`flex h-28 w-20 flex-col items-center justify-center rounded-2xl border-2 transition ${
                  cursorPos.activeScreen === 'phone'
                    ? 'border-emerald-400 bg-emerald-500/20 shadow-lg'
                    : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)]'
                }`}
              >
                <Smartphone className="h-6 w-6 text-emerald-400" />
                <div className="mt-1 px-1 text-center text-[10px] font-semibold">
                  {selectedDevice?.name.split(' ')[0] ?? 'Phone'}
                </div>
              </div>
            </div>

            {/* Active Target Indicator */}
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white">
              Cursor Target:{' '}
              <span className={cursorPos.activeScreen === 'phone' ? 'text-emerald-400' : 'text-indigo-300'}>
                {cursorPos.activeScreen === 'phone'
                  ? `${selectedDevice?.name ?? 'Phone'} (${mode})`
                  : 'Primary PC'}
              </span>
            </div>
          </div>
        </div>

        {/* Shared Keyboard Forwarding */}
        <div className="qc-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold">
              <Keyboard className="h-4 w-4 text-indigo-400" />
              Shared Keyboard Relay
            </div>
            <p className="mt-1 text-xs text-[var(--qc-text-muted)]">
              Send text directly to the active input field on {selectedDevice?.name ?? 'your paired phone'}.
            </p>
            <form onSubmit={handleSendKeystroke} className="mt-4 space-y-3">
              <textarea
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Type text to inject on your phone..."
                className="h-28 w-full resize-none rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-3 text-sm outline-none focus:border-indigo-400"
              />
              <button
                type="submit"
                className="qc-gradient w-full rounded-full py-2.5 text-xs font-semibold text-white shadow"
              >
                Type on {selectedDevice?.name ?? 'Phone'}
              </button>
            </form>
          </div>

          <div className="mt-4 rounded-xl bg-[var(--qc-surface-2)] p-3 text-[11px] text-[var(--qc-text-muted)]">
            {bridgeStatus.connected
              ? 'PC Bridge connected: edge transitions forward real input events to ADB/OS.'
              : 'Tip: Run the Local PC Companion Bridge to capture global mouse edges across your entire desktop.'}
          </div>
        </div>
      </div>
    </div>
  );
};
