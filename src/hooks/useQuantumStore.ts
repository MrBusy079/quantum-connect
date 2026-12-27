import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import {
  DEFAULT_DASHBOARD_TILES,
  detectCurrentDeviceInfo,
  PREVIEW_CLIPBOARD_ITEMS,
  PREVIEW_DEVICES,
  PREVIEW_FILES,
  PREVIEW_NOTIFICATIONS,
  PREVIEW_SHARE_ITEMS,
} from '../lib/previewData';
import type {
  AccentTheme,
  ClipboardItem,
  CrossControlEdge,
  CrossControlMode,
  DeviceNotification,
  DeviceType,
  FileFolder,
  PairedDevice,
  RtcSession,
  ShareItem,
  SyncedFile,
  ThemeMode,
  UserPreferences,
} from '../types';

function generateSixDigitPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function sortDescByCreated<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export interface AuthNotice {
  message: string;
  needsExternalBrowser?: boolean;
}

export function useQuantumStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [shareItems, setShareItems] = useState<ShareItem[]>([]);
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>([]);
  const [files, setFiles] = useState<SyncedFile[]>([]);
  const [notifications, setNotifications] = useState<DeviceNotification[]>([]);
  const [rtcSessions, setRtcSessions] = useState<RtcSession[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);

  // Local UI state for theme/tiles before sign-in (preview only, synced to Firestore once signed in)
  const [previewTheme, setPreviewTheme] = useState<ThemeMode>('dark');
  const [previewAccent, setPreviewAccent] = useState<AccentTheme>('indigo');
  const [previewTiles, setPreviewTiles] = useState<string[]>(DEFAULT_DASHBOARD_TILES);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const ensureAuthenticated = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signInWithGoogle();
    if (res.user) {
      setAuthNotice(null);
      showToast(`Signed in as ${res.user.displayName || res.user.email}`);
      return res.user;
    }
    if (res.errorMessage) {
      setAuthNotice({
        message: res.errorMessage,
        needsExternalBrowser: res.needsExternalBrowser,
      });
    }
    return null;
  }, [showToast]);

  const handleSignIn = useCallback(async () => {
    await ensureAuthenticated();
  }, [ensureAuthenticated]);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setAuthNotice(null);
    showToast('Signed out of Quantum Connect');
  }, [showToast]);

  // Subscribe to all 7 Firestore collections ONLY when authenticated, filtered by ownerId
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const cleanupListeners = () => {
      for (const u of unsubs) u();
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      cleanupListeners();
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setDevices([]);
        setShareItems([]);
        setClipboardItems([]);
        setFiles([]);
        setNotifications([]);
        setRtcSessions([]);
        setPreferences(null);
        return;
      }

      const uid = nextUser.uid;

      unsubs.push(
        onSnapshot(
          query(collection(db, 'devices'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PairedDevice, 'id'>) }));
            setDevices(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'devices'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'shareItems'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShareItem, 'id'>) }));
            setShareItems(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'shareItems'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'clipboardItems'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClipboardItem, 'id'>) }));
            setClipboardItems(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'clipboardItems'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'files'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SyncedFile, 'id'>) }));
            setFiles(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'files'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeviceNotification, 'id'>) }));
            setNotifications(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'rtcSessions'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RtcSession, 'id'>) }));
            setRtcSessions(sortDescByCreated(list));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'rtcSessions'),
        ),
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'userPreferences', uid),
          (snap) => {
            if (snap.exists()) {
              setPreferences(snap.data() as UserPreferences);
            } else {
              const initialPref: UserPreferences = {
                ownerId: uid,
                themeMode: previewTheme,
                accentTheme: previewAccent,
                dashboardTiles: JSON.stringify(DEFAULT_DASHBOARD_TILES),
                autoClipboardSync: true,
                allowNotifications: true,
                mutedApps: JSON.stringify([]),
                pairingPin: generateSixDigitPin(),
                updatedAt: new Date().toISOString(),
              };
              setDoc(doc(db, 'userPreferences', uid), initialPref).catch((err) =>
                handleFirestoreError(err, OperationType.CREATE, `userPreferences/${uid}`),
              );
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `userPreferences/${uid}`),
        ),
      );
    });

    return () => {
      cleanupListeners();
      unsubAuth();
    };
  }, []);

  const isPreview = !user;

  const activeDevices = isPreview ? PREVIEW_DEVICES : devices;
  const activeShareItems = isPreview ? PREVIEW_SHARE_ITEMS : shareItems;
  const activeClipboardItems = isPreview ? PREVIEW_CLIPBOARD_ITEMS : clipboardItems;
  const activeFiles = isPreview ? PREVIEW_FILES : files;
  const activeNotifications = isPreview ? PREVIEW_NOTIFICATIONS : notifications;

  const themeMode: ThemeMode = preferences?.themeMode ?? previewTheme;
  const accentTheme: AccentTheme = preferences?.accentTheme ?? previewAccent;
  const dashboardTiles: string[] = useMemo(() => {
    if (!preferences?.dashboardTiles) return previewTiles;
    try {
      const parsed = JSON.parse(preferences.dashboardTiles);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_DASHBOARD_TILES;
    } catch {
      return DEFAULT_DASHBOARD_TILES;
    }
  }, [preferences?.dashboardTiles, previewTiles]);

  const mutedApps: string[] = useMemo(() => {
    if (!preferences?.mutedApps) return [];
    try {
      const parsed = JSON.parse(preferences.mutedApps);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [preferences?.mutedApps]);

  const pairingPin = preferences?.pairingPin ?? '482910';

  // Apply theme & Hello UI accent to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(themeMode);
    root.setAttribute('data-accent', accentTheme);
  }, [themeMode, accentTheme]);

  // Keep selected device in sync
  const selectedDevice = useMemo(() => {
    if (activeDevices.length === 0) return null;
    return activeDevices.find((d) => d.id === selectedDeviceId) ?? activeDevices[0];
  }, [activeDevices, selectedDeviceId]);

  const updatePreferences = useCallback(
    async (patch: Partial<Omit<UserPreferences, 'ownerId'>>) => {
      if (patch.themeMode) setPreviewTheme(patch.themeMode);
      if (patch.accentTheme) setPreviewAccent(patch.accentTheme);
      if (patch.dashboardTiles) {
        try {
          const parsed = JSON.parse(patch.dashboardTiles);
          if (Array.isArray(parsed)) setPreviewTiles(parsed);
        } catch {
          // ignore
        }
      }

      if (!auth.currentUser) {
        // Theme/accent preview works seamlessly before sign-in; persist when signed in
        return;
      }

      const uid = auth.currentUser.uid;
      const nextPref: UserPreferences = {
        ownerId: uid,
        themeMode: patch.themeMode ?? preferences?.themeMode ?? previewTheme,
        accentTheme: patch.accentTheme ?? preferences?.accentTheme ?? previewAccent,
        dashboardTiles:
          patch.dashboardTiles ?? preferences?.dashboardTiles ?? JSON.stringify(previewTiles),
        autoClipboardSync: patch.autoClipboardSync ?? preferences?.autoClipboardSync ?? true,
        allowNotifications: patch.allowNotifications ?? preferences?.allowNotifications ?? true,
        mutedApps: patch.mutedApps ?? preferences?.mutedApps ?? JSON.stringify([]),
        pairingPin: patch.pairingPin ?? preferences?.pairingPin ?? generateSixDigitPin(),
        updatedAt: new Date().toISOString(),
      };

      try {
        await setDoc(doc(db, 'userPreferences', uid), nextPref);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `userPreferences/${uid}`);
      }
    },
    [preferences, previewAccent, previewTheme, previewTiles],
  );

  // Device CRUD
  const pairDevice = useCallback(
    async (input: {
      name: string;
      type: DeviceType;
      os: string;
      model: string;
      connectionType?: 'wifi' | 'usb' | 'cloud';
      battery?: number;
    }) => {
      const u = await ensureAuthenticated();
      if (!u) return null;
      const now = new Date().toISOString();
      const payload: Omit<PairedDevice, 'id'> = {
        ownerId: u.uid,
        name: input.name.trim().slice(0, 80) || 'My Device',
        type: input.type,
        os: input.os.trim().slice(0, 60) || 'Android',
        model: input.model.trim().slice(0, 80) || 'Personal Device',
        status: 'online',
        battery: Math.max(0, Math.min(100, Math.round(input.battery ?? 92))),
        charging: false,
        connectionType: input.connectionType ?? 'wifi',
        hotspotEnabled: false,
        locked: false,
        crossControlEdge: input.type === 'phone' ? 'right' : 'left',
        crossControlMode: 'shared',
        lastSeen: now,
        createdAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'devices'), payload);
        setSelectedDeviceId(ref.id);
        showToast(`Paired ${payload.name}`);
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'devices');
      }
    },
    [ensureAuthenticated, showToast],
  );

  const registerThisDevice = useCallback(async () => {
    const info = detectCurrentDeviceInfo();
    return pairDevice({
      name: info.name,
      type: info.type,
      os: info.os,
      model: info.model,
      connectionType: 'wifi',
      battery: 100,
    });
  }, [pairDevice]);

  const updateDevice = useCallback(
    async (
      deviceId: string,
      patch: Partial<
        Pick<
          PairedDevice,
          | 'name'
          | 'status'
          | 'battery'
          | 'charging'
          | 'connectionType'
          | 'hotspotEnabled'
          | 'locked'
          | 'crossControlEdge'
          | 'crossControlMode'
          | 'lastSeen'
        >
      >,
    ) => {
      const u = await ensureAuthenticated();
      if (!u) return;
      if (deviceId.startsWith('preview-')) {
        showToast('Sign in and pair your device first to save device controls.');
        return;
      }
      try {
        await updateDoc(doc(db, 'devices', deviceId), {
          ...patch,
          lastSeen: new Date().toISOString(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `devices/${deviceId}`);
      }
    },
    [ensureAuthenticated, showToast],
  );

  const removeDevice = useCallback(
    async (deviceId: string) => {
      const u = await ensureAuthenticated();
      if (!u || deviceId.startsWith('preview-')) return;
      try {
        await deleteDoc(doc(db, 'devices', deviceId));
        showToast('Device unpaired');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `devices/${deviceId}`);
      }
    },
    [ensureAuthenticated, showToast],
  );

  // Share Hub CRUD
  const addShareItem = useCallback(
    async (input: {
      title: string;
      kind: 'text' | 'link' | 'image' | 'file';
      content: string;
      mimeType?: string;
      sizeBytes?: number;
    }) => {
      const u = await ensureAuthenticated();
      if (!u) return;
      const src = selectedDevice;
      const payload: Omit<ShareItem, 'id'> = {
        ownerId: u.uid,
        title: input.title.trim().slice(0, 160) || 'Shared Item',
        kind: input.kind,
        content: input.content.slice(0, 200000),
        mimeType: (input.mimeType || 'text/plain').slice(0, 100),
        sizeBytes: Math.max(0, Math.round(input.sizeBytes ?? new Blob([input.content]).size)),
        sourceDeviceId: src?.id ?? 'this-device',
        sourceDeviceName: src?.name ?? detectCurrentDeviceInfo().name,
        pinned: false,
        createdAt: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'shareItems'), payload);
        showToast(`Added "${payload.title}" to Share Hub`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'shareItems');
      }
    },
    [ensureAuthenticated, selectedDevice, showToast],
  );

  const togglePinShareItem = useCallback(
    async (item: ShareItem) => {
      const u = await ensureAuthenticated();
      if (!u || item.id.startsWith('preview-')) return;
      try {
        await updateDoc(doc(db, 'shareItems', item.id), { pinned: !item.pinned });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `shareItems/${item.id}`);
      }
    },
    [ensureAuthenticated],
  );

  const deleteShareItem = useCallback(
    async (itemId: string) => {
      const u = await ensureAuthenticated();
      if (!u || itemId.startsWith('preview-')) return;
      try {
        await deleteDoc(doc(db, 'shareItems', itemId));
        showToast('Removed from Share Hub');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `shareItems/${itemId}`);
      }
    },
    [ensureAuthenticated, showToast],
  );

  // Smart Clipboard CRUD
  const addClipboardItem = useCallback(
    async (content: string, explicitKind?: 'text' | 'link' | 'code' | 'image') => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const u = await ensureAuthenticated();
      if (!u) return;

      const kind: 'text' | 'link' | 'code' | 'image' =
        explicitKind ??
        (/^https?:\/\//i.test(trimmed)
          ? 'link'
          : trimmed.includes('\n') || /^(const |let |import |adb |scrcpy |curl |git )/i.test(trimmed)
            ? 'code'
            : 'text');

      const src = selectedDevice;
      const payload: Omit<ClipboardItem, 'id'> = {
        ownerId: u.uid,
        content: trimmed.slice(0, 100000),
        kind,
        sourceDeviceId: src?.id ?? 'this-device',
        sourceDeviceName: src?.name ?? detectCurrentDeviceInfo().name,
        pinned: false,
        createdAt: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'clipboardItems'), payload);
        showToast('Synced to Smart Clipboard');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'clipboardItems');
      }
    },
    [ensureAuthenticated, selectedDevice, showToast],
  );

  const togglePinClipboard = useCallback(
    async (item: ClipboardItem) => {
      const u = await ensureAuthenticated();
      if (!u || item.id.startsWith('preview-')) return;
      try {
        await updateDoc(doc(db, 'clipboardItems', item.id), { pinned: !item.pinned });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `clipboardItems/${item.id}`);
      }
    },
    [ensureAuthenticated],
  );

  const deleteClipboardItem = useCallback(
    async (itemId: string) => {
      const u = await ensureAuthenticated();
      if (!u || itemId.startsWith('preview-')) return;
      try {
        await deleteDoc(doc(db, 'clipboardItems', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `clipboardItems/${itemId}`);
      }
    },
    [ensureAuthenticated],
  );

  // File Station CRUD
  const addSyncedFile = useCallback(
    async (input: {
      name: string;
      folder: FileFolder;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
      notes?: string;
    }) => {
      const u = await ensureAuthenticated();
      if (!u) return;
      const src = selectedDevice;
      const payload: Omit<SyncedFile, 'id'> = {
        ownerId: u.uid,
        name: input.name.trim().slice(0, 180) || 'Untitled',
        folder: input.folder,
        mimeType: (input.mimeType || 'application/octet-stream').slice(0, 100),
        sizeBytes: Math.max(0, Math.round(input.sizeBytes)),
        deviceId: src?.id ?? 'this-device',
        deviceName: src?.name ?? detectCurrentDeviceInfo().name,
        dataUrl: input.dataUrl.slice(0, 250000),
        notes: (input.notes || '').slice(0, 500),
        createdAt: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'files'), payload);
        showToast(`Saved "${payload.name}" to File Station`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'files');
      }
    },
    [ensureAuthenticated, selectedDevice, showToast],
  );

  const deleteSyncedFile = useCallback(
    async (fileId: string) => {
      const u = await ensureAuthenticated();
      if (!u || fileId.startsWith('preview-')) return;
      try {
        await deleteDoc(doc(db, 'files', fileId));
        showToast('File removed');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `files/${fileId}`);
      }
    },
    [ensureAuthenticated, showToast],
  );

  // Notifications CRUD
  const addNotification = useCallback(
    async (input: { appName: string; appIcon: string; title: string; body: string }) => {
      const u = await ensureAuthenticated();
      if (!u) return;
      const src = selectedDevice;
      const payload: Omit<DeviceNotification, 'id'> = {
        ownerId: u.uid,
        appName: input.appName.slice(0, 60),
        appIcon: input.appIcon.slice(0, 40),
        title: input.title.slice(0, 160),
        body: input.body.slice(0, 1000),
        deviceId: src?.id ?? 'this-device',
        deviceName: src?.name ?? detectCurrentDeviceInfo().name,
        muted: false,
        read: false,
        replyText: '',
        repliedAt: '',
        createdAt: new Date().toISOString(),
      };
      try {
        await addDoc(collection(db, 'notifications'), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'notifications');
      }
    },
    [ensureAuthenticated, selectedDevice],
  );

  const replyNotification = useCallback(
    async (notif: DeviceNotification, replyText: string) => {
      const u = await ensureAuthenticated();
      if (!u || notif.id.startsWith('preview-')) return;
      const trimmed = replyText.trim().slice(0, 1000);
      if (!trimmed) return;
      try {
        await updateDoc(doc(db, 'notifications', notif.id), {
          replyText: trimmed,
          repliedAt: new Date().toISOString(),
          read: true,
        });
        showToast(`Sent quick reply to ${notif.title}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notif.id}`);
      }
    },
    [ensureAuthenticated, showToast],
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      const u = await ensureAuthenticated();
      if (!u || notifId.startsWith('preview-')) return;
      try {
        await updateDoc(doc(db, 'notifications', notifId), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
      }
    },
    [ensureAuthenticated],
  );

  const deleteNotification = useCallback(
    async (notifId: string) => {
      const u = await ensureAuthenticated();
      if (!u || notifId.startsWith('preview-')) return;
      try {
        await deleteDoc(doc(db, 'notifications', notifId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `notifications/${notifId}`);
      }
    },
    [ensureAuthenticated],
  );

  const toggleMuteApp = useCallback(
    async (appName: string) => {
      const next = mutedApps.includes(appName)
        ? mutedApps.filter((a) => a !== appName)
        : [...mutedApps, appName];
      await updatePreferences({ mutedApps: JSON.stringify(next) });
      showToast(mutedApps.includes(appName) ? `Unmuted ${appName}` : `Muted ${appName}`);
    },
    [mutedApps, showToast, updatePreferences],
  );

  const updateCrossControl = useCallback(
    async (deviceId: string, edge: CrossControlEdge, mode: CrossControlMode) => {
      await updateDevice(deviceId, { crossControlEdge: edge, crossControlMode: mode });
      showToast(`Cross Control set to ${mode} (${edge} edge)`);
    },
    [showToast, updateDevice],
  );

  const publishLanAppStreamHost = useCallback(
    async (lanUrl: string, hostDeviceId: string, hostDeviceName: string): Promise<string | null> => {
      const u = auth.currentUser;
      if (!u) return null;
      const now = new Date().toISOString();
      const initialDoc: Omit<RtcSession, 'id'> = {
        ownerId: u.uid,
        kind: 'app_stream',
        hostDeviceId: hostDeviceId.slice(0, 128),
        hostDeviceName: hostDeviceName.slice(0, 80),
        viewerDeviceId: '',
        status: 'waiting',
        offerSdp: '',
        answerSdp: '',
        hostCandidates: '[]',
        viewerCandidates: '[]',
        createdAt: now,
        updatedAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'rtcSessions'), initialDoc);
        await updateDoc(doc(db, 'rtcSessions', ref.id), {
          status: 'offered',
          offerSdp: JSON.stringify({ type: 'lan-app-stream', lanUrl }),
          updatedAt: new Date().toISOString(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'rtcSessions');
      }
    },
    [],
  );

  const endRtcSession = useCallback(async (sessionId: string) => {
    if (!auth.currentUser || !sessionId) return;
    try {
      await updateDoc(doc(db, 'rtcSessions', sessionId), {
        status: 'ended',
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Best-effort cleanup
    }
  }, []);

  return {
    user,
    authReady,
    isPreview,
    authNotice,
    setAuthNotice,
    toast,
    showToast,
    handleSignIn,
    handleSignOut,
    ensureAuthenticated,
    devices: activeDevices,
    selectedDevice,
    setSelectedDeviceId,
    shareItems: activeShareItems,
    clipboardItems: activeClipboardItems,
    files: activeFiles,
    notifications: activeNotifications,
    rtcSessions,
    preferences,
    themeMode,
    accentTheme,
    dashboardTiles,
    mutedApps,
    pairingPin,
    updatePreferences,
    pairDevice,
    registerThisDevice,
    updateDevice,
    removeDevice,
    addShareItem,
    togglePinShareItem,
    deleteShareItem,
    addClipboardItem,
    togglePinClipboard,
    deleteClipboardItem,
    addSyncedFile,
    deleteSyncedFile,
    addNotification,
    replyNotification,
    markNotificationRead,
    deleteNotification,
    toggleMuteApp,
    updateCrossControl,
    publishLanAppStreamHost,
    endRtcSession,
  };
}
