import React, { useState } from 'react';
import { Cast, Gamepad2, Monitor, Smartphone, Tv, Video } from 'lucide-react';
import type { NavSection } from '../types';

interface TvCastViewProps {
  deviceName: string;
  onNavigate: (section: NavSection) => void;
  onNotify: (msg: string) => void;
}

export const TvCastView: React.FC<TvCastViewProps> = ({ deviceName, onNavigate, onNotify }) => {
  const [activeMode, setActiveMode] = useState<'desktop' | 'tv' | 'chat' | 'game' | 'mirror'>('tv');

  const modes = [
    {
      id: 'desktop' as const,
      title: 'Mobile Desktop',
      subtitle: 'Turn any TV or HDMI display into a full desktop PC',
      icon: Monitor,
      gradient: 'from-blue-500 to-indigo-600',
      action: () => onNavigate('mobile-desktop'),
    },
    {
      id: 'tv' as const,
      title: 'TV & Cinema',
      subtitle: 'Big-button media launcher for streaming apps & movies',
      icon: Tv,
      gradient: 'from-rose-500 to-pink-600',
      action: () => {
        setActiveMode('tv');
        onNotify(`TV Cinema Mode active on ${deviceName}`);
      },
    },
    {
      id: 'chat' as const,
      title: 'Video Chat',
      subtitle: 'Use phone lenses on the big screen with auto-tracking',
      icon: Video,
      gradient: 'from-emerald-500 to-teal-600',
      action: () => onNavigate('webcam'),
    },
    {
      id: 'game' as const,
      title: 'Game Mode',
      subtitle: 'Low-latency controller-friendly big-screen launcher',
      icon: Gamepad2,
      gradient: 'from-violet-500 to-purple-600',
      action: () => {
        setActiveMode('game');
        onNotify('Game Mode enabled: 60Hz low-latency cast profile');
      },
    },
    {
      id: 'mirror' as const,
      title: 'Mirror Display',
      subtitle: 'Instant wireless screen mirroring over Wi-Fi / Miracast',
      icon: Smartphone,
      gradient: 'from-sky-500 to-cyan-500',
      action: () => onNavigate('phone-mirror'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="qc-card qc-hero-aurora p-6">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300">
              <Cast className="h-3.5 w-3.5" />
              External Display & Smart TV Hub
            </div>
            <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight">
              Choose Your Big-Screen Experience
            </h1>
            <p className="mt-1 text-sm text-[var(--qc-text-muted)]">
              Connect via USB-C HDMI, wireless Miracast, or open Quantum Connect in your Smart TV browser.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-3 text-right">
            <div className="text-[11px] uppercase tracking-wider text-[var(--qc-text-muted)]">
              Active Profile
            </div>
            <div className="font-display text-lg font-bold capitalize text-indigo-400">
              {activeMode} Mode
            </div>
          </div>
        </div>
      </div>

      {/* Big-Button Motorola Smart Connect TV Tiles */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {modes.map((m) => {
          const Icon = m.icon;
          const selected = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={m.action}
              className={`qc-card qc-card-interactive flex flex-col items-start p-6 text-left ${
                selected ? 'border-indigo-400/70 ring-1 ring-indigo-400/40' : ''
              }`}
            >
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br ${m.gradient} text-white shadow-xl`}
              >
                <Icon className="h-8 w-8" />
              </div>
              <h2 className="font-display mt-5 text-xl font-bold">{m.title}</h2>
              <p className="mt-1.5 text-sm text-[var(--qc-text-muted)]">{m.subtitle}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
