import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Laptop, Monitor, Plus, QrCode, RefreshCw, Smartphone, Tablet, Tv, X } from 'lucide-react';
import type { DeviceType } from '../types';

interface PairingModalProps {
  open: boolean;
  onClose: () => void;
  pairingPin: string;
  onRegeneratePin: () => void;
  onRegisterThisDevice: () => Promise<string | null>;
  onPairCustomDevice: (input: {
    name: string;
    type: DeviceType;
    os: string;
    model: string;
    connectionType: 'wifi' | 'usb' | 'cloud';
  }) => Promise<string | null>;
}

export const PairingModal: React.FC<PairingModalProps> = ({
  open,
  onClose,
  pairingPin,
  onRegeneratePin,
  onRegisterThisDevice,
  onPairCustomDevice,
}) => {
  const [tab, setTab] = useState<'qr' | 'manual'>('qr');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState<DeviceType>('phone');
  const [os, setOs] = useState('Android 15');
  const [model, setModel] = useState('Personal Phone');
  const [connectionType, setConnectionType] = useState<'wifi' | 'usb' | 'cloud'>('wifi');
  const [busy, setBusy] = useState(false);

  const pairUrl = `${window.location.origin}/?pair=${pairingPin}`;

  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(pairUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0B0D14', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, pairUrl]);

  if (!open) return null;

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(pairUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const id = await onPairCustomDevice({ name, type, os, model, connectionType });
      if (id) {
        setName('');
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterCurrent = async () => {
    setBusy(true);
    try {
      const id = await onRegisterThisDevice();
      if (id) onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="qc-card w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--qc-border)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="qc-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">Pair New Device</h2>
              <p className="text-xs text-[var(--qc-text-muted)]">
                Connect phones, tablets, PCs, or smart displays to Quantum Connect
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-[var(--qc-text)]"
            aria-label="Close pairing dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[var(--qc-border)] px-6 py-3">
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === 'qr'
                ? 'qc-gradient text-white shadow-md'
                : 'bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]'
            }`}
          >
            QR Code & PIN
          </button>
          <button
            type="button"
            onClick={() => setTab('manual')}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === 'manual'
                ? 'qc-gradient text-white shadow-md'
                : 'bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]'
            }`}
          >
            Add Device Manually
          </button>
        </div>

        <div className="p-6">
          {tab === 'qr' ? (
            <div className="flex flex-col items-center text-center">
              <div className="rounded-3xl bg-white p-4 shadow-lg">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Quantum Connect Pairing QR Code" className="h-48 w-48" />
                ) : (
                  <div className="flex h-48 w-48 items-center justify-center text-slate-500">
                    Generating QR...
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-5 py-3">
                <span className="text-xs uppercase tracking-wider text-[var(--qc-text-muted)]">
                  Pairing PIN
                </span>
                <span className="font-mono text-2xl font-bold tracking-[0.25em] text-[var(--qc-text)]">
                  {pairingPin}
                </span>
                <button
                  type="button"
                  onClick={onRegeneratePin}
                  className="rounded-lg p-1.5 text-[var(--qc-text-muted)] hover:bg-[var(--qc-surface-2)] hover:text-[var(--qc-text)]"
                  title="Generate new PIN"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 max-w-sm text-xs text-[var(--qc-text-muted)]">
                Scan with your phone camera or the Quantum Connect Android app, then sign in with the same Google account to sync live across devices.
              </p>

              <div className="mt-5 flex w-full flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleRegisterCurrent}
                  disabled={busy}
                  className="qc-gradient flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {busy ? 'Registering...' : 'Register This Browser Device'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyPin}
                  className="flex items-center justify-center gap-2 rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-4 py-2.5 text-sm font-medium hover:border-[var(--qc-border-strong)]"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Link Copied' : 'Copy Pair Link'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--qc-text-muted)]">
                  Device Category
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'phone', label: 'Phone', icon: Smartphone },
                      { id: 'pc', label: 'PC / Mac', icon: Laptop },
                      { id: 'tablet', label: 'Tablet', icon: Tablet },
                      { id: 'tv', label: 'TV / Display', icon: Tv },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = type === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setType(item.id);
                          setOs(
                            item.id === 'phone'
                              ? 'Android 15'
                              : item.id === 'pc'
                                ? 'Windows 11'
                                : item.id === 'tablet'
                                  ? 'Android Tablet'
                                  : 'Smart TV / HDMI',
                          );
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-xs font-medium transition ${
                          active
                            ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)] text-[var(--qc-text)]'
                            : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qc-text-muted)]">
                  Device Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. My Edge Ultra, Home Workstation"
                  className="w-full rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--qc-text-muted)]">
                    Operating System
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={os}
                    onChange={(e) => setOs(e.target.value)}
                    className="w-full rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--qc-text-muted)]">
                    Model
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--qc-text-muted)]">
                  Preferred Link
                </label>
                <div className="flex gap-2">
                  {(['wifi', 'usb', 'cloud'] as const).map((conn) => (
                    <button
                      key={conn}
                      type="button"
                      onClick={() => setConnectionType(conn)}
                      className={`flex-1 rounded-xl border py-2 text-xs font-semibold uppercase tracking-wide ${
                        connectionType === conn
                          ? 'border-indigo-400/70 bg-[var(--qc-accent-soft)] text-[var(--qc-text)]'
                          : 'border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
                      }`}
                    >
                      {conn === 'wifi' ? 'Wi-Fi Direct' : conn === 'usb' ? 'USB-C Cable' : 'Cloud Sync'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="qc-gradient flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
              >
                <Monitor className="h-4 w-4" />
                {busy ? 'Pairing...' : 'Save & Pair Device'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
