import { t } from '../lib/i18n.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getCompetitorAgoraUid, isAgoraConfigured } from '../lib/agoraConfig';
import { joinAgoraChannel, leaveChannel, publishCameraAndMic } from "../services/agoraService";

const SPECTATOR_UID_BASE = 900_000;

/** Strict Mode çift mount: önceki oturum temizlenene kadar beklenir */
let globalTeardownPromise = Promise.resolve();

function spectatorUidFromUserId(userId) {
  let h = 0;
  for (let i = 0; i < userId.length; i += 1) {
    h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return SPECTATOR_UID_BASE + (h % 99_000);
}

/**
 * @param {{
 *   enabled: boolean;
 *   channelName: string | null | undefined;
 *   isSpectator: boolean;
 *   seatNumber?: number | null;
 *   userId?: string | null;
 * }} options
 */
export function useAgoraSession({
  enabled,
  channelName,
  isSpectator,
  seatNumber,
  userId,
}) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [localVideoTrack, setLocalVideoTrack] = useState(null);
  const [videosBySeat, setVideosBySeat] = useState(() => new Map());

  const clientRef = useRef(null);
  const localTracksRef = useRef([]);
  const sessionIdRef = useRef(0);
  const retryIntervalRef = useRef(null);
  const detachClientListenersRef = useRef(null);

  const runFullTeardown = useCallback(async () => {
    if (retryIntervalRef.current) {
      window.clearInterval(retryIntervalRef.current);
      retryIntervalRef.current = null;
    }

    detachClientListenersRef.current?.();
    detachClientListenersRef.current = null;

    const tracks = [...localTracksRef.current];
    const client = clientRef.current;
    clientRef.current = null;
    localTracksRef.current = [];

    setLocalVideoTrack(null);
    setVideosBySeat(new Map());

    if (client || tracks.length > 0) {
      await leaveChannel(client, tracks);
    }
  }, []);

  const getVideoForSeat = useCallback(
    (seat) => videosBySeat.get(Number(seat)) ?? null,
    [videosBySeat]
  );

  const getVideoForUser = useCallback(
    (userLikeId) => {
      if (userLikeId == null) return null;
      const numeric = Number(userLikeId);
      if (!Number.isNaN(numeric)) {
        return videosBySeat.get(numeric) ?? null;
      }
      return videosBySeat.get(userLikeId) ?? null;
    },
    [videosBySeat]
  );

  // Spectator tarafında “playing + oyuncular dolu” anında race condition olabiliyor:
  // remoteUsers zaten dolu olsa bile subscribe/bind gecikebiliyor. Dışarıdan tetiklenebilir bir refresh sunuyoruz.
  const refreshRemoteVideos = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;

    const subscribeWithRetry = async (user, mediaType, maxAttempts = 4) => {
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          await client.subscribe(user, mediaType);
          return true;
        } catch (err) {
          const msg = err?.message ?? '';
          const isRetryable =
            msg.includes('NETWORK_TIMEOUT') ||
            msg.includes('timeout') ||
            msg.includes('NETWORK_ERROR');
          if (!isRetryable || attempt === maxAttempts) {
            console.warn(`Agora subscribe ${mediaType} failed:`, err);
            return false;
          }
          await new Promise((resolve) => {
            window.setTimeout(resolve, 400 * attempt);
          });
        }
      }
      return false;
    };

    const remoteUsers = client.remoteUsers ?? [];
    for (const remoteUser of remoteUsers) {
      try {
        if (remoteUser.hasVideo && !remoteUser.videoTrack) {
          await subscribeWithRetry(remoteUser, 'video');
        }
        const seat = Number(remoteUser.uid);
        if (seat >= 1 && seat <= 6 && remoteUser.videoTrack) {
          setVideosBySeat((prev) => {
            const next = new Map(prev);
            next.set(seat, remoteUser.videoTrack);
            return next;
          });
        }
      } catch (err) {
        console.warn('Agora manual refreshRemoteVideos failed:', err);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled || !channelName || !isAgoraConfigured()) {
      setStatus('idle');
      setError('');

      return () => {
        globalTeardownPromise = globalTeardownPromise.then(() => runFullTeardown());
      };
    }

    const sessionId = ++sessionIdRef.current;
    let cancelled = false;

    async function connect() {
      await globalTeardownPromise;

      if (cancelled || sessionId !== sessionIdRef.current) {
        return;
      }

      setStatus('connecting');
      setError('');

      const uid = isSpectator
        ? spectatorUidFromUserId(userId ?? 'spectator')
        : getCompetitorAgoraUid(seatNumber);

      if (uid == null) {
        setError(t('Geçersiz Agora UID (koltuk atanmamış).', 'Invalid video session ID. No seat has been assigned.'));
        setStatus('error');
        return;
      }

      let client = null;

      try {
        client = await joinAgoraChannel({
          channelName,
          uid,
          role: isSpectator ? 'audience' : 'host',
        });

        if (cancelled || sessionId !== sessionIdRef.current) {
          await leaveChannel(client, []);
          return;
        }

        clientRef.current = client;

        const bindVideoTrackToSeat = (user) => {
          const seat = Number(user.uid);
          if (seat < 1 || seat > 6 || !user.videoTrack) return;
          setVideosBySeat((prev) => {
            const next = new Map(prev);
            next.set(seat, user.videoTrack);
            return next;
          });
        };

        const unbindVideoTrackFromSeat = (user) => {
          const seat = Number(user.uid);
          if (seat < 1 || seat > 6) return;
          setVideosBySeat((prev) => {
            const next = new Map(prev);
            next.delete(seat);
            return next;
          });
        };

        const subscribeCurrentRemoteVideos = async () => {
          const subscribeWithRetry = async (user, mediaType, maxAttempts = 4) => {
            for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
              try {
                await client.subscribe(user, mediaType);
                return true;
              } catch (err) {
                const msg = err?.message ?? '';
                const isRetryable =
                  msg.includes('NETWORK_TIMEOUT') ||
                  msg.includes('timeout') ||
                  msg.includes('NETWORK_ERROR');
                if (!isRetryable || attempt === maxAttempts) {
                  console.warn(`Agora subscribe ${mediaType} failed:`, err);
                  return false;
                }
                await new Promise((resolve) => {
                  window.setTimeout(resolve, 400 * attempt);
                });
              }
            }
            return false;
          };

          const remoteUsers = client.remoteUsers ?? [];
          for (const remoteUser of remoteUsers) {
            try {
              if (remoteUser.hasVideo && !remoteUser.videoTrack) {
                await subscribeWithRetry(remoteUser, 'video');
              }
              bindVideoTrackToSeat(remoteUser);
            } catch (err) {
              console.warn('Agora remote resubscribe failed:', err);
            }
          }
        };

        const onUserPublished = async (user, mediaType) => {
          if (cancelled) return;
          try {
            const subscribeWithRetry = async (maxAttempts = 4) => {
              for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
                try {
                  await client.subscribe(user, mediaType);
                  return true;
                } catch (err) {
                  const msg = err?.message ?? '';
                  const isRetryable =
                    msg.includes('NETWORK_TIMEOUT') ||
                    msg.includes('timeout') ||
                    msg.includes('NETWORK_ERROR');
                  if (!isRetryable || attempt === maxAttempts) {
                    throw err;
                  }
                  await new Promise((resolve) => {
                    window.setTimeout(resolve, 400 * attempt);
                  });
                }
              }
              return false;
            };

            await subscribeWithRetry();
            if (mediaType === 'video') {
              bindVideoTrackToSeat(user);
            }
          } catch (err) {
            console.warn('Agora subscribe failed:', err);
          }
        };

        const onUserUnpublished = (user, mediaType) => {
          if (mediaType !== 'video') return;
          unbindVideoTrackFromSeat(user);
        };

        client.on('user-published', onUserPublished);
        client.on('user-unpublished', onUserUnpublished);
        client.on('user-joined', subscribeCurrentRemoteVideos);
        client.on('connection-state-change', (_, curState) => {
          if (curState === 'CONNECTED') {
            subscribeCurrentRemoteVideos();
          }
        });

        detachClientListenersRef.current = () => {
          try {
            client.removeAllListeners();
          } catch {
            /* ignore */
          }
        };

        // waiting -> playing geçişi veya route değişimi sonrası hali hazırdaki yayınları yakala.
        await subscribeCurrentRemoteVideos();

        // Ağ dalgalanmasında (özellikle NETWORK_TIMEOUT) izleyicide periyodik resubscribe denemesi yap.
        let retryInterval = null;
        if (isSpectator) {
          retryInterval = window.setInterval(() => {
            subscribeCurrentRemoteVideos();
          }, 3000);
          retryIntervalRef.current = retryInterval;
        }

        if (!isSpectator) {
          const { audioTrack, videoTrack } = await publishCameraAndMic(client);

          if (cancelled || sessionId !== sessionIdRef.current) {
            await leaveChannel(client, [audioTrack, videoTrack]);
            clientRef.current = null;
            detachClientListenersRef.current = null;
            return;
          }

          localTracksRef.current = [audioTrack, videoTrack];
          setLocalVideoTrack(videoTrack);
        }

        setStatus('connected');
      } catch (err) {
        if (client) {
          detachClientListenersRef.current?.();
          detachClientListenersRef.current = null;
          await leaveChannel(client, localTracksRef.current);
          clientRef.current = null;
          localTracksRef.current = [];
        }
        if (!cancelled && sessionId === sessionIdRef.current) {
          const msg = err?.message ?? '';
          if (msg.includes('already in connecting/connected')) {
            setError(t('Kamera bağlantısı yenileniyor… Sayfayı bir kez yenileyin.', 'Reconnecting the camera… Refresh the page once.'));
          } else {
            setError(msg || t('Agora bağlantısı kurulamadı.', 'Could not connect to the video service.'));
          }
          setStatus('error');
        }
      }
    }

    connect();

    return () => {
      cancelled = true;
      const teardownSession = sessionId;

      globalTeardownPromise = globalTeardownPromise.then(async () => {
        await runFullTeardown();

        if (sessionIdRef.current === teardownSession) {
          setStatus('idle');
        }
      });
    };
  }, [enabled, channelName, isSpectator, seatNumber, userId, runFullTeardown]);

  return {
    status,
    error,
    localVideoTrack,
    getVideoForUser,
    getVideoForSeat,
    refreshRemoteVideos,
    isConfigured: isAgoraConfigured(),
  };
}
