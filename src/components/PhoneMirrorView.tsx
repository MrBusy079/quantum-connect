import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Cast,
  Circle,
  Maximize2,
  MonitorUp,
  Power,
  RotateCw,
  Smartphone,
  Square,
  StopCircle,
  Triangle,
  Volume1,
  Volume2,
} from 'lucide-react';
import type { BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import { useWebRtcStream } from '../hooks/useWebRtcStream';
import type { PairedDevice, RtcSession } from '../types';

interface PhoneMirrorViewProps {
  selectedDevice: PairedDevice | null;
  rtcSessions: RtcSession[];
  bridgeStatus: BridgeStatus;
  onEnsureAuth: () => Promise<unknown>;
  onSaveScreenshot: (dataUrl: string, name: string) => void;
  onNotify: (msg: string) => void;
}

export const PhoneMirrorView: React.FC<PhoneMirrorViewProps> = ({
  selectedDevice,
  rtcSessions,
  bridgeStatus,
  onEnsureAuth,
  onSaveScreenshot,
  onNotify,
}) => {
  const rtc = useWebRtcStream();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [landscape, setLandscape] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const [volume, setVolume] = useState(72);

  const activeMirrorSessions = rtcSessions.filter(
    (s) => (s.kind === 'mirror' || s.kind === 'cast') && s.status !== 'ended',
  );

  const liveStream = rtc.remoteStream || rtc.localStream;

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = liveStream;
    }
  }, [liveStream]);

  const handleBroadcastScreen = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 60 },
        audio: true,
      });
      await onEnsureAuth();
      await rtc.startHosting(
        stream,
        'mirror',
        selectedDevice?.id ?? 'browser-host',
        selectedDevice?.name ?? 'This Device',
      );
      onNotify('Live mirror stream started — open Quantum Connect on another device to view');
    } catch {
      onNotify('Screen capture was canceled or is unsupported in this browser.');
    }
  };

  const handleJoinSession = async (session: RtcSession) => {
    await rtc.joinSession(session, selectedDevice?.id ?? 'viewer');
    onNotify(`Connected to ${session.hostDeviceName} mirror stream`);
  };

  const handleCaptureScreenshot = () => {
    const video = videoRef.current;
    if (video && liveStream && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth, 640);
      canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        onSaveScreenshot(dataUrl, `Phone_Mirror_${Date.now()}.jpg`);
        return;
      }
    }
    onNotify('Start a live mirror stream first to capture a screenshot.');
  };

  const handleFullscreen = () => {
    frameRef.current?.requestFullscreen?.().catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Phone Mirror</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Mirror and control <span className="font-semibold text-[var(--qc-text)]">{selectedDevice?.name ?? 'your phone'}</span> in real time
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!liveStream ? (
            <button
              type="button"
              onClick={handleBroadcastScreen}
              className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
            >
              <MonitorUp className="h-4 w-4" />
              Broadcast This Screen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => rtc.stopStream()}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40"
            >
              <StopCircle className="h-4 w-4" />
              Stop Mirror ({rtc.connectionState})
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (bridgeStatus.connected && bridgeStatus.adbDevices.length > 0) {
                bridgeClient.launchScrcpyMirror(bridgeStatus.adbDevices[0].serial);
                onNotify('Launched low-latency native scrcpy mirror via PC Bridge');
              } else {
                onNotify('Connect PC Bridge with an Android phone (USB/Wi-Fi ADB) for native scrcpy mirroring');
              }
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 text-xs font-semibold hover:border-[var(--qc-border-strong)]"
          >
            <Smartphone className="h-4 w-4 text-sky-400" />
            Native ADB / scrcpy Mirror
          </button>
        </div>
      </div>

      {/* Live Incoming Peer Sessions */}
      {activeMirrorSessions.length > 0 && (
        <div className="qc-card p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Cast className="h-4 w-4" />
            Live Mirror Streams Available on Your Account
          </div>
          <div className="flex flex-wrap gap-2">
            {activeMirrorSessions.map((session) => (
              <button
                key={session.id}
                type="button"
                onClick={() => handleJoinSession(session)}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                View {session.hostDeviceName} ({session.status})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mirror Viewport + Hardware Control Rail */}
      <div className="flex flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
        <div
          ref={frameRef}
          className={`qc-card relative flex flex-col overflow-hidden border-2 border-[var(--qc-border-strong)] bg-black shadow-2xl transition-all duration-300 ${
            landscape ? 'aspect-video w-full max-w-3xl' : 'aspect-[9/19] w-full max-w-[330px]'
          }`}
        >
          {/* Phone Status Bar */}
          <div className="flex items-center justify-between bg-black/80 px-4 py-2 text-[11px] font-medium text-white/80">
            <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <div className="h-3 w-3 rounded-full bg-slate-800 ring-1 ring-white/15" />
            <span>
              {selectedDevice?.battery ?? 88}% · {volume}% Vol
            </span>
          </div>

          {/* Screen Canvas */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#13182e] to-[#1e1b4b]">
            {!screenOn ? (
              <div className="text-center text-xs text-slate-500">
                <Power className="mx-auto mb-2 h-8 w-8 opacity-40" />
                Display asleep — press Power to wake
              </div>
            ) : liveStream ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={rtc.role === 'host'}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center px-6 text-center">
                <div className="qc-gradient mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-xl">
                  <Smartphone className="h-8 w-8" />
                </div>
                <div className="font-display text-lg font-bold text-white">
                  {selectedDevice?.name ?? 'Phone Ready'}
                </div>
                <p className="mt-1.5 text-xs text-slate-300">
                  Start <strong>Broadcast This Screen</strong> on your phone or click <strong>Native ADB / scrcpy Mirror</strong> via PC Bridge to stream live at 60 FPS.
                </p>
                <div className="mt-5 grid w-full grid-cols-3 gap-2">
                  {['Messages', 'Gallery', 'Camera', 'Maps', 'Music', 'Notes'].map((app) => (
                    <button
                      key={app}
                      type="button"
                      onClick={() => onNotify(`Tapped ${app} on ${selectedDevice?.name ?? 'Phone'}`)}
                      className="rounded-xl bg-white/10 px-2 py-2.5 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      {app}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Android Navigation Bar */}
          <div className="flex items-center justify-around bg-black/90 px-6 py-3 text-white/80">
            <button
              type="button"
              onClick={() => onNotify('Sent Android Back')}
              className="rounded-lg p-2 hover:bg-white/10"
              aria-label="Back"
            >
              <Triangle className="h-4 w-4 -rotate-90" />
            </button>
            <button
              type="button"
              onClick={() => onNotify('Sent Android Home')}
              className="rounded-lg p-2 hover:bg-white/10"
              aria-label="Home"
            >
              <Circle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNotify('Opened Android Recents')}
              className="rounded-lg p-2 hover:bg-white/10"
              aria-label="Recents"
            >
              <Square className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Side Hardware Controls */}
        <div className="qc-card flex w-full max-w-xs flex-col gap-2.5 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--qc-text-muted)]">
            Device Controls
          </div>
          <button
            type="button"
            onClick={() => setLandscape((l) => !l)}
            className="flex items-center gap-3 rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--qc-card-hover)]"
          >
            <RotateCw className="h-4 w-4 text-indigo-400" />
            Rotate ({landscape ? 'Landscape' : 'Portrait'})
          </button>
          <button
            type="button"
            onClick={() => setScreenOn((s) => !s)}
            className="flex items-center gap-3 rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--qc-card-hover)]"
          >
            <Power className="h-4 w-4 text-amber-400" />
            {screenOn ? 'Sleep Screen' : 'Wake Screen'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVolume((v) => Math.max(0, v - 10))}
              className="flex items-center justify-center gap-2 rounded-xl bg-[var(--qc-surface-2)] py-2.5 text-xs font-semibold hover:bg-[var(--qc-card-hover)]"
            >
              <Volume1 className="h-4 w-4" /> Vol −
            </button>
            <button
              type="button"
              onClick={() => setVolume((v) => Math.min(100, v + 10))}
              className="flex items-center justify-center gap-2 rounded-xl bg-[var(--qc-surface-2)] py-2.5 text-xs font-semibold hover:bg-[var(--qc-card-hover)]"
            >
              <Volume2 className="h-4 w-4" /> Vol +
            </button>
          </div>
          <button
            type="button"
            onClick={handleCaptureScreenshot}
            className="flex items-center gap-3 rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--qc-card-hover)]"
          >
            <Camera className="h-4 w-4 text-emerald-400" />
            Screenshot to File Station
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            className="flex items-center gap-3 rounded-xl bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm font-medium hover:bg-[var(--qc-card-hover)]"
          >
            <Maximize2 className="h-4 w-4 text-sky-400" />
            Fullscreen Viewport
          </button>
        </div>
      </div>
    </div>
  );
};
