import type {
  ClipboardItem,
  DeviceNotification,
  PairedDevice,
  PhoneAppEntry,
  ShareItem,
  SyncedFile,
} from '../types';

export const DEFAULT_DASHBOARD_TILES = [
  'mobile-desktop',
  'app-streaming',
  'phone-mirror',
  'webcam',
  'cross-control',
  'share-hub',
  'clipboard',
  'files',
  'notifications',
  'tv-cast',
];

export const PHONE_APPS: PhoneAppEntry[] = [
  { id: 'messages', name: 'Messages', packageName: 'com.google.android.apps.messaging', category: 'Social', color: '#3B82F6', icon: '💬', pinned: true, badgeCount: 2 },
  { id: 'whatsapp', name: 'WhatsApp', packageName: 'com.whatsapp', category: 'Social', color: '#10B981', icon: '📱', pinned: true, badgeCount: 5 },
  { id: 'chrome', name: 'Chrome', packageName: 'com.android.chrome', category: 'Productivity', color: '#F59E0B', icon: '🌐', pinned: true },
  { id: 'photos', name: 'Gallery', packageName: 'com.google.android.apps.photos', category: 'Media', color: '#EC4899', icon: '🖼️', pinned: true },
  { id: 'spotify', name: 'Spotify', packageName: 'com.spotify.music', category: 'Media', color: '#22C55E', icon: '🎵', pinned: true },
  { id: 'notes', name: 'Quantum Notes', packageName: 'com.quantum.notes', category: 'Productivity', color: '#6366F1', icon: '📝', pinned: true },
  { id: 'youtube', name: 'YouTube', packageName: 'com.google.android.youtube', category: 'Media', color: '#EF4444', icon: '▶️' },
  { id: 'calendar', name: 'Calendar', packageName: 'com.google.android.calendar', category: 'Productivity', color: '#0EA5E9', icon: '📅' },
  { id: 'slack', name: 'Slack', packageName: 'com.Slack', category: 'Social', color: '#8B5CF6', icon: '⚡', badgeCount: 1 },
  { id: 'camera', name: 'Pro Camera', packageName: 'com.motorola.camera3', category: 'Media', color: '#14B8A6', icon: '📷' },
  { id: 'files', name: 'Files', packageName: 'com.google.android.apps.nbu.files', category: 'System', color: '#2563EB', icon: '📁' },
  { id: 'settings', name: 'Settings', packageName: 'com.android.settings', category: 'System', color: '#64748B', icon: '⚙️' },
];

const nowIso = new Date().toISOString();

export const PREVIEW_DEVICES: PairedDevice[] = [
  {
    id: 'preview-phone-1',
    ownerId: 'preview',
    name: 'Personal Edge Phone',
    type: 'phone',
    os: 'Android 15',
    model: 'Quantum Handset',
    status: 'online',
    battery: 88,
    charging: true,
    connectionType: 'wifi',
    hotspotEnabled: false,
    locked: false,
    crossControlEdge: 'right',
    crossControlMode: 'shared',
    lastSeen: nowIso,
    createdAt: nowIso,
  },
  {
    id: 'preview-pc-1',
    ownerId: 'preview',
    name: 'Primary Workstation',
    type: 'pc',
    os: 'Windows 11 / Linux',
    model: 'Desktop PC',
    status: 'online',
    battery: 100,
    charging: true,
    connectionType: 'wifi',
    hotspotEnabled: false,
    locked: false,
    crossControlEdge: 'left',
    crossControlMode: 'extend',
    lastSeen: nowIso,
    createdAt: nowIso,
  },
  {
    id: 'preview-tablet-1',
    ownerId: 'preview',
    name: 'Studio Tablet',
    type: 'tablet',
    os: 'Android Tablet',
    model: 'Pro Pad 12.7',
    status: 'idle',
    battery: 64,
    charging: false,
    connectionType: 'wifi',
    hotspotEnabled: false,
    locked: false,
    crossControlEdge: 'left',
    crossControlMode: 'extend',
    lastSeen: nowIso,
    createdAt: nowIso,
  },
];

export const PREVIEW_SHARE_ITEMS: ShareItem[] = [
  {
    id: 'preview-share-1',
    ownerId: 'preview',
    title: 'Project Launch Notes',
    kind: 'text',
    content: 'Quantum Connect checklist: verify Cross Control edges, webcam framing, and Share Hub drag-and-drop.',
    mimeType: 'text/plain',
    sizeBytes: 102,
    sourceDeviceId: 'preview-phone-1',
    sourceDeviceName: 'Personal Edge Phone',
    pinned: true,
    createdAt: nowIso,
  },
  {
    id: 'preview-share-2',
    ownerId: 'preview',
    title: 'Design System Reference',
    kind: 'link',
    content: 'https://quantum-connect.local/workspace',
    mimeType: 'text/uri-list',
    sizeBytes: 38,
    sourceDeviceId: 'preview-pc-1',
    sourceDeviceName: 'Primary Workstation',
    pinned: false,
    createdAt: nowIso,
  },
];

export const PREVIEW_CLIPBOARD_ITEMS: ClipboardItem[] = [
  {
    id: 'preview-clip-1',
    ownerId: 'preview',
    content: 'Meeting at 3:30 PM — share screen via Quantum Connect Webcam & Mobile Desktop.',
    kind: 'text',
    sourceDeviceId: 'preview-phone-1',
    sourceDeviceName: 'Personal Edge Phone',
    pinned: true,
    createdAt: nowIso,
  },
  {
    id: 'preview-clip-2',
    ownerId: 'preview',
    content: 'adb tcpip 5555 && scrcpy --video-codec=h265 --max-fps=60',
    kind: 'code',
    sourceDeviceId: 'preview-pc-1',
    sourceDeviceName: 'Primary Workstation',
    pinned: false,
    createdAt: nowIso,
  },
];

export const PREVIEW_FILES: SyncedFile[] = [
  {
    id: 'preview-file-1',
    ownerId: 'preview',
    name: 'Business_Trip_Receipt_Dec.txt',
    folder: 'Documents',
    mimeType: 'text/plain',
    sizeBytes: 4280,
    deviceId: 'preview-phone-1',
    deviceName: 'Personal Edge Phone',
    dataUrl: 'data:text/plain;base64,UmVzdGF1cmFudCBSZWNlaXB0IC0gJDQ4LjUwIC0gRGVjIDIwMjY=',
    notes: 'Restaurant receipt from trip — searchable with Quantum AI',
    createdAt: nowIso,
  },
  {
    id: 'preview-file-2',
    ownerId: 'preview',
    name: 'Studio_Wallpaper_4K.svg',
    folder: 'Images',
    mimeType: 'image/svg+xml',
    sizeBytes: 1840,
    deviceId: 'preview-tablet-1',
    deviceName: 'Studio Tablet',
    dataUrl: '/icon.svg',
    notes: 'High-resolution desktop background',
    createdAt: nowIso,
  },
];

export const PREVIEW_NOTIFICATIONS: DeviceNotification[] = [
  {
    id: 'preview-notif-1',
    ownerId: 'preview',
    appName: 'Messages',
    appIcon: '💬',
    title: 'Alex Rivera',
    body: 'Are you jumping on the call? Your phone webcam looked super crisp earlier!',
    deviceId: 'preview-phone-1',
    deviceName: 'Personal Edge Phone',
    muted: false,
    read: false,
    replyText: '',
    repliedAt: '',
    createdAt: nowIso,
  },
  {
    id: 'preview-notif-2',
    ownerId: 'preview',
    appName: 'Calendar',
    appIcon: '📅',
    title: 'Design Review in 15 min',
    body: 'Tap to launch Mobile Desktop or Webcam mode.',
    deviceId: 'preview-phone-1',
    deviceName: 'Personal Edge Phone',
    muted: false,
    read: false,
    replyText: '',
    repliedAt: '',
    createdAt: nowIso,
  },
];

export function detectCurrentDeviceInfo(): {
  name: string;
  type: 'phone' | 'pc' | 'tablet';
  os: string;
  model: string;
} {
  const ua = navigator.userAgent;
  const isMobile = /Android|iPhone/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  let os = 'Desktop OS';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS/i.test(ua) && !/iPhone|iPad/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad/i.test(ua)) os = 'iOS / iPadOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  const type = isTablet ? 'tablet' : isMobile ? 'phone' : 'pc';
  const name = type === 'phone' ? `My ${os} Phone` : type === 'tablet' ? `My ${os} Tablet` : `My ${os} PC`;
  return { name, type, os, model: `${os} Web Client` };
}
