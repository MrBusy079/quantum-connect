import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Sliders,
  Sparkles,
  StopCircle,
  Video,
} from 'lucide-react';
import { useWebRtcStream } from '../hooks/useWebRtcStream';
import type { PairedDevice, RtcSession } from '../types';

interface WebcamViewProps {
  selectedDevice: PairedDevice | null;
  rtcSessions: RtcSession[];
  onEnsureAuth: () => Promise<unknown>;
  onSaveSnapshot: (dataUrl: string, name: string) => void;
  onNotify: (msg: string) => void;
}

export const WebcamView: React.FC<WebcamViewProps> = ({
  selectedDevice,
  rtcSessions,
  onEnsureAuth,
  onSaveSnapshot,
  onNotify,
}) => {
  const rtc = useWebRtcStream();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '4k'>('1080p');
  const [mirror, setMirror] = useState(true);
  const [autoTrack, setAutoTrack] = useState(true);
  const [blurLevel, setBlurLevel] = useState(0);
  const [muted, setMuted] = useState(false);

  const liveStream = rtc.remoteStream || rtc.localStream;
  const activeWebcamSessions = rtcSessions.filter(
    (s) => s.kind === 'webcam' && s.status !== 'ended',
  );

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = liveStream;
    }
  }, [liveStream]);

  const startWebcam = async (broadcastToPeers: boolean) => {
    const dims =
      resolution === '4k'
        ? { width: 3840, height: 2160 }
        : resolution === '1080p'
          ? { width: 1920, height: 1080 }
          : { width: 1280, height: 720 };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: dims.width }, height: { ideal: dims.height } },
        audio: !muted,
      });

      if (broadcastToPeers) {
        await onEnsureAuth();
        await rtc.startHosting(
          stream,
          'webcam',
          selectedDevice?.id ?? 'camera-host',
          selectedDevice?.name ?? 'Phone Camera',
        );
        onNotify('Live Webcam broadcast active — join from your PC to receive the feed');
      } else {
        await rtc.startLocalOnlyPreview(stream);
        onNotify('Local webcam preview started');
      }
    } catch {
      onNotify('Camera permission denied or no camera device detected on this machine.');
    }
  };

  const toggleAudio = () => {
    setMuted((prev) => {
      const next = !prev;
      liveStream?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !liveStream || video.videoWidth === 0) {
      onNotify('Start the camera first to capture a snapshot.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(video.videoWidth, 640);
    canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      onSaveSnapshot(dataUrl, `Quantum_Webcam_${Date.now()}.jpg`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Webcam Mode</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Use your phone&apos;s high-resolution camera as a PC webcam with framing, blur, and live peer streaming
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!liveStream ? (
            <>
              <button
                type="button"
                onClick={() => startWebcam(true)}
                className="qc-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
              >
                <Radio className="h-4 w-4" />
                Broadcast Camera to PC
              </button>
              <button
                type="button"
                onClick={() => startWebcam(false)}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2 text-xs font-semibold"
              >
                <Video className="h-4 w-4 text-emerald-400" />
                Local Camera Preview
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => rtc.stopStream()}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40"
            >
              <StopCircle className="h-4 w-4" />
              Stop Webcam ({rtc.connectionState})
            </button>
          )}
        </div>
      </div>

      {activeWebcamSessions.length > 0 && (
        <div className="qc-card p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Active Phone Camera Feeds
          </div>
          <div className="flex flex-wrap gap-2">
            {activeWebcamSessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => rtc.joinSession(s, selectedDevice?.id ?? 'pc-viewer')}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Camera className="h-3.5 w-3.5" />
                Connect to {s.hostDeviceName} Webcam
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live Camera Canvas */}
        <div className="qc-card relative flex aspect-video items-center justify-center overflow-hidden bg-black lg:col-span-2">
          {liveStream ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={rtc.role === 'host' || muted}
                style={{
                  transform: `${mirror ? 'scaleX(-1)' : ''} ${autoTrack ? 'scale(1.06)' : 'scale(1)'}`,
                  filter: blurLevel > 0 ? `blur(${blurLevel * 0.25}px) contrast(1.04)` : undefined,
                }}
                className="h-full w-full object-cover transition duration-300"
              />
              {autoTrack && (
                <div className="pointer-events-none absolute inset-8 rounded-3xl border border-emerald-400/40">
                  <span className="absolute left-3 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Subject Auto-Tracking Active
                  </span>
                </div>
              )}
              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 text-xs text-white backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                LIVE · {resolution.toUpperCase()} · {facingMode === 'user' ? 'Front Lens' : 'Rear Main'}
              </div>
            </>
          ) : (
            <div className="px-6 text-center">
              <div className="qc-gradient mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-xl">
                <Camera className="h-8 w-8" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">Ready for Video Calls</h3>
              <p className="mt-1 max-w-md text-xs text-slate-300">
                Click <strong>Broadcast Camera to PC</strong> on your phone to stream over WebRTC, or start a local camera test right here.
              </p>
            </div>
          )}
        </div>

        {/* Smart Connect Webcam Controls */}
        <div className="qc-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--qc-text-muted)]">
            <Sliders className="h-4 w-4 text-indigo-400" />
            Camera Studio Controls
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--qc-text-muted)]">
              Video Quality
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['720p', '1080p', '4k'] as const).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResolution(res)}
                  className={`rounded-xl border py-2 text-xs font-semibold uppercase ${
                    resolution === res
                      ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)]'
                      : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setFacingMode((f) => (f === 'user' ? 'environment' : 'user'))}
              className="flex items-center justify-center gap-2 rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2.5 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {facingMode === 'user' ? 'Front Lens' : 'Rear Lens'}
            </button>
            <button
              type="button"
              onClick={() => setMirror((m) => !m)}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
                mirror
                  ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)]'
                  : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Mirror
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutoTrack((a) => !a)}
            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              autoTrack
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Subject Tracking
            </span>
            <span>{autoTrack ? 'ON' : 'OFF'}</span>
          </button>

          <div>
            <div className="mb-1 flex justify-between text-xs text-[var(--qc-text-muted)]">
              <span>Soft Focus / Privacy Blur</span>
              <span>{blurLevel}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={blurLevel}
              onChange={(e) => setBlurLevel(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={toggleAudio}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2.5 text-xs font-semibold"
            >
              {muted ? <MicOff className="h-4 w-4 text-rose-400" /> : <Mic className="h-4 w-4 text-emerald-400" />}
              {muted ? 'Muted' : 'Mic On'}
            </button>
            <button
              type="button"
              onClick={capturePhoto}
              className="qc-gradient flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white shadow"
            >
              <Camera className="h-4 w-4" />
              Snapshot
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
