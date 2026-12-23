import { useCallback, useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { RtcSession } from '../types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWebRtcStream() {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [role, setRole] = useState<'idle' | 'host' | 'viewer'>('idle');
  const [connectionState, setConnectionState] = useState<string>('idle');
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const hostCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const viewerCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const appliedRemoteCountRef = useRef<number>(0);

  const stopStream = useCallback(async () => {
    unsubRef.current?.();
    unsubRef.current = null;

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (activeSessionId && auth.currentUser) {
      try {
        await updateDoc(doc(db, 'rtcSessions', activeSessionId), {
          status: 'ended',
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Best-effort session cleanup
      }
    }

    setLocalStream(null);
    setRemoteStream(null);
    setActiveSessionId(null);
    setRole('idle');
    setConnectionState('idle');
    hostCandidatesRef.current = [];
    viewerCandidatesRef.current = [];
    appliedRemoteCountRef.current = 0;
  }, [activeSessionId]);

  useEffect(() => {
    return () => {
      unsubRef.current?.();
      pcRef.current?.close();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startLocalOnlyPreview = useCallback(
    async (stream: MediaStream) => {
      await stopStream();
      localStreamRef.current = stream;
      setLocalStream(stream);
      setRole('host');
      setConnectionState('local-preview');
      setError(null);
    },
    [stopStream],
  );

  const startHosting = useCallback(
    async (
      stream: MediaStream,
      kind: RtcSession['kind'],
      hostDeviceId: string,
      hostDeviceName: string,
    ): Promise<string | null> => {
      await stopStream();
      setError(null);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setRole('host');

      const u = auth.currentUser;
      if (!u) {
        setConnectionState('local-preview');
        return null;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      hostCandidatesRef.current = [];
      appliedRemoteCountRef.current = 0;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);
      };

      const now = new Date().toISOString();
      const initialDoc: Omit<RtcSession, 'id'> = {
        ownerId: u.uid,
        kind,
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

      let sessionId = '';
      try {
        const ref = await addDoc(collection(db, 'rtcSessions'), initialDoc);
        sessionId = ref.id;
        setActiveSessionId(sessionId);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'rtcSessions');
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate && sessionId) {
          hostCandidatesRef.current.push(ev.candidate.toJSON());
          const encoded = JSON.stringify(hostCandidatesRef.current).slice(0, 39000);
          updateDoc(doc(db, 'rtcSessions', sessionId), {
            hostCandidates: encoded,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      try {
        await updateDoc(doc(db, 'rtcSessions', sessionId), {
          status: 'offered',
          offerSdp: JSON.stringify(offer),
          updatedAt: new Date().toISOString(),
        });
        setConnectionState('waiting-for-peer');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `rtcSessions/${sessionId}`);
      }

      unsubRef.current = onSnapshot(
        doc(db, 'rtcSessions', sessionId),
        async (snap) => {
          if (!snap.exists() || !pcRef.current) return;
          const data = snap.data() as RtcSession;
          if (data.status === 'ended') {
            setConnectionState('ended');
            return;
          }
          if (data.answerSdp && !pcRef.current.currentRemoteDescription) {
            try {
              const answer = JSON.parse(data.answerSdp) as RTCSessionDescriptionInit;
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
            } catch {
              // ignore
            }
          }
          if (data.viewerCandidates) {
            try {
              const cands = JSON.parse(data.viewerCandidates) as RTCIceCandidateInit[];
              while (appliedRemoteCountRef.current < cands.length) {
                const c = cands[appliedRemoteCountRef.current++];
                await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
              }
            } catch {
              // ignore
            }
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `rtcSessions/${sessionId}`),
      );

      return sessionId;
    },
    [stopStream],
  );

  const joinSession = useCallback(
    async (session: RtcSession, viewerDeviceId: string) => {
      await stopStream();
      setError(null);
      setRole('viewer');
      setActiveSessionId(session.id);

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      viewerCandidatesRef.current = [];
      appliedRemoteCountRef.current = 0;

      const incoming = new MediaStream();
      setRemoteStream(incoming);

      pc.ontrack = (ev) => {
        ev.streams[0]?.getTracks().forEach((t) => incoming.addTrack(t));
        setRemoteStream(new MediaStream(incoming.getTracks()));
      };

      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          viewerCandidatesRef.current.push(ev.candidate.toJSON());
          const encoded = JSON.stringify(viewerCandidatesRef.current).slice(0, 39000);
          updateDoc(doc(db, 'rtcSessions', session.id), {
            viewerCandidates: encoded,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      };

      if (session.offerSdp) {
        const offer = JSON.parse(session.offerSdp) as RTCSessionDescriptionInit;
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        try {
          await updateDoc(doc(db, 'rtcSessions', session.id), {
            viewerDeviceId: viewerDeviceId.slice(0, 128),
            status: 'answered',
            answerSdp: JSON.stringify(answer),
            updatedAt: new Date().toISOString(),
          });
          setConnectionState('connecting');
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `rtcSessions/${session.id}`);
        }
      }

      unsubRef.current = onSnapshot(
        doc(db, 'rtcSessions', session.id),
        async (snap) => {
          if (!snap.exists() || !pcRef.current) return;
          const data = snap.data() as RtcSession;
          if (data.status === 'ended') {
            setConnectionState('ended');
            return;
          }
          if (data.hostCandidates) {
            try {
              const cands = JSON.parse(data.hostCandidates) as RTCIceCandidateInit[];
              while (appliedRemoteCountRef.current < cands.length) {
                const c = cands[appliedRemoteCountRef.current++];
                await pcRef.current.addIceCandidate(new RTCIceCandidate(c));
              }
            } catch {
              // ignore
            }
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `rtcSessions/${session.id}`),
      );
    },
    [stopStream],
  );

  return {
    localStream,
    remoteStream,
    activeSessionId,
    role,
    connectionState,
    error,
    setError,
    startLocalOnlyPreview,
    startHosting,
    joinSession,
    stopStream,
  };
}
