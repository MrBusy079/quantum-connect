export type NavSection =
  | 'dashboard'
  | 'app-streaming'
  | 'phone-mirror'
  | 'mobile-desktop'
  | 'webcam'
  | 'cross-control'
  | 'share-hub'
  | 'clipboard'
  | 'files'
  | 'notifications'
  | 'tv-cast'
  | 'bridge';

export type DeviceType = 'phone' | 'pc' | 'tablet' | 'tv';
export type DeviceStatus = 'online' | 'idle' | 'offline';
export type ConnectionType = 'wifi' | 'usb' | 'cloud';
export type CrossControlEdge = 'left' | 'right' | 'top' | 'bottom';
export type CrossControlMode = 'shared' | 'extend' | 'duplicate';

export type ThemeMode = 'dark' | 'light';
export type AccentTheme = 'indigo' | 'cobalt' | 'magenta' | 'emerald' | 'amber' | 'slate';

export interface PairedDevice {
  id: string;
  ownerId: string;
  name: string;
  type: DeviceType;
  os: string;
  model: string;
  status: DeviceStatus;
  battery: number;
  charging: boolean;
  connectionType: ConnectionType;
  hotspotEnabled: boolean;
  locked: boolean;
  crossControlEdge: CrossControlEdge;
  crossControlMode: CrossControlMode;
  lastSeen: string;
  createdAt: string;
}

export interface ShareItem {
  id: string;
  ownerId: string;
  title: string;
  kind: 'text' | 'link' | 'image' | 'file';
  content: string;
  mimeType: string;
  sizeBytes: number;
  sourceDeviceId: string;
  sourceDeviceName: string;
  pinned: boolean;
  createdAt: string;
}

export interface ClipboardItem {
  id: string;
  ownerId: string;
  content: string;
  kind: 'text' | 'link' | 'code' | 'image';
  sourceDeviceId: string;
  sourceDeviceName: string;
  pinned: boolean;
  createdAt: string;
}

export type FileFolder = 'Recents' | 'Images' | 'Videos' | 'Documents' | 'Downloads';

export interface SyncedFile {
  id: string;
  ownerId: string;
  name: string;
  folder: FileFolder;
  mimeType: string;
  sizeBytes: number;
  deviceId: string;
  deviceName: string;
  dataUrl: string;
  notes: string;
  createdAt: string;
}

export interface DeviceNotification {
  id: string;
  ownerId: string;
  appName: string;
  appIcon: string;
  title: string;
  body: string;
  deviceId: string;
  deviceName: string;
  muted: boolean;
  read: boolean;
  replyText: string;
  repliedAt: string;
  createdAt: string;
}

export interface RtcSession {
  id: string;
  ownerId: string;
  kind: 'webcam' | 'mirror' | 'app_stream' | 'cast';
  hostDeviceId: string;
  hostDeviceName: string;
  viewerDeviceId: string;
  status: 'waiting' | 'offered' | 'answered' | 'ended';
  offerSdp: string;
  answerSdp: string;
  hostCandidates: string;
  viewerCandidates: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  ownerId: string;
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  dashboardTiles: string; // JSON stringified string[]
  autoClipboardSync: boolean;
  allowNotifications: boolean;
  mutedApps: string; // JSON stringified string[]
  pairingPin: string;
  updatedAt: string;
}

export interface PhoneAppEntry {
  id: string;
  name: string;
  packageName: string;
  category: 'Social' | 'Productivity' | 'Media' | 'System';
  color: string;
  icon: string;
  pinned?: boolean;
  badgeCount?: number;
}
