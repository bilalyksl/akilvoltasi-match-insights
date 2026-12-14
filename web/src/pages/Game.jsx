import { t, useLanguage } from '../lib/i18n';
import { localizeQuestion } from '../lib/questionLocale';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './game-studio.css';
import CenterGameTimer from '../components/CenterGameTimer';
import GameFinishedScreen from '../components/GameFinishedScreen';
import PlayerAvatar from '../components/PlayerAvatar';
import GameTimer from '../components/GameTimer';
import Scoreboard from '../components/Scoreboard';
import SpectatorSpeedrunView from '../components/SpectatorSpeedrunView';
import SpectatorBenBilirimView from '../components/SpectatorBenBilirimView';
import BenBilirimGameView from '../components/benBilirim/BenBilirimGameView';
import TomatoSplatterOverlay from '../components/TomatoSplatterOverlay';
import { AgoraSessionProvider } from '../context/AgoraSessionContext';
import { useAgora } from '../context/AgoraSessionContext';
import CompetitorVideoFrame from '../components/agora/CompetitorVideoFrame';
import { homePath, lobbyPath } from '../lib/appPaths';
import { isRegisteredUser, waitForAuthUser } from '../services/authService';
import {
  OPTION_LABELS,
  advanceQuestion,
  canAdvanceQuestion,
  areAllCompetitorsDone,
  finishSpeedrunGame,
  getQuestionAtIndex,
  getRemainingMs,
  getSeatedPlayers,
  getTotalTimerMs,
  hasPlayerFinishedAll,
  isBenBilirimMode,
  isClassicMode,
  isSpeedrunMode,
  isTimeExpired,
  parseQuestionOptions,
  submitAnswer,
  persistPlayerAnswersBatch,
} from '../services/gameService';
import { cleanupGhostChannels, clearTomatoDebuff, getMyRoomPlayer, getRoomById, getRoomPlayers, subscribeToLobby, throwTomato, broadcastThrowTomato } from "../services/roomService";
import {
  fetchQuestionsForRoom,
} from '../services/userSolvedQuestionsService';
import { useRoomStateRecovery } from '../hooks/useRoomStateRecovery';
import { supabase } from '../lib/supabaseClient';

function shouldSyncOnRealtimeStatus(status) {
  return (
    status === 'CHANNEL_ERROR' ||
    status === 'CLOSED' ||
    status === 'TIMED_OUT' ||
    status === 'RECONNECT_SCHEDULED'
  );
}

export default function Game() {
  const language = useLanguage();
  const { roomId } = useParams();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [myPlayer, setMyPlayer] = useState(null);
  const [userId, setUserId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [remainingMs, setRemainingMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [tomatoTargetId, setTomatoTargetId] = useState(null);
  const [classicAnswerState, setClassicAnswerState] = useState(null);

  const finishCalledRef = useRef(false);
  const isRegisteredMemberRef = useRef(false);
  const tomatoClearTimerRef = useRef(null);
  const throwTomatoDbWriteRef = useRef(false);
  const lobbyRealtimeRef = useRef(null);
  const [realtimeHealthy, setRealtimeHealthy] = useState(false);
  const sessionAnswersRef = useRef([]);
  const questionsLoadedRef = useRef(false);

  const applyDirectRoomState = useCallback((state) => {
    if (!state?.room) return;
    console.info('[Game] applyDirectRoomState called', {
      questionsLoaded: questionsLoadedRef.current,
    });
    setRoom(state.room);
    setPlayers(state.players ?? []);
    if (state.myPlayer) setMyPlayer(state.myPlayer);
    setRemainingMs(getRemainingMs(state.room));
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

  const isTomatoDebuffed = myPlayer?.active_debuff === 'tomato';

  const speedrun = isSpeedrunMode(room);
  const classic = isClassicMode(room);
  const benBilirim = isBenBilirimMode(room);
  const isSpectator = myPlayer?.role === 'spectator';
  const isCompetitor = myPlayer && !isSpectator;
  const isHost = myPlayer?.role === 'host';
  const timeExpired = room ? isTimeExpired(room) : false;
  const playerFinished = myPlayer && room && hasPlayerFinishedAll(myPlayer, room);

  const questionIndex = useMemo(() => {
    if (!room || !myPlayer) return 0;
    if (speedrun) {
      return Math.min(
        myPlayer.current_question_index ?? 0,
        Math.max(0, room.total_questions - 1)
      );
    }
    return room.current_question_index ?? 0;
  }, [room, myPlayer, speedrun]);

  const currentQuestion = useMemo(
    () => localizeQuestion(getQuestionAtIndex(questions, questionIndex), language),
    [questions, questionIndex]
  );

  const optionTexts = useMemo(
    () => parseQuestionOptions(currentQuestion?.options),
    [currentQuestion]
  );

  const seatedPlayers = useMemo(() => getSeatedPlayers(players), [players]);
  const allCompetitorsDone = useMemo(
    () => (room && speedrun ? areAllCompetitorsDone(players, room) : false),
    [players, room, speedrun]
  );
  const showAdvance = isHost && classic && canAdvanceQuestion(room, players);
  const currentClassicReceipt = classicAnswerState?.question_index === questionIndex ? classicAnswerState : null;
  const classicChoicesRevealed = classic && Boolean(currentClassicReceipt?.revealed_at);
  const isFinished = room?.status === 'finished';

  const hasAnsweredClassic = classic && myPlayer?.state === 'answered';
  const optionsLocked =
    !isCompetitor ||
    isFinished ||
    timeExpired ||
    playerFinished ||
    isTomatoDebuffed ||
    (classic && hasAnsweredClassic) ||
    room?.status !== 'playing';

  const refreshTimer = useCallback(() => {
    if (room?.status === 'playing') {
      setRemainingMs(getRemainingMs(room));
    }
  }, [room]);

  useEffect(() => {
    if (!classic || !roomId || room?.status !== 'playing') return undefined;
    let cancelled = false;
    let busy = false;
    async function refreshClassicReceipt() {
      if (busy) return;
      busy = true;
      try {
        const { data, error: receiptError } = await supabase.rpc('get_classic_answer_state', { p_room_id: roomId });
        if (receiptError) throw receiptError;
        // Read the committed collective reveal in one snapshot. Individual
        // Realtime row events must not reveal a partly delivered answer list.
        const revealedPlayers = data?.revealed_at ? data.players : null;
        if (!cancelled && data) {
          setClassicAnswerState({ ...data, players: revealedPlayers });
          if (revealedPlayers) setPlayers(revealedPlayers);
        }
      } catch (err) {
        console.warn('Klasik cevap durumu alınamadı:', err);
      } finally {
        busy = false;
      }
    }
    refreshClassicReceipt();
    const timer = window.setInterval(refreshClassicReceipt, 1000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [classic, roomId, room?.status, questionIndex]);

  useEffect(() => {
    let cancelled = false;
    let cleanupLobby = () => {};

    // Force cleanup ghost channels on mount
    cleanupGhostChannels(roomId);

    async function init() {
      console.info('[Game] Initializing game page', { roomId });
      setLoading(true);
      setError('');
      finishCalledRef.current = false;

      const withTimeout = (promise, ms, message) =>
        Promise.race([
          promise,
          new Promise((_, reject) =>
            window.setTimeout(() => reject(new Error(message)), ms)
          ),
        ]);

      try {
        const user = await waitForAuthUser(15, 150);
        if (cancelled) return;
        if (!user) {
          setError(t("Oturum doğrulanamadı.", "Your session could not be verified."));
          setLoading(false);
          return;
        }

        setUserId(user.id);
        isRegisteredMemberRef.current = isRegisteredUser(user);

        console.info('[Game] Fetching room data');
        const [roomData, me, playerList] = await withTimeout(
          Promise.all([
            getRoomById(roomId),
            getMyRoomPlayer(roomId, user.id),
            getRoomPlayers(roomId),
          ]),
          8000,
          t("Oda verileri alınırken zaman aşımı.", "Loading the room timed out.")
        );

        if (cancelled) return;

        console.info('[Game] Room data fetched', {
          roomStatus: roomData?.status,
          gameMode: roomData?.game_mode,
          playerCount: playerList?.length,
          hasMyPlayer: !!me,
        });

        if (!me) {
          setError(t("Bu odada değilsiniz.", "You are not in this room."));
          setLoading(false);
          return;
        }

        if (roomData.status === 'waiting') {
          console.info('[Game] Room is waiting, redirecting to lobby');
          navigate(lobbyPath(roomId), { replace: true });
          return;
        }

        console.info('[Game] Fetching questions');
        const questionList = await withTimeout(
          fetchQuestionsForRoom(roomData, playerList, { userId: user.id }),
          8000,
          t("Soru listesi alınırken zaman aşımı.", "Loading the questions timed out.")
        );
        if (cancelled) return;

        console.info('[Game] Questions fetched', { questionCount: questionList?.length });

        setQuestions(questionList);
        setRoom(roomData);
        setMyPlayer(me);
        setPlayers(playerList);
        setRemainingMs(getRemainingMs(roomData));
        questionsLoadedRef.current = true;

        const lobbySub = subscribeToLobby(roomId, {
          initialPlayers: playerList,
          initialRoom: roomData,
          onChannelStatus: (status, meta) => {
            if (cancelled) return;
            setRealtimeHealthy(status === 'SUBSCRIBED');
            if (import.meta.env.DEV) {
              console.info('[Game] Realtime kanal:', status, meta);
            }
            if (shouldSyncOnRealtimeStatus(status)) {
              lobbySub.syncFromDatabase().catch(() => {});
            }
          },
          onPlayersChange: (next) => {
            if (cancelled) return;
            setPlayers((prev) => {
              if (finishCalledRef.current && prev.length > 0) {
                return prev;
              }
              return next;
            });
            if (finishCalledRef.current) return;
            const meNext = next.find((p) => p.user_id === user.id);
            if (meNext) setMyPlayer(meNext);
          },
          // Results are left individually; legacy close broadcasts cannot end everyone’s results.
          onRoomClosed: () => {},
          onRoomDeleted: () => {
            if (cancelled) return;
            if (finishCalledRef.current) {
              navigate(homePath(), { replace: true });
            }
          },
          onRoomChange: (nextRoom) => {
            if (cancelled) return;
            console.info('[Game] Room changed via realtime', {
              newStatus: nextRoom?.status,
              questionsLoaded: questionsLoadedRef.current,
              hasQuestions: !!(questions && questions.length > 0),
            });
            setRoom(nextRoom);
            setRemainingMs(getRemainingMs(nextRoom));
            if (nextRoom.status === 'finished') {
              finishCalledRef.current = true;
            }
          },
          onThrowTomato: (payload) => {
            if (cancelled) return;
            // Legacy broadcast is ignored; authoritative inventory effects are rendered by SabotageArena.
            setTimeout(() => setTomatoTargetId(null), 2000);
          },
        });
        lobbyRealtimeRef.current = lobbySub;
        cleanupLobby = () => lobbySub.unsubscribe();
      } catch (err) {
        if (!cancelled) setError(err.message ?? t("Oyun yüklenemedi.", "The game could not be loaded."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
      setRealtimeHealthy(false);
      cleanupLobby();
      lobbyRealtimeRef.current = null;
      // Force cleanup ghost channels on unmount
      cleanupGhostChannels(roomId);
    };
  }, [roomId, navigate]);

  useEffect(() => {
    if (room?.status !== 'playing') return undefined;
    const id = window.setInterval(refreshTimer, 100);
    return () => clearInterval(id);
  }, [room?.status, room?.question_started_at, refreshTimer]);

  useEffect(() => {
    if (tomatoClearTimerRef.current) {
      clearTimeout(tomatoClearTimerRef.current);
      tomatoClearTimerRef.current = null;
    }

    if (myPlayer?.active_debuff !== 'tomato' || !myPlayer?.id) return undefined;

    tomatoClearTimerRef.current = window.setTimeout(() => {
      clearTomatoDebuff(myPlayer.id).catch((err) => {
        console.error('Domates efekti temizlenemedi:', err);
      });
    }, 4000);

    return () => {
      if (tomatoClearTimerRef.current) {
        clearTimeout(tomatoClearTimerRef.current);
        tomatoClearTimerRef.current = null;
      }
    };
  }, [myPlayer?.active_debuff, myPlayer?.id]);

  async function handleThrowTomato(senderPlayerId, targetPlayerId) {
    if (!room?.id || !myPlayer?.user_id) return;

    const targetPlayer = players.find((p) => p.id === targetPlayerId);
    if (!targetPlayer) return;

    try {
      // Broadcast the tomato throw event for instant UI feedback using existing lobby channel
      const lobbyChannel = lobbyRealtimeRef.current?.channel;
      if (lobbyChannel) {
        await broadcastThrowTomato(room.id, {
          senderPlayerId,
          targetPlayerId,
          senderUserId: myPlayer.user_id,
          targetUserId: targetPlayer.user_id,
        }, lobbyChannel);
      }

      // Throttled DB write - only persist every 3 seconds max
      if (!throwTomatoDbWriteRef.current) {
        throwTomatoDbWriteRef.current = true;
        setTimeout(() => {
          throwTomatoDbWriteRef.current = false;
        }, 3000);

        try {
          await throwTomato(senderPlayerId, targetPlayerId);
        } catch (dbErr) {
          console.warn('[Game] Domates DB yazması başarısız (broadcast zaten gönderildi):', dbErr);
        }
      }
    } catch (err) {
      setError(err.message ?? t("Domates atılamadı.", "The tomato could not be thrown."));
    }
  }

  useEffect(() => {
    if (!speedrun || room?.status !== 'playing') return undefined;

    let cancelled = false;

    async function tryFinishSpeedrun() {
      if (cancelled || finishCalledRef.current) return;
      const timeUp = remainingMs <= 0;
      if (!timeUp && !allCompetitorsDone) return;

      try {
        // Flush accumulated answers before finishing
        if (sessionAnswersRef.current.length > 0) {
          try {
            await persistPlayerAnswersBatch(roomId, sessionAnswersRef.current);
            console.info('[Game] Speedrun batch persist completed:', sessionAnswersRef.current.length, 'answers');
          } catch (err) {
            console.warn('[Game] Speedrun batch persist failed:', err);
          }
          sessionAnswersRef.current = [];
        }

        const updated = await finishSpeedrunGame(roomId);
        if (cancelled) return;
        setRoom(updated);
        if (updated?.status === 'finished') {
          finishCalledRef.current = true;
        }
      } catch (err) {
        console.error('Speedrun bitirilemedi:', err);
      }
    }

    tryFinishSpeedrun();
    const intervalId = window.setInterval(tryFinishSpeedrun, 2000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [speedrun, room?.status, remainingMs, allCompetitorsDone, roomId]);

  async function handleSelectOption(index) {
    if (optionsLocked || !currentQuestion || submitting) return;

    const timeTakenMs = classic
      ? Date.now() - new Date(room.question_started_at).getTime()
      : 0;

    setSubmitting(true);
    setError('');

    try {
      const updatedPlayer = await submitAnswer({
        roomId,
        questionId: currentQuestion.id,
        selectedIndex: index,
        timeTakenMs,
        userId,
        playerRecord: myPlayer,
      });

      // Accumulate answer for batch persistence
      const correctIndex = currentQuestion?.correct_index;
      const isCorrect = index === correctIndex;

      sessionAnswersRef.current.push({
        room_player_id: myPlayer.id,
        question_id: currentQuestion.id,
        question_index: questionIndex,
        selected_index: index,
        is_correct: isCorrect,
        time_taken_ms: Math.round(timeTakenMs),
        user_id: userId,
      });

      // Update local player state
      if (updatedPlayer) {
        setMyPlayer(updatedPlayer);
        if (classic) setClassicAnswerState((state) => ({ ...(state?.question_index === questionIndex ? state : {}), question_index: questionIndex, selected_option_index: index }));
      }
    } catch (err) {
      setError(err.message ?? t("Cevap gönderilemedi.", "Your answer could not be submitted."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdvance() {
    if (!showAdvance || advancing) return;
    setAdvancing(true);
    setError('');
    try {
      // Flush accumulated answers when advancing in classic mode
      if (sessionAnswersRef.current.length > 0) {
        try {
          await persistPlayerAnswersBatch(roomId, sessionAnswersRef.current);
          console.info('[Game] Classic mode batch persist completed:', sessionAnswersRef.current.length, 'answers');
        } catch (err) {
          console.warn('[Game] Classic mode batch persist failed:', err);
        }
        sessionAnswersRef.current = [];
      }

      await advanceQuestion(roomId);
    } catch (err) {
      setError(err.message ?? t("İlerletilemedi.", "Could not advance."));
    } finally {
      setAdvancing(false);
    }
  }

  function getPlayerChoiceForOption(optionIndex) {
    return getSeatedPlayers(currentClassicReceipt?.players ?? []).filter((p) => p.selected_option_index === optionIndex);
  }

  if (loading && !questionsLoadedRef.current) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse text-slate-400">
          {loading ? t("Yarışma yükleniyor…", "Loading the match…") : t("Oda verileri yükleniyor…", "Loading room details…")}
        </p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-300">
          {error || t("Oyun verisi yüklenemedi.", "Game data could not be loaded.")}
        </p>
        <button
          type="button"
          onClick={() => navigate(lobbyPath(roomId), { replace: true })}
          className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400"
        > {t("Lobiye dön", "Back to lobby")} </button>
      </div>
    );
  }

  if (isFinished) {
    return (
      <GameFinishedScreen
        payout={room?.payout}
        players={players}
        userId={userId}
        gameMode={room?.game_mode}
        roomId={roomId}
      />
    );
  }

  const totalTimerMs = getTotalTimerMs(room);
  const camerasOn = Boolean(room?.cameras_enabled);

  return (
    <AgoraSessionProvider room={room} myPlayer={myPlayer} userId={userId}>
      {benBilirim && isSpectator && !isFinished ? (
        <SpectatorBenBilirimView
          room={room}
          players={players}
          questions={questions}
          userId={userId}
        />
      ) : benBilirim && !isFinished ? (
        <BenBilirimGameView
          room={room}
          players={players}
          questions={questions}
          myPlayer={myPlayer}
          userId={userId}
          isSpectator={isSpectator}
          isCompetitor={isCompetitor}
          camerasOn={camerasOn}
          error={error}
          lobbyChannel={lobbyRealtimeRef.current?.channel}
        />
      ) : speedrun && isSpectator && !isFinished ? (
        <SpectatorSpeedrunView
          room={room}
          players={players}
          questions={questions}
          remainingMs={remainingMs}
        />
      ) : (
        <GameCompetitorLayout
          room={room}
          camerasOn={camerasOn}
          speedrun={speedrun}
          isSpectator={isSpectator}
          isCompetitor={isCompetitor}
          isHost={isHost}
          classic={classic}
          questionIndex={questionIndex}
          remainingMs={remainingMs}
          totalTimerMs={totalTimerMs}
          error={error}
          playerFinished={playerFinished}
          timeExpired={timeExpired}
          isTomatoDebuffed={isTomatoDebuffed}
          hasAnsweredClassic={hasAnsweredClassic}
          classicChoicesRevealed={classicChoicesRevealed}
          currentClassicReceipt={currentClassicReceipt}
          optionsLocked={optionsLocked}
          submitting={submitting}
          advancing={advancing}
          showAdvance={showAdvance}
          currentQuestion={currentQuestion}
          optionTexts={optionTexts}
          myPlayer={myPlayer}
          players={players}
          userId={userId}
          handleSelectOption={handleSelectOption}
          handleAdvance={handleAdvance}
          handleThrowTomato={handleThrowTomato}
          getPlayerChoiceForOption={getPlayerChoiceForOption}
          tomatoTargetId={tomatoTargetId}
        />
      )}
    </AgoraSessionProvider>
  );
}

function GameCompetitorLayout({
  room,
  camerasOn,
  speedrun,
  isSpectator,
  isCompetitor,
  isHost,
  classic,
  questionIndex,
  remainingMs,
  totalTimerMs,
  error,
  playerFinished,
  timeExpired,
  isTomatoDebuffed,
  hasAnsweredClassic,
  classicChoicesRevealed,
  currentClassicReceipt,
  optionsLocked,
  submitting,
  advancing,
  showAdvance,
  currentQuestion,
  optionTexts,
  myPlayer,
  players,
  userId,
  handleSelectOption,
  handleAdvance,
  handleThrowTomato,
  getPlayerChoiceForOption,
  tomatoTargetId,
}) {
  useLanguage();
  const agora = useAgora();

  return (
    <div className="game-studio min-h-screen px-4 py-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 lg:flex-row">
        <div className="game-studio__main flex-1">
          <header className="game-studio__header mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-widest text-indigo-400 uppercase">
                {speedrun ? t("Zamana karşı", "Speedrun") : t("Klasik mod", "Classic mode")}
              </p>
              <p className="font-mono text-lg text-slate-300"> {t("Soru", "Question")} {Math.min(questionIndex + 1, room?.total_questions ?? 1)} / {room?.total_questions}
                {camerasOn && (
                  <span className="ml-2 text-emerald-400">{t("· 📹 Canlı", "· 📹 Live")}</span>
                )}
              </p>
            </div>
            {room?.status === 'playing' && (
              <div className="game-studio__timer flex flex-col items-center gap-1" aria-label={t("Kalan süre", "Time remaining")}>
                {speedrun ? (
                  <CenterGameTimer
                    remainingMs={remainingMs}
                    totalMs={totalTimerMs}
                    size="md"
                  />
                ) : (
                  <GameTimer remainingMs={remainingMs} totalMs={totalTimerMs} />
                )}
              </div>
            )}
          </header>

          <div className="game-studio__summary">
            <span>{isSpectator ? t("İzleyici", "Spectator") : t("Senin puanın", "Your score")} <strong>{isSpectator ? t("Canlı maç", "Live match") : (myPlayer?.score ?? 0)}</strong></span>
            <span>{speedrun ? t("Kendi hızında ilerle", "Play at your own pace") : t("Herkes aynı soruda", "Everyone answers the same question")}</span>
          </div>
          <progress className="game-studio__progress" aria-label={t("Soru ilerlemesi", "Question progress")} max={room?.total_questions || 1} value={Math.min(questionIndex + 1, room?.total_questions || 1)} />
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          {isSpectator && classic && (
            <p className="mb-4 rounded-lg border border-slate-600 bg-surface-muted/50 px-3 py-2 text-center text-sm text-slate-400"> {t("İzleyici modu (klasik) — ortak soru ve skorları takip ediyorsunuz.", "Spectator mode (classic) — follow the shared question and scores.")} </p>
          )}

          {isCompetitor && classic && hasAnsweredClassic && (
            <p role="status" className="game-studio__feedback mb-4 text-center text-sm text-emerald-400">
              {classicChoicesRevealed ? t("Cevaplar açıldı. Host sonraki soruya geçecek…", "Answers revealed. The host will advance to the next question…") : t("Cevabınız kaydedildi. Herkes cevapladığında seçimler birlikte açılacak…", "Answer saved. Choices will be revealed together when everyone has answered…")}
            </p>
          )}

          {isCompetitor && speedrun && playerFinished && (
            <p role="status" className="game-studio__feedback mb-4 text-center text-sm text-emerald-400"> {t("Tüm soruları bitirdiniz! Kalan süreyi bekleyin…", "You finished every question! Wait for the timer…")} </p>
          )}

          {isCompetitor && timeExpired && (
            <p role="status" className="game-studio__feedback mb-4 text-center text-sm text-amber-400"> {t("Süre doldu — oyun kilitlendi.", "Time is up — answers are locked.")} </p>
          )}

          {camerasOn && isCompetitor && (
            <div className="mb-4 max-w-xs">
              <CompetitorVideoFrame
                videoTrack={agora?.localVideoTrack}
                label
                isTomatoHit={false}
                placeholder={
                  agora?.status === 'connecting'
                    ? t("Kamera izni isteniyor…", "Requesting camera permission…")
                    : t("Yayın başlatılıyor…", "Starting the stream…")
                }
              />
              {agora?.error && (
                <p className="mt-1 text-xs text-amber-300">{agora.error}</p>
              )}
            </div>
          )}

          <section className="game-studio__question relative overflow-hidden rounded-2xl border border-slate-700/60 bg-surface-elevated p-6 shadow-xl">
            {isCompetitor && isTomatoDebuffed && <TomatoSplatterOverlay variant="full" />}
            {currentQuestion && !playerFinished ? (
              <>
                <h2 className="mb-8 text-center text-xl leading-relaxed font-semibold text-white sm:text-2xl">
                  <span className="sabotage-question">{currentQuestion.question_text}</span>
                </h2>

                <div className="game-studio__answers grid gap-3 sm:grid-cols-2">
                  {optionTexts.map((text, index) => {
                    const choosers = classicChoicesRevealed
                      ? getPlayerChoiceForOption(index)
                      : [];
                    const isMine = (classic ? currentClassicReceipt?.selected_option_index : myPlayer?.selected_option_index) === index;

                    return (
                      <button
                        key={index}
                        type="button"
                        disabled={optionsLocked || submitting}
                        onClick={() => handleSelectOption(index)}
                        aria-pressed={isMine}
                        data-selected={isMine}
                        className={[
                          'group relative flex items-start gap-3 rounded-xl border px-4 py-4 text-left transition',
                          optionsLocked
                            ? 'cursor-not-allowed opacity-70'
                            : 'hover:border-indigo-400 hover:bg-indigo-500/10 active:scale-[0.99]',
                          isMine
                            ? 'border-indigo-400 bg-indigo-500/20'
                            : 'border-slate-600 bg-surface-muted',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'flex size-9 shrink-0 items-center justify-center rounded-lg font-bold',
                            isMine
                              ? 'bg-indigo-500 text-white'
                              : 'bg-slate-700 text-slate-300',
                          ].join(' ')}
                        >
                          {OPTION_LABELS[index] ?? index + 1}
                        </span>
                        <span className="pt-1 text-sm text-slate-200 sm:text-base">
                          {text}
                        </span>
                        {choosers.length > 0 && (
                          <span className="game-studio__choosers absolute top-2 right-2 flex -space-x-1">
                            {choosers.slice(0, 3).map((p) => (
                              <span
                                key={p.id}
                                title={p.display_name}
                                className="inline-flex rounded-full ring-2 ring-slate-900"
                              >
                                <PlayerAvatar
 userId={p.user_id} roomNewTab={true}
                                  displayName={p.display_name}
                                  avatarUrl={p.avatar_url}
                                  size="xs"
                                />
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : playerFinished ? (
              <p className="py-12 text-center text-slate-400"> {t("Bekleme modunda — skor tablosunu izleyin.", "Waiting — follow the scoreboard.")} </p>
            ) : (
              <p className="text-center text-slate-400">{t("Soru yüklenemedi.", "The question could not be loaded.")}</p>
            )}
          </section>

          {showAdvance && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={handleAdvance}
                disabled={advancing}
                className="rounded-xl bg-emerald-500 px-8 py-3 font-semibold text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 disabled:opacity-60"
              >
                {advancing
                  ? t("İlerletiliyor…", "Advancing…")
                  : (room?.current_question_index ?? 0) + 1 >= (room?.total_questions ?? 0)
                    ? t("Oyunu Bitir", "Finish game")
                    : t("Sonraki Soru", "Next question")}
              </button>
            </div>
          )}

          {isHost && classic && !showAdvance && room?.status === 'playing' && (
            <p className="mt-4 text-center text-xs text-slate-500"> {t("Tüm oyuncular cevaplayınca veya süre dolunca ilerleyebilirsiniz.", "You can advance when everyone has answered or time is up.")} </p>
          )}
        </div>

        <div className="game-studio__scores w-full lg:w-72 lg:shrink-0">
          <Scoreboard
            players={players}
            currentUserId={userId}
            myPlayer={myPlayer}
            gamePlaying={room?.status === 'playing'}
            questionIndex={speedrun ? undefined : room?.current_question_index}
            speedrun={speedrun}
            totalQuestions={room?.total_questions ?? 10}
            onThrowTomato={undefined}
            tomatoTargetId={tomatoTargetId}
          />
        </div>
      </div>
    </div>
  );
}
