import { createContext, useContext } from 'react';
import { useAgoraSession } from '../hooks/useAgoraSession';

const AgoraSessionContext = createContext(null);

export function AgoraSessionProvider({
  room,
  myPlayer,
  userId,
  children,
}) {
  const isSpectator = myPlayer?.role === 'spectator';
  const hasSeat = myPlayer?.seat_number != null;


  /**
   * Agora kanalına yalnızca oyun başladığında ve kamera modu açıkken katıl
   * (bekleme odasında boşta dakika tüketimini engeller).
   */
  const agoraChannelEnabled =
    Boolean(room?.cameras_enabled) &&
    room?.status === 'playing' &&
    Boolean(room?.id) &&
    (isSpectator || hasSeat);

  const session = useAgoraSession({
    enabled: agoraChannelEnabled,
    channelName: room?.id,
    isSpectator,
    seatNumber: myPlayer?.seat_number,
    userId,
  });

  return (
    <AgoraSessionContext.Provider value={session}>
      {children}
    </AgoraSessionContext.Provider>
  );
}

export function useAgora() {
  return useContext(AgoraSessionContext);
}
