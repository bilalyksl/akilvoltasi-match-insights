import { useEffect, useRef } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { gamePath, homePath, lobbyPath } from '../lib/appPaths';
import { subscribeToLobby } from '../services/roomService';
import { useAuth } from './AuthBootstrap';

/**
 * rooms.status değişince lobidekileri /game'e yönlendirir.
 * Yalnızca göreli path kullanır; host (localhost / LAN IP) bağımsızdır.
 */
export default function RoomStatusBridge() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const matchLobby = useMatch('/lobby/:roomId');
  const matchGame = useMatch('/game/:roomId');
  const roomId = matchLobby?.params?.roomId ?? matchGame?.params?.roomId;

  const matchLobbyRef = useRef(matchLobby);
  const matchGameRef = useRef(matchGame);

  useEffect(() => {
    matchLobbyRef.current = matchLobby;
    matchGameRef.current = matchGame;
  }, [matchLobby, matchGame]);

  useEffect(() => {
    if (!roomId) return undefined;

    let cancelled = false;
    let wasMember = false;
    let finished = false;

    const lobbySub = subscribeToLobby(roomId, {
      onChannelStatus: (status) => {
        if (
          status === 'CHANNEL_ERROR' ||
          status === 'CLOSED' ||
          status === 'TIMED_OUT'
        ) {
          lobbySub.syncFromDatabase().catch(() => {});
        }
      },
      onPlayersChange: (players) => {
        if(cancelled || !Array.isArray(players)) return;
        const isMember=players.some(player=>player.user_id===user?.id);
        if(wasMember&&!isMember) navigate(homePath(),{replace:true});
        wasMember=isMember;
      },
      onRoomClosed: () => {
        if (cancelled || finished || matchGameRef.current) return;
        navigate(homePath(), { replace: true });
      },
      onRoomDeleted: () => {
        if (cancelled) return;
        navigate(homePath(), { replace: true });
      },
      onRoomChange: (room) => {
        if (cancelled) return;
        finished = room.status === 'finished';

        if (room.status === 'playing' && matchLobbyRef.current) {
          navigate(gamePath(roomId), { replace: true });
        }

        if (room.status === 'waiting' && matchGameRef.current) {
          navigate(lobbyPath(roomId), { replace: true });
        }
      },
    });

    return () => {
      cancelled = true;
      lobbySub.unsubscribe();
    };
  }, [roomId, navigate, user?.id]);

  return null;
}
