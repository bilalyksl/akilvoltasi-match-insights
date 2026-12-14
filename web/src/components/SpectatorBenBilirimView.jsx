import { t, useLanguage } from '../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import CompetitorLiveCard from './CompetitorLiveCard';
import BenBilirimGameView from './benBilirim/BenBilirimGameView';
import { useAgora } from '../context/AgoraSessionContext';
import { getSeatedPlayers } from '../services/gameService';
import { useRoomStateRecovery } from '../hooks/useRoomStateRecovery';
import {
  getRoomById,
  getRoomPlayers,
  subscribeToLobby,
} from '../services/roomService';


export default function SpectatorBenBilirimView({
  room,
  players,
  questions,
  userId,
}) {
  useLanguage();
  const agora = useAgora();
  const camerasEnabled = Boolean(room?.cameras_enabled);
  const [activePlayers, setActivePlayers] = useState(null);
  const [liveRoom, setLiveRoom] = useState(room);
  const [realtimeHealthy, setRealtimeHealthy] = useState(false);
  const lobbyRef = useRef(null);

  useRoomStateRecovery({
    roomId: room?.id,
    userId,
    loading: false,
    room: liveRoom ?? room,
    enabled: Boolean(room?.id),
    realtimeHealthy,
    onSync: (state) => {
      setLiveRoom(state.room);
      setActivePlayers(state.players);
    },
  });

  useEffect(() => {
    setLiveRoom(room);
  }, [room]);

  useEffect(() => {
    let cancelled = false;
    let cleanupLobby = () => {};

    async function bootstrap() {
      if (!room?.id) return;
      try {
        const latestRoom = await getRoomById(room.id);
        if (cancelled) return;
        setLiveRoom(latestRoom);
        if (latestRoom?.status === 'playing') {
          const list = await getRoomPlayers(room.id);
          if (!cancelled) setActivePlayers(list);
        }
      } catch {
        /* fallback to props */
      }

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
          if (!cancelled) setActivePlayers(next);
        },
        onRoomChange: (nextRoom) => {
          if (!cancelled) setLiveRoom(nextRoom);
        },
      });
      lobbyRef.current = lobbySub;
      cleanupLobby = () => lobbySub.unsubscribe();
    }

    bootstrap();
    return () => {
      cancelled = true;
      cleanupLobby();
    };
  }, [room?.id, userId]);

  const resolvedPlayers = useMemo(() => {
    if (Array.isArray(activePlayers)) {
      return activePlayers;
    }
    return players;
  }, [activePlayers, players]);

  const competitors = useMemo(
    () => getSeatedPlayers(resolvedPlayers),
    [resolvedPlayers]
  );
  const count = competitors.length;

  const gridClass = useMemo(() => {
    if (count <= 1) return 'grid-cols-1 max-w-md mx-auto';
    if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (count === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  }, [count]);

  const refreshVideosRef = useRef(agora?.refreshRemoteVideos);
  refreshVideosRef.current = agora?.refreshRemoteVideos;

  useEffect(() => {
    if (!camerasEnabled || !agora?.isConnected) return undefined;
    refreshVideosRef.current?.();
    const id = window.setInterval(() => refreshVideosRef.current?.(), 3000);
    return () => clearInterval(id);
  }, [camerasEnabled, agora?.isConnected, count]);

  const spectatorPlayer = useMemo(
    () => ({
      role: 'spectator',
      user_id: userId,
    }),
    [userId]
  );

  return (
    <div className="spectator-game-surface min-h-screen bg-slate-950">
      <BenBilirimGameView
        room={liveRoom ?? room}
        players={resolvedPlayers}
        questions={questions}
        myPlayer={spectatorPlayer}
        userId={userId}
        isSpectator
        isCompetitor={false}
        camerasOn={camerasEnabled}
        lobbyChannel={lobbyRef.current?.channel}
      />
      {camerasEnabled && count > 0 && (
        <section aria-label={t("Yarışmacı kameraları", "Contestant cameras")} className="border-t border-slate-800/80 px-4 py-4">
          <h2 className="mx-auto max-w-5xl mb-3 text-sm font-bold text-cyan-300">{t("Yarışmacı kameraları ·", "Contestant cameras ·")} {count} {t("oyuncu", "players")}</h2>
          <div className={`mx-auto grid max-w-5xl gap-3 ${gridClass}`}>
            {competitors.map((player) => (
              <CompetitorLiveCard
                key={player.id}
                player={player}
                camerasEnabled={camerasEnabled}
                cameraOnly
                videoTrack={
                  agora?.getVideoForUser?.(player.user_id) ??
                  agora?.getVideoForSeat?.(player.seat_number)
                }
              />
            ))}
          </div>
        </section>
      )}

    </div>
  );
}
