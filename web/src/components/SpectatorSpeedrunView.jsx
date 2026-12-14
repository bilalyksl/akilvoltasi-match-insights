import { t, useLanguage } from '../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import CenterGameTimer from './CenterGameTimer';
import CompetitorLiveCard from './CompetitorLiveCard';
import { useAgora } from '../context/AgoraSessionContext';
import {
  getSeatedPlayers,
  getQuestionAtIndex,
  getTotalTimerMs,
} from '../services/gameService';
import { useRoomStateRecovery } from '../hooks/useRoomStateRecovery';
import {
  getRoomById,
  getRoomPlayers,
  subscribeToLobby,
} from '../services/roomService';

export default function SpectatorSpeedrunView({
  room,
  players,
  questions,
  remainingMs,
}) {
  useLanguage();
  const agora = useAgora();

  // İzleyici geç girerse realtime tek başına yetmeyebilir: mount'ta DB'den "şu anki" room + oyuncuları zorla çek.
  const [roomStatus, setRoomStatus] = useState(room?.status ?? null);
  const [activePlayers, setActivePlayers] = useState(null);
  const [syncedRoom, setSyncedRoom] = useState(room);
  const currentRoom = syncedRoom ?? room;
  const camerasEnabled = Boolean(currentRoom?.cameras_enabled);
  const [realtimeHealthy, setRealtimeHealthy] = useState(false);

  useRoomStateRecovery({
    roomId: room?.id,
    userId: null,
    loading: false,
    room: syncedRoom ?? room,
    enabled: Boolean(room?.id),
    realtimeHealthy,
    onSync: (state) => {
      setSyncedRoom(state.room);
      setRoomStatus(state.room?.status ?? null);
      setActivePlayers(state.players);
    },
  });
  const [tomatoFlashById, setTomatoFlashById] = useState(() => new Set());
  const prevDebuffsRef = useRef(new Map());
  const flashTimersRef = useRef(new Map());

  useEffect(() => {
    let cancelled = false;
    let cleanupLobby = () => {};

    async function bootstrap() {
      if (!room?.id) return;

      try {
        const latestRoom = await getRoomById(room.id);
        if (cancelled) return;
        setSyncedRoom(latestRoom);
        setRoomStatus(latestRoom?.status ?? null);

        if (latestRoom?.status === 'playing') {
          const list = await getRoomPlayers(room.id);
          if (!cancelled) setActivePlayers(list);
        }
      } catch {
        // Sessiz geç: UI'yi bozmayalım, parent props fallback olarak kalsın.
      }

      // Realtime ile senkron (oyun başladıktan sonra giren izleyiciyi de yakalasın)
      if (cancelled) return;
      const lobbySub = subscribeToLobby(room.id, {
        initialPlayers: players,
        initialRoom: room,
        onChannelStatus: (status) => {
          if (cancelled) return;
          setRealtimeHealthy(status === 'SUBSCRIBED');
          if (
            status === 'CHANNEL_ERROR' ||
            status === 'CLOSED' ||
            status === 'TIMED_OUT' ||
            status === 'RECONNECT_SCHEDULED'
          ) {
            lobbySub.syncFromDatabase().catch(() => {});
          }
        },
        onPlayersChange: (next) => {
          if (cancelled) return;
          setActivePlayers(next);
        },
        onRoomChange: (nextRoom) => {
          if (cancelled) return;
          setSyncedRoom(nextRoom);
          setRoomStatus(nextRoom?.status ?? null);
        },
      });
      cleanupLobby = () => lobbySub.unsubscribe();
    }

    bootstrap();
    return () => {
      cancelled = true;
      cleanupLobby();
    };
  }, [room?.id]);

  const resolvedPlayers = useMemo(() => {
    if (Array.isArray(activePlayers)) return activePlayers;
    return players;
  }, [activePlayers, players]);

  const competitors = useMemo(
    () => getSeatedPlayers(resolvedPlayers),
    [resolvedPlayers]
  );
  const renderPlayers = competitors;
  const count = renderPlayers.length;
  const totalMs = getTotalTimerMs(currentRoom);
  const gridClass = useMemo(() => {
    if (count <= 1) {
      return 'grid w-full max-w-3xl grid-cols-1 gap-4 justify-items-center mx-auto';
    }
    if (count === 2) {
      return 'grid w-full max-w-6xl grid-cols-1 md:grid-cols-2 gap-4 justify-items-center mx-auto';
    }
    if (count === 3) {
      return 'grid w-full max-w-7xl grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 justify-items-center mx-auto';
    }
    return 'grid w-full max-w-7xl grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 justify-items-center mx-auto';
  }, [count]);

  // Scoped tomato flash (2sn): active_debuff -> tomato geçişinde sadece hedef kart.
  useEffect(() => {
    const prev = prevDebuffsRef.current;
    for (const p of resolvedPlayers ?? []) {
      const prevDebuff = prev.get(p.id) ?? null;
      const nextDebuff = p.active_debuff ?? null;
      prev.set(p.id, nextDebuff);

      if (prevDebuff !== 'tomato' && nextDebuff === 'tomato') {
        setTomatoFlashById((cur) => {
          const next = new Set(cur);
          next.add(p.id);
          return next;
        });

        const existing = flashTimersRef.current.get(p.id);
        if (existing) window.clearTimeout(existing);

        const t = window.setTimeout(() => {
          setTomatoFlashById((cur) => {
            const next = new Set(cur);
            next.delete(p.id);
            return next;
          });
          flashTimersRef.current.delete(p.id);
        }, 2000);

        flashTimersRef.current.set(p.id, t);
      }
    }
  }, [resolvedPlayers]);

  // Agora race condition: playing + oyuncular dolu + camerasEnabled => remote subscribe/bind'i agresif tetikle.
  useEffect(() => {
    if (!camerasEnabled) return;
    if (roomStatus !== 'playing') return;
    if (!renderPlayers.length) return;
    if (!agora?.refreshRemoteVideos) return;

    let cancelled = false;
    requestAnimationFrame(() => {
      if (cancelled) return;
      window.setTimeout(() => {
        if (!cancelled) {
          agora.refreshRemoteVideos();
        }
      }, 50);
    });

    return () => {
      cancelled = true;
    };
  }, [camerasEnabled, roomStatus, renderPlayers.length, agora]);

  if (renderPlayers.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 font-mono text-sm text-slate-400"> {t("Yarışmacı odaları senkronize ediliyor...", "Synchronizing contestant rooms...")} </div>
    );
  }

  return (
    <div className="spectator-game-surface relative flex min-h-screen flex-col bg-slate-950">
      <header className="relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div className="min-w-0 text-left">
          <p className="text-xs font-semibold tracking-[0.3em] text-cyan-400 uppercase"> {t("Canlı izleme · Zamana karşı", "Live spectating · Speedrun")} </p>
          <p className="font-mono text-sm text-slate-400">
            {currentRoom.lobby_code} · {count} {t("yarışmacı", "contestants")} {camerasEnabled && (
              <span className="ml-2 text-emerald-400">{t("· 📹 Kamera", "· 📹 Camera")}</span>
            )}
          </p>
        </div>

        {currentRoom?.status === 'playing' && (
          <div className="shrink-0 rounded-xl border border-cyan-500/35 bg-slate-950/90 px-2.5 py-1.5 shadow-lg shadow-cyan-500/10 backdrop-blur-sm">
            <p className="mb-0.5 text-center text-[9px] font-semibold tracking-wider text-cyan-400 uppercase"> {t("Kalan süre", "Time remaining")} </p>
            <CenterGameTimer
              remainingMs={remainingMs}
              totalMs={totalMs}
              size="sm"
            />
          </div>
        )}
      </header>

      {camerasEnabled && agora?.error && (
        <p className="relative z-30 shrink-0 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200"> {t("Kamera yayını:", "Camera stream:")} {agora.error}
        </p>
      )}

      <div className="relative z-10 min-h-0 flex-1 p-3 md:p-4">
        <div className={`${gridClass} min-h-[calc(100vh-7rem)] items-start`}>
          {renderPlayers.map((player) => {
            const question = getQuestionAtIndex(
              questions,
              player.current_question_index ?? 0
            );
            const videoTrack =
              agora?.getVideoForUser?.(player.id || player.uid) ||
              agora?.getVideoForSeat?.(player.seat_number) ||
              null;
            const showVideo = camerasEnabled || Boolean(videoTrack);

            return (
              <div key={player.id} className="min-h-0 w-full max-w-[560px]">
                <CompetitorLiveCard
                  player={player}
                  question={question}
                  compact={count <= 2}
                  playerFinished={
                    (player.current_question_index ?? 0) >= currentRoom.total_questions
                  }
                  camerasEnabled={showVideo}
                  videoTrack={videoTrack}
                  tomatoFlash={tomatoFlashById.has(player.id)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
