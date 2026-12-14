import { t, useLanguage } from '../lib/i18n';
import { GameThemeSurface } from '../components/GameThemes';
import PlayerRoomLink from '../components/PlayerRoomLink';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import InviteLink from '../components/InviteLink';
import { GrowthRoomPresentation } from '../components/GrowthPresentation';
import LobbySabotagePractice from '../components/LobbySabotagePractice';
import { aiErrorMessage } from '../lib/aiErrors';

function shouldSyncOnRealtimeStatus(status) {
  return (
    status === 'CHANNEL_ERROR' ||
    status === 'CLOSED' ||
    status === 'TIMED_OUT' ||
    status === 'RECONNECT_SCHEDULED'
  );
}
import { supabase } from '../lib/supabaseClient';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import LobbySeat from '../components/LobbySeat';
import UserAvatar from '../components/UserAvatar';
import './lobby-studio.css';
import { gamePath, homePath } from '../lib/appPaths';
import { AgoraSessionProvider, useAgora } from '../context/AgoraSessionContext';
import { getCurrentUser, waitForAuthUser } from '../services/authService';
import { getGameModeLabel, startGame } from '../services/gameService';
import {
  BEN_BILIRIM_DEFAULT_QUESTION_TIME,
  BEN_BILIRIM_DEFAULT_TOTAL_LETTERS,
  BEN_BILIRIM_LETTER_COUNT,
  BEN_BILIRIM_QUESTION_TIME_OPTIONS,
  BEN_BILIRIM_TOTAL_LETTER_OPTIONS,
} from '../constants/benBilirim';
import { getCategoryLabel } from '../constants/gameOptions';
import {
  fetchUnsolvedQuestionsDynamic,
  getLobbyQuestionLimit,
  resolveQuestionFilterPlayerIds,
} from '../services/userSolvedQuestionsService';
import { useLobbyInactivityTimeout } from '../hooks/useLobbyInactivityTimeout';
import { useRoomStateRecovery } from '../hooks/useRoomStateRecovery';
import {
  cleanupGhostChannels,
  cleanupStaleRooms,
  closeLobbyForInactivity,
  getMyRoomPlayer,
  getRoomById,
  getRoomPlayers,
  getSeatedPlayerCount,
  leaveRoom,
  mapPlayersToSeats,
  subscribeToLobby,
  touchLobbyActivity,
  updateBenBilirimQuestionTime,
  updateBenBilirimTotalLetters,
} from '../services/roomService';

function LobbySeatAgora({ seatNumber, player, isMe, camerasEnabled }) {
  const agora = useAgora();
  const videoTrack = camerasEnabled
    ? isMe
      ? agora?.localVideoTrack ?? null
      : agora?.getVideoForSeat?.(seatNumber) ?? null
    : null;
  return (
    <LobbySeat
      seatNumber={seatNumber}
      player={player}
      isMe={isMe}
      camerasEnabled={camerasEnabled}
      videoTrack={videoTrack}
    />
  );
}

const MIN_PLAYERS_TO_START = 2;
const SEAT_NUMBERS = [1, 2, 3, 4, 5, 6];

export default function Lobby() {
  useLanguage();
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const lobbyCodeFromNav = location.state?.lobbyCode;

  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [myPlayer, setMyPlayer] = useState(null);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copyHint, setCopyHint] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  const [totalLetters, setTotalLetters] = useState(BEN_BILIRIM_DEFAULT_TOTAL_LETTERS);
  const [questionTimeSeconds, setQuestionTimeSeconds] = useState(
    BEN_BILIRIM_DEFAULT_QUESTION_TIME
  );
  const [savingLetters, setSavingLetters] = useState(false);
  const [savingQuestionTime, setSavingQuestionTime] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const languageLock = useRef(false);
  const [realtimeHealthy, setRealtimeHealthy] = useState(false);

  const myPlayerIdRef = useRef(null);
  const hasLeftRef = useRef(false);
  const inactivityHandledRef = useRef(false);

  useEffect(() => {
    myPlayerIdRef.current = myPlayer?.id ?? null;
  }, [myPlayer?.id]);

  const lobbyInactivityActive = useMemo(
    () =>
      Boolean(roomId) &&
      room?.status === 'waiting' &&
      !loading &&
      Boolean(myPlayer) &&
      !hasLeftRef.current,
    [roomId, room?.status, loading, myPlayer]
  );

  const handleLobbyActivityReset = useCallback(() => {
    if (roomId && lobbyInactivityActive) {
      touchLobbyActivity(roomId).catch(() => {});
    }
  }, [roomId, lobbyInactivityActive]);

  const inactivityTimeoutRef = useRef(null);

  const { resetInactivityTimer, clearInactivityTimer, restartInactivityTimer } = useLobbyInactivityTimeout({
    enabled: lobbyInactivityActive,
    onTimeout: () => inactivityTimeoutRef.current?.(),
    onReset: handleLobbyActivityReset,
  });

  const handleLobbyInactivityTimeout = useCallback(async () => {
    if (hasLeftRef.current || inactivityHandledRef.current || !roomId) {
      return;
    }

    try {
      const closed = await closeLobbyForInactivity(roomId);
      if (!closed) {
        console.info('[Lobby] Hareketsizlik iptal — oda yeniden aktif.');
        restartInactivityTimer();
        return;
      }
      console.info('[Lobby] Hareketsizlik nedeniyle oda kapatıldı:', roomId);
    } catch (err) {
      console.warn('[Lobby] Hareketsizlik kapatma hatası:', err);
      restartInactivityTimer();
      return;
    }

    inactivityHandledRef.current = true;
    hasLeftRef.current = true;
    navigate(homePath(), { replace: true });
  }, [roomId, navigate, restartInactivityTimer]);

  useEffect(() => {
    inactivityTimeoutRef.current = handleLobbyInactivityTimeout;
  }, [handleLobbyInactivityTimeout]);

  useEffect(() => {
    if (!lobbyInactivityActive) return;
    const activity = () => { if (!document.hidden) resetInactivityTimer(); };
    window.addEventListener('pointerdown', activity, { passive: true });
    window.addEventListener('keydown', activity);
    return () => { window.removeEventListener('pointerdown', activity); window.removeEventListener('keydown', activity); };
  }, [lobbyInactivityActive, resetInactivityTimer]);

  const handleRoomPurged = useCallback(() => {
    if (inactivityHandledRef.current || hasLeftRef.current) return;
    inactivityHandledRef.current = true;
    hasLeftRef.current = true;
    clearInactivityTimer();
    navigate(homePath(), { replace: true });
  }, [navigate, clearInactivityTimer]);

  const seatedCount = getSeatedPlayerCount(players);
  const seatMap = mapPlayersToSeats(players);
  const spectators = players.filter((p) => p.role === 'spectator');
  const isHost = myPlayer?.role === 'host';
  const isSeated = myPlayer && myPlayer.role !== 'spectator';
  const lobbyCode = lobbyCodeFromNav ?? room?.lobby_code ?? '';
  const isBenBilirimLobby = room?.game_mode === 'ben_bilirim';

  const applyDirectRoomState = useCallback((state) => {
    if (!state?.room) return;
    setRoom(state.room);
    setPlayers(state.players ?? []);
    if (state.myPlayer) {
      setMyPlayer(state.myPlayer);
      myPlayerIdRef.current = state.myPlayer.id;
    }
    setLoading(false);
    setError('');
  }, []);

  useRoomStateRecovery({
    roomId,
    userId,
    loading,
    room,
    enabled: Boolean(roomId),
    realtimeHealthy,
    onSync: applyDirectRoomState,
  });

  useEffect(() => {
    if (room?.total_letters != null) {
      setTotalLetters(room.total_letters);
    }
  }, [room?.total_letters]);

  useEffect(() => {
    if (room?.question_time_seconds != null) {
      setQuestionTimeSeconds(room.question_time_seconds);
    }
  }, [room?.question_time_seconds]);

  const handleLeave = useCallback(async () => {
    const playerId = myPlayerIdRef.current;
    if (!playerId || hasLeftRef.current) return;

    hasLeftRef.current = true;
    clearInactivityTimer();
    setLeaving(true);

    try {
      await leaveRoom(playerId);
    } catch (err) {
      console.error('Lobiden ayrılma hatası:', err);
      hasLeftRef.current = false;
      setLeaving(false);
      return;
    }

    navigate(homePath(), { replace: true });
  }, [navigate, clearInactivityTimer]);

  useEffect(() => {
    let cancelled = false;
    let cleanupLobby = () => {};

    // Force cleanup ghost channels on mount
    cleanupGhostChannels(roomId);

    // Cleanup stale rooms (2+ minutes old abandoned rooms)
    cleanupStaleRooms().catch(() => {});

    async function init() {
      setLoading(true);
      setError('');

      try {
        let user = await getCurrentUser();
        if (!user) {
          user = await waitForAuthUser(6, 80);
        }
        if (cancelled) return;

        if (!user) {
          setError(
            t("Oturum doğrulanamadı. Tarayıcıda site verisi / çerezlerin açık olduğundan emin olun.", "Your session could not be verified. Make sure site data and cookies are enabled in your browser.")
          );
          setLoading(false);
          return;
        }

        setUserId(user.id);

        let [roomData, me, playersList] = await Promise.all([
          getRoomById(roomId),
          getMyRoomPlayer(roomId, user.id),
          getRoomPlayers(roomId),
        ]);

        if (!me) {
          // Retry with exponential backoff to handle race condition
          let retries = 0;
          const maxRetries = 5;
          while (!me && retries < maxRetries) {
            await new Promise((r) => setTimeout(r, 200 * (retries + 1)));
            me = await getMyRoomPlayer(roomId, user.id);
            retries++;
          }
        }

        if (cancelled) return;

        if (!me) {
          setError(t("Bu lobide kayıtlı değilsiniz. Lobiye tekrar katılmayı deneyin.", "You are not registered in this lobby. Try joining again."));
          setLoading(false);
          return;
        }

        if (roomData.status === 'playing') {
          navigate(gamePath(roomId), { replace: true });
          return;
        }

        if (roomData.status !== 'waiting') {
          setError(t("Oyun bitmiş. Ana sayfaya dönün.", "The game has ended. Return to the home page."));
          setRoom(roomData);
          setLoading(false);
          return;
        }

        setRoom(roomData);
        setMyPlayer(me);
        myPlayerIdRef.current = me.id;
        setPlayers(playersList);

        if (cancelled) return;

        const lobbySub = subscribeToLobby(roomId, {
          initialPlayers: playersList,
          initialRoom: roomData,
          onRoomDeleted: () => {
            if (cancelled) return;
            handleRoomPurged();
          },
          onChannelStatus: (status) => {
            if (cancelled) return;
            setRealtimeHealthy(status === 'SUBSCRIBED');
            if (!shouldSyncOnRealtimeStatus(status)) return;
            lobbySub.syncFromDatabase().catch(() => {});
          },
          onPlayersChange: (nextPlayers) => {
            if (cancelled) return;
            setPlayers(nextPlayers);
            const stillHere = nextPlayers.find((p) => p.user_id === user.id);
            if (stillHere) {
              setMyPlayer(stillHere);
              myPlayerIdRef.current = stillHere.id;
            } else if (!hasLeftRef.current) {
              setError(t("Lobiden çıkarıldınız veya bağlantı koptu.", "You were removed from the lobby or disconnected."));
              setMyPlayer(null);
            }
          },
          onRoomChange: (nextRoom) => {
            if (cancelled) return;
            setRoom(nextRoom);
            if (nextRoom.status === 'playing' && !hasLeftRef.current) {
              clearInactivityTimer();
              navigate(gamePath(roomId), { replace: true });
            }
          },
        });
        cleanupLobby = () => lobbySub.unsubscribe();
      } catch (err) {
        if (!cancelled) {
          if (err?.code === 'PGRST116') {
            navigate(homePath(), { replace: true });
            return;
          }
          setError(err.message ?? t("Lobi yüklenemedi.", "Could not load the lobby."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
      setRealtimeHealthy(false);
      cleanupLobby();
      // Force cleanup ghost channels on unmount
      cleanupGhostChannels(roomId);
    };
  }, [roomId, navigate, applyDirectRoomState, clearInactivityTimer, handleRoomPurged]);

  useEffect(() => {
    function onPageHide() {
      const playerId = myPlayerIdRef.current;
      if (!playerId || hasLeftRef.current) return;
      hasLeftRef.current = true;
      leaveRoom(playerId).catch(() => {});
    }

    window.addEventListener('pagehide', onPageHide);
    return () => window.removeEventListener('pagehide', onPageHide);
  }, []);

  async function handleCopyCode() {
    if (!lobbyCode) return;
    try {
      await navigator.clipboard.writeText(lobbyCode);
      setCopyHint(t("Kopyalandı!", "Copied!"));
      setTimeout(() => setCopyHint(''), 2000);
    } catch {
      setCopyHint(t("Kopyalanamadı", "Could not copy"));
    }
  }

  async function handleTotalLettersChange(nextValue) {
    const value = Number(nextValue);
    setTotalLetters(value);
    if (!isHost || !roomId || room?.status !== 'waiting' || !isBenBilirimLobby) {
      return;
    }

    setSavingLetters(true);
    try {
      const updated = await updateBenBilirimTotalLetters(roomId, value);
      setRoom(updated);
    } catch (err) {
      setError(err.message ?? t("Harf sayısı kaydedilemedi.", "Could not save the letter count."));
      setTotalLetters(room?.total_letters ?? BEN_BILIRIM_DEFAULT_TOTAL_LETTERS);
    } finally {
      setSavingLetters(false);
    }
  }

  async function handleQuestionTimeChange(nextValue) {
    const value = Number(nextValue);
    setQuestionTimeSeconds(value);
    if (!isHost || !roomId || room?.status !== 'waiting' || !isBenBilirimLobby) {
      return;
    }

    setSavingQuestionTime(true);
    try {
      const updated = await updateBenBilirimQuestionTime(roomId, value);
      setRoom(updated);
    } catch (err) {
      setError(err.message ?? t("Soru süresi kaydedilemedi.", "Could not save the question timer."));
      setQuestionTimeSeconds(
        room?.question_time_seconds ?? BEN_BILIRIM_DEFAULT_QUESTION_TIME
      );
    } finally {
      setSavingQuestionTime(false);
    }
  }

  async function handleStartGame() {
    if (startingRef.current || languageLock.current || !isHost || !roomId || room?.status !== 'waiting') return;

    if (seatedCount < MIN_PLAYERS_TO_START) {
      setError(
        t("Oyunu başlatmak için en az {minimum} oyuncu gerekir. (Şu an: {count})", "At least {minimum} players are required. (Currently: {count})", {minimum: MIN_PLAYERS_TO_START, count: seatedCount})
      );
      return;
    }

    startingRef.current = true;
    setStarting(true);
    setError('');

    try {
    console.info('[Lobby] handleStartGame called', {
      roomId,
      seatedCount,
      roomStatus: room?.status,
      gameMode: room?.game_mode,
    });

    const registeredPlayerIds = await resolveQuestionFilterPlayerIds(players, userId);
    const questionLimit = getLobbyQuestionLimit(room);

    if (room?.category) {
      try {
        const preview = await fetchUnsolvedQuestionsDynamic({
          category: room.category,
          limit: questionLimit,
          playerIds: registeredPlayerIds,
          difficulty: room?.difficulty ?? null,
          benBilirim: isBenBilirimLobby,
        });
        console.info('[Lobby] Dinamik soru önizleme:', {
          category: room.category,
          limit: questionLimit,
          registeredMembers: registeredPlayerIds.length,
          count: preview.length,
        });
      } catch (previewErr) {
        console.warn('[Lobby] Dinamik soru önizleme hatası (oyun yine başlatılacak):', previewErr);
      }
    }

    clearInactivityTimer();

      console.info('[Lobby] Calling startGame RPC');
      const updatedRoom = await startGame(roomId);
      console.info('[Lobby] startGame RPC completed', {
        returnedStatus: updatedRoom?.status,
        returnedId: updatedRoom?.id,
      });

      // Small delay to ensure DB update propagates
      await new Promise(resolve => setTimeout(resolve, 100));

      console.info('[Lobby] Navigating to game page');
      navigate(gamePath(roomId), { replace: true });
    } catch (err) {
      console.error('[Lobby] startGame failed:', err);
      setError(err.message ?? t("Oyun başlatılamadı.", "Could not start the game."));
      restartInactivityTimer();
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }

  const generateAI = useCallback(async () => {
    if (generatingAI) return;
    setGeneratingAI(true); setError('');
    try {
      const { data, error: aiError } = await supabase.functions.invoke('generate-room-questions', { body: { roomId } });
      if (aiError) {
        const detail = await aiError.context?.json?.().catch(() => null);
        throw new Error(detail?.error || aiError.message);
      }
      if (data?.error) throw new Error(data.error);
      setRoom(await getRoomById(roomId));
    } catch (e) { setError(aiErrorMessage(e.message)); }
    finally { setGeneratingAI(false); getRoomById(roomId).then(setRoom).catch(() => {}); }
  }, [generatingAI, roomId]);
  const autoAIStarted = useRef(false);
  useEffect(() => {
    if (room?.ai_status === 'pending' && room.host_user_id === userId && !autoAIStarted.current) {
      autoAIStarted.current = true;
      generateAI();
    }
  }, [room?.ai_status, room?.host_user_id, userId, generateAI]);

  if (loading) {
    return (
      <div className="lobby-studio">
        <div className="flex min-h-screen items-center justify-center px-4">
          <p role="status" className="animate-pulse text-slate-400">{t("Lobi yükleniyor…", "Loading lobby…")}</p>
        </div>
      </div>
    );
  }

  return (
    <GameThemeSurface className="lobby-studio" context="lobby">
      <AgoraSessionProvider room={room} myPlayer={myPlayer} userId={userId}>
        <div className="relative z-10 min-h-screen px-4 py-8">
          <div className="lobby-studio__shell mx-auto">
            <GrowthRoomPresentation roomId={roomId}/>
            <div className="lobby-studio__masthead"><span>Akıl<span>Voltası</span></span><span>{t("OYUN ÖNCESİ", "BEFORE THE GAME")}</span></div>
            <header className="lobby-studio__header">
          <p className="lobby-studio__eyebrow">{t("EKİBİN TOPLANIYOR", "YOUR GROUP IS GATHERING")}</p>
          <h1>{room ? getGameModeLabel(room.game_mode) : t("Yarışma lobisi", "Game lobby")}</h1>
          <p className="lobby-studio__intro">{t("Arkadaşlarını çağır. Yerini al. Bir sonraki hamleni düşün.", "Invite your friends. Take your seat. Plan your next move.")}</p>

          <div className="lobby-studio__code mt-3 flex flex-wrap items-center justify-center gap-3" aria-label={t("Lobi kodu", "Lobby code")}>
            <p className="font-mono text-4xl font-bold tracking-[0.2em] text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.2)]">
              {lobbyCode || '——'}
            </p>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!lobbyCode}
              className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-800"
            >
              {copyHint || t("Kodu kopyala", "Copy code")}
            </button>
          </div>

            <div className="lobby-studio__invite"><InviteLink code={lobbyCode} /></div>
            {room?.entry_fee > 0 && <p className="mt-4 text-neonYellow font-bold">{t("Büyük Rest · Giriş:", "High Stakes · Entry:")} {room.entry_fee} {t("Coin · Kasa:", "Coins · Pool:")} {room.pot} {t("Coin · Ödül:", "Coins · Prize:")} {Math.floor(room.pot * 0.9)} Coin</p>}
          {room?.ai_enabled && <div className="my-4 rounded-xl border border-neonPink p-4 text-sm">
            <p>{t("Özel AI soruları:", "Custom AI questions:")} {room.ai_status === 'ready' ? t("Hazır", "Ready") : room.ai_status === 'failed' ? t("Üretilemedi; ücret iade edildi", "Generation failed; fee refunded") : t("Hazırlanmayı bekliyor", "Waiting for preparation")}</p>
            {room.host_user_id === userId && room.ai_status !== 'ready' && <button disabled={generatingAI} onClick={generateAI} className="mt-2 rounded-lg bg-neonPink px-4 py-2">{generatingAI ? t("Sorular üretiliyor…", "Generating questions…") : room.ai_status === 'failed' ? t("Tekrar üret (1000 Coin)", "Generate again (1000 Coins)") : t("AI sorularını hazırla", "Prepare AI questions")}</button>}
          </div>}
          {room && (
            <p className="mt-3 text-sm text-slate-400">
              <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs text-indigo-300">
                {getGameModeLabel(room.game_mode)}
              </span>
              {' · '}
              {getCategoryLabel(room.category)} ·{' '}
              {room.game_mode === 'risk_zinciri' ? t("Riskini seç · Doğru/yanlış karar ver", "Choose your risk · Decide true or false") : room.game_mode === 'speedrun'
                ? t("{seconds}s toplam", "{seconds}s total", {seconds: room.total_game_seconds})
                : room.game_mode === 'ben_bilirim'
                  ? t("{seconds}s cevap · {letters} harf", "{seconds}s per answer · {letters} letters", {seconds: room?.question_time_seconds ?? BEN_BILIRIM_DEFAULT_QUESTION_TIME, letters: room?.total_letters ?? 10})
                  : t("{seconds}s/soru", "{seconds}s/question", {seconds: room?.question_time_seconds ?? 15})}
              {' · '}
              {room.game_mode !== 'ben_bilirim' && (
                <>
                  {room.total_questions} {t("soru ·", "questions ·")}{' '}
                </>
              )}
              <span className="text-slate-300">{seatedCount}{t("/6 oyuncu", "/6 players")}</span>
              {room.cameras_enabled && (
                <>
                  {' · '}
                  <span className="text-emerald-400">{t("📹 Kameralı lobi", "📹 Video lobby")}</span>
                </>
              )}
            </p>
          )}
        </header>

        {error && (
          <div
            role="alert"
            className="relative z-10 mb-6 rounded-xl border border-red-500/40 bg-red-950/80 px-4 py-3 text-center text-sm text-red-300 backdrop-blur-sm"
          >
            {error}
          </div>
        )}

          <div className="lobby-studio__role" role="status"><strong>{isHost ? t("Odanın kurucususun", "You are the host") : isSeated ? t("Yarışmacısın", "You are a contestant") : t("İzleyicisin", "You are a spectator")}</strong><span>{isHost ? t("Ekip hazır olduğunda oyunu sen başlatırsın.", "Start the game when everyone is ready.") : isSeated ? t("Oyunun başlamasını burada bekle; otomatik olarak yarışmaya geçeceksin.", "Wait here for the game to start; you will join automatically.") : t("Oyun başlayınca soruları ve canlı puanları takip edebilirsin.", "Follow the questions and live scores when the game begins.")}</span></div>
          <div className="lobby-studio__roster-heading"><h2>{t("Yarışmacılar", "Contestants")}</h2><span aria-live="polite">{seatedCount} {t("/ 6 koltuk dolu", "/ 6 seats occupied")}</span></div>
          <section
          aria-label={t("Koltuklar", "Seats")}
          className="lobby-studio__seats grid grid-cols-2 sm:grid-cols-3"
        >
          {SEAT_NUMBERS.map((num) => {
            const occupant = seatMap.get(num);
            return (
              <LobbySeatAgora
                key={num}
                seatNumber={num}
                player={occupant}
                isMe={occupant?.user_id === userId}
                camerasEnabled={Boolean(room?.cameras_enabled)}
              />
            );
          })}
        </section>

        {spectators.length > 0 && (
          <section className="mt-6 rounded-xl border border-slate-700/60 bg-slate-900/70 p-4 backdrop-blur-sm">
            <h2 className="mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase"> {t("İzleyiciler (", "Spectators (")}{spectators.length})
            </h2>
            <ul className="flex flex-wrap gap-2">
              {spectators.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center gap-2 rounded-full border border-slate-600 bg-surface-muted px-2 py-1 pr-3 text-sm text-slate-300"
                >
                  <UserAvatar
 userId={s.user_id} roomNewTab={true}
                    avatarUrl={s.avatar_url}
                    username={s.display_name}
                    equippedTitle={s.equipped_title}
                    equippedFrame={s.equipped_frame}
                    size="xs"
                    showTitle={false}
                  />
                  <PlayerRoomLink userId={s.user_id} username={s.display_name} newTab>{s.display_name}</PlayerRoomLink>
                  {s.user_id === userId && (
                    <span className="ml-1 text-indigo-300">{t("(Sen)", "(You)")}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isBenBilirimLobby && room?.status === 'waiting' && (
          <section className="mb-8 space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 backdrop-blur-sm">
            <div>
              <label htmlFor="word-room-language" className="mb-2 block text-sm font-medium text-amber-100">{t('Ortak soru ve cevap dili', 'Shared question and answer language')}</label>
              <select id="word-room-language" value={room.content_language || 'tr'} disabled={!isHost || savingLanguage || starting} onChange={async event => {
                const next = event.target.value;
                if (languageLock.current || startingRef.current || !isHost) return;
                languageLock.current = true; setSavingLanguage(true); setError('');
                try {
                  const result = await supabase.rpc('set_room_content_language', { p_room_id: roomId, p_language: next });
                  if (result.error) throw result.error;
                  setRoom(current => current ? { ...current, content_language: next } : current);
                } catch (error) {
                  setError(String(error?.message || '').includes('ENGLISH_WORD_AI_UNAVAILABLE')
                    ? t('İngilizce kelime odalarında özel AI soruları kullanılamaz.', 'Custom AI questions are unavailable in English word rooms.')
                    : t('Soru dili kaydedilemedi. Tekrar dene.', 'Could not save question language. Try again.'));
                } finally { languageLock.current = false; setSavingLanguage(false); }
              }} className="w-full max-w-xs rounded-lg border border-amber-500/40 bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-60">
                <option value="tr">Türkçe</option><option value="en">English</option>
              </select>
              <p className="mt-2 text-xs text-amber-200/80">{t('Bu odadaki herkes aynı dilde soruları ve cevap kelimelerini kullanır. Kişisel arayüz dilin değişmez.', 'Everyone in this room uses questions and answer words in the same language. Your personal interface language stays unchanged.')}</p>
              {savingLanguage && <p role="status">{t('Dil kaydediliyor…', 'Saving language…')}</p>}
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-amber-100"> {t("Toplam Harf Sayısı", "Total Letters")} {!isHost && (
                  <span className="ml-2 text-xs font-normal text-slate-400"> {t("(Host ayarlar)", "(Host setting)")} </span>
                )}
              </label>
              <select
                value={totalLetters}
                onChange={(e) => handleTotalLettersChange(e.target.value)}
                disabled={!isHost || savingLetters}
                className="w-full max-w-xs rounded-lg border border-amber-500/40 bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {BEN_BILIRIM_TOTAL_LETTER_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n === BEN_BILIRIM_LETTER_COUNT ? t("{n} (Hepsi)", "{n} (All)", {n}) : n}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-amber-200/80"> {t("Oyun başlayınca alfabeden rastgele bu kadar harf seçilir.", "This many random letters are selected from the alphabet when the game starts.")} </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-amber-100"> {t("Soru Başına Süre", "Time per Question")} {!isHost && (
                  <span className="ml-2 text-xs font-normal text-slate-400"> {t("(Host ayarlar)", "(Host setting)")} </span>
                )}
              </label>
              <select
                value={questionTimeSeconds}
                onChange={(e) => handleQuestionTimeChange(e.target.value)}
                disabled={!isHost || savingQuestionTime}
                className="w-full max-w-xs rounded-lg border border-amber-500/40 bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {BEN_BILIRIM_QUESTION_TIME_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} {t("saniye", "seconds")}{sec === BEN_BILIRIM_DEFAULT_QUESTION_TIME ? t(" (Varsayılan)", " (Default)") : ''}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-amber-200/80"> {t("Harf seçildikten sonra yarışmacının cevaplama süresi.", "Time for the contestant to answer after choosing a letter.")} </p>
            </div>
          </section>
        )}

        <LobbySabotagePractice key={roomId} />

        <footer className="lobby-studio__actions mt-10 flex flex-col items-center gap-4">
          <p role="status" className="lobby-studio__readiness">{seatedCount < MIN_PLAYERS_TO_START ? t("Başlamak için {count} oyuncu daha bekleniyor.", "Waiting for {count} more players to start.", {count: MIN_PLAYERS_TO_START - seatedCount}) : t("Ekip toplandı. Kurucu oyunu başlatabilir.", "Everyone is here. The host can start the game.")}</p>
          {isHost ? (
            <button
              type="button"
              onClick={handleStartGame}
              disabled={starting || savingLanguage}
              className="lobby-studio__start w-full max-w-sm rounded-xl bg-emerald-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
            >
              {starting ? t("Başlatılıyor…", "Starting…") : t("Oyunu Başlat", "Start Game")}
            </button>
          ) : isSeated ? (
            <p className="text-center text-sm text-slate-400"> {t("Hostun oyunu başlatması bekleniyor…", "Waiting for the host to start…")} </p>
          ) : (
            <p className="text-center text-sm text-slate-400"> {t("İzleyici olarak lobidesiniz. Oyun host tarafından başlatılacak.", "You are spectating. The host will start the game.")} </p>
          )}

          <button
            type="button"
            onClick={handleLeave}
            disabled={leaving || !myPlayer}
            className="text-sm text-slate-500 transition hover:text-red-400 disabled:opacity-50"
          >
            {leaving ? t("Ayrılıyor…", "Leaving…") : t("Lobiden ayrıl", "Leave lobby")}
          </button>

          <Link
            to={homePath()}
            onClick={(e) => {
              if (myPlayer && !hasLeftRef.current) {
                e.preventDefault();
                handleLeave();
              }
            }}
            className="text-sm text-indigo-400 hover:text-indigo-300"
          > {t("← Ana sayfaya dön", "← Back to home")} </Link>
          <p className="lobby-studio__timeout">{t("3 dakika işlem yapılmazsa bekleme odası otomatik kapanır.", "The waiting room closes automatically after 3 minutes of inactivity.")}</p>
            </footer>
          </div>
        </div>
      </AgoraSessionProvider>
    </GameThemeSurface>
  );
}
