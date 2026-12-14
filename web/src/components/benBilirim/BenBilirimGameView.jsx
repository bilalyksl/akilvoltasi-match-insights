import { t, useLanguage } from '../../lib/i18n';
import PlayerRoomLink from '../PlayerRoomLink';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../../pages/game-studio.css';
import GameTimer from '../GameTimer';
import UserAvatar from '../UserAvatar';
import Scoreboard from '../Scoreboard';
import CompetitorVideoFrame from '../agora/CompetitorVideoFrame';
import { useAgora } from '../../context/AgoraSessionContext';
import {
  benBilirimHandleTimeout,
  benBilirimPressBuzzer,
  benBilirimSelectLetter,
  benBilirimSubmitAnswer,
  benBilirimTakeLetter,
  buildLetterPointsMap,
  getBenBilirimCurrentQuestionPoint,
  getBenBilirimQuestionState,
  getBenBilirimGameLetters,
  getBenBilirimRemainingMs,
  getBenBilirimAnswerSeconds,
  getBenBilirimTotalMs,
  getBenBilirimTurnUserId,
  getQuestionById,
  hasBenBilirimFailedOnQuestion,
  isBenBilirimBuzzerOpen,
  shouldTriggerBenBilirimExpire,
} from '../../services/benBilirimService';
import { BEN_BILIRIM_MIN_HIDDEN_LETTERS } from '../../constants/benBilirim';
import BenBilirimHarfAlButton from './BenBilirimHarfAlButton';
import { getSeatedPlayers } from '../../services/gameService';
import BenBilirimBuzzer from './BenBilirimBuzzer';
import BenBilirimLetterGrid from './BenBilirimLetterGrid';
import BenBilirimWordArea from './BenBilirimWordArea';
import {
  getBenBilirimRoundRevealKey,
  parseBenBilirimRoundReveal,
} from '../../services/benBilirimRoundSync';
import { broadcastBenBilirimReveal } from '../../services/roomService';

const BEN_BILIRIM_ANSWER_REVEAL_MS = 3000;

export default function BenBilirimGameView({
  room,
  players,
  questions,
  myPlayer,
  userId,
  isSpectator,
  isCompetitor,
  camerasOn,
  error: parentError,
  onBenBilirimReveal,
  lobbyChannel,
}) {
  useLanguage();
  const agora = useAgora();
  const [remainingMs, setRemainingMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [localError, setLocalError] = useState('');
  const [roundReveal, setRoundReveal] = useState(null);
  const [revealQuestionSnapshot, setRevealQuestionSnapshot] = useState(null);
  const [harfAlLocked, setHarfAlLocked] = useState(false);
  const [questionState, setQuestionState] = useState(null);
  const [questionStateError, setQuestionStateError] = useState('');
  const questionRequestRef = useRef(0);
  const expireInFlightRef = useRef(false);
  const harfAlLockRef = useRef(false);
  const harfAlInflightRef = useRef(0);
  const processedRoundRevealKeyRef = useRef(null);
  const roomRef = useRef(room);
  const previousQuestionIdRef = useRef(null);
  const answerRevealTimerRef = useRef(null);
  roomRef.current = room;

  const phase = room?.ben_bilirim_phase ?? 'letter_select';
  const turnUserId = getBenBilirimTurnUserId(room);
  const isMyTurn = turnUserId === userId;
  const gameLetters = useMemo(() => getBenBilirimGameLetters(room), [room]);
  const totalLettersInGame =
    gameLetters.length || room?.total_letters || room?.total_questions || 10;
  const iFailedThisQuestion = hasBenBilirimFailedOnQuestion(room, userId);
  const answerTimeExpired =
    Boolean(room?.ben_bilirim_answer_deadline) && remainingMs <= 0;
  const buzzerOpen = isBenBilirimBuzzerOpen(room);
  const letterPointsByLetter = useMemo(
    () => buildLetterPointsMap(questions),
    [questions]
  );
  const currentQuestion = useMemo(
    () => getQuestionById(questions, room?.current_question_id),
    [questions, room?.current_question_id]
  );
  const safeQuestion = questionState?.question_id === room?.current_question_id ? questionState : null;
  const refreshQuestionState = useCallback(async () => {
    const requestId = ++questionRequestRef.current;
    if (!room?.id || !room?.current_question_id) {
      setQuestionState(null);
      setQuestionStateError('');
      return;
    }
    try {
      const state = await getBenBilirimQuestionState(room.id);
      if (requestId !== questionRequestRef.current) return;
      setQuestionState(state);
      setQuestionStateError(state?.question_id === room.current_question_id ? '' : t("Soru güncelleniyor; yeniden yükleyebilirsin.", "Updating the question; you can reload it."));
    } catch (err) {
      if (requestId === questionRequestRef.current) setQuestionStateError(err.message || t("Soru yüklenemedi.", "The question could not be loaded."));
    }
  }, [room?.id, room?.current_question_id]);
  const revealedKey = JSON.stringify(room?.ben_bilirim_revealed_indices ?? []);
  useEffect(() => {
    void refreshQuestionState();
    return () => { questionRequestRef.current += 1; };
  }, [refreshQuestionState, revealedKey]);
  const revealedIndices = room?.ben_bilirim_revealed_indices ?? [];
  const currentQuestionPoint = getBenBilirimCurrentQuestionPoint(
    room,
    currentQuestion
  );
  const showHarfAl =
    isCompetitor &&
    phase === 'answering' &&
    isMyTurn &&
    !answerTimeExpired &&
    !buzzerOpen;
  const seatedPlayers = useMemo(() => getSeatedPlayers(players), [players]);

  const canTakeHarfAlNow = useCallback(
    (roomSnapshot = roomRef.current) => {
      if (safeQuestion?.question_id !== roomSnapshot?.current_question_id) return false;
      const hidden = [...(safeQuestion?.masked_word ?? '')].filter(char => char === '_').length;
      return hidden - harfAlInflightRef.current > BEN_BILIRIM_MIN_HIDDEN_LETTERS;
    },
    [safeQuestion]
  );

  const harfAlAtMax = !canTakeHarfAlNow(room) || harfAlLocked;
  const maxHarfAl = Math.max(0, (safeQuestion?.answer_length ?? 0) - BEN_BILIRIM_MIN_HIDDEN_LETTERS);
  const turnPlayer = useMemo(
    () => seatedPlayers.find((p) => p.user_id === turnUserId),
    [seatedPlayers, turnUserId]
  );
  const buzzerWinnerPlayer = useMemo(
    () => seatedPlayers.find((p) => p.user_id === room?.buzzer_winner),
    [seatedPlayers, room?.buzzer_winner]
  );

  const refreshTimer = useCallback(() => {
    setRemainingMs(getBenBilirimRemainingMs(room));
  }, [room]);

  useEffect(() => {
    refreshTimer();
    const id = window.setInterval(refreshTimer, 100);
    return () => clearInterval(id);
  }, [refreshTimer, room?.ben_bilirim_answer_deadline, phase]);

  useEffect(() => {
    setAnswerText('');
  }, [room?.current_question_id, phase, room?.current_turn_index]);

  const applyRoundReveal = useCallback(
    (rawReveal) => {
      const parsed = parseBenBilirimRoundReveal(rawReveal);
      if (!parsed) return;

      const revealKey = getBenBilirimRoundRevealKey(rawReveal);
      if (!revealKey || processedRoundRevealKeyRef.current === revealKey) return;
      processedRoundRevealKeyRef.current = revealKey;

      const question = getQuestionById(questions, parsed.questionId);
      if (question) {
        setRevealQuestionSnapshot(question);
      }

      if (parsed.outcome === 'winner' && parsed.winnerName) {
        setRoundReveal({
          type: 'winner',
          playerName: parsed.winnerName,
          answer: parsed.answer,
        });
      } else {
        setRoundReveal({
          type: 'no_winner',
          answer: parsed.answer,
        });
      }

      onBenBilirimReveal?.(rawReveal);
    },
    [questions, onBenBilirimReveal]
  );

  useEffect(() => {
    if (room?.current_question_id) {
      previousQuestionIdRef.current = room.current_question_id;
      return;
    }

    const reveal = room?.ben_bilirim_round_reveal;
    if (
      reveal &&
      room?.ben_bilirim_phase === 'letter_select' &&
      room?.status === 'playing'
    ) {
      applyRoundReveal(reveal);
    }

    previousQuestionIdRef.current = room?.current_question_id ?? null;
  }, [
    room?.current_question_id,
    room?.ben_bilirim_round_reveal,
    room?.ben_bilirim_phase,
    room?.status,
    applyRoundReveal,
  ]);

  useEffect(() => {
    if (room?.current_question_id) {
      processedRoundRevealKeyRef.current = null;
    }
  }, [room?.current_question_id]);

  useEffect(() => {
    if (!roundReveal) {
      if (answerRevealTimerRef.current) {
        clearTimeout(answerRevealTimerRef.current);
        answerRevealTimerRef.current = null;
      }
      return undefined;
    }

    answerRevealTimerRef.current = window.setTimeout(() => {
      setRoundReveal(null);
      setRevealQuestionSnapshot(null);
      answerRevealTimerRef.current = null;
    }, BEN_BILIRIM_ANSWER_REVEAL_MS);

    return () => {
      if (answerRevealTimerRef.current) {
        clearTimeout(answerRevealTimerRef.current);
        answerRevealTimerRef.current = null;
      }
    };
  }, [roundReveal]);

  // Süre 0 → Supabase'de buzzer_active (tüm oda üyeleri tetikleyebilir + yeniden dene)
  useEffect(() => {
    if (!shouldTriggerBenBilirimExpire(room)) return undefined;

    let cancelled = false;

    async function pushExpireToSupabase() {
      const current = roomRef.current;
      if (!current?.id || expireInFlightRef.current) return;
      if (isBenBilirimBuzzerOpen(current) && current.ben_bilirim_phase === 'buzzer') {
        return;
      }

      expireInFlightRef.current = true;
      try {
        await benBilirimHandleTimeout(current.id, { force: true });
      } catch (err) {
        console.error('Ben Bilirim süre dolumu (buzzer):', err);
      } finally {
        expireInFlightRef.current = false;
      }
    }

    pushExpireToSupabase();

    const retryId = window.setInterval(() => {
      if (cancelled) return;
      const current = roomRef.current;
      if (!current || !shouldTriggerBenBilirimExpire(current)) return;
      if (isBenBilirimBuzzerOpen(current)) return;
      pushExpireToSupabase();
    }, 1200);

    return () => {
      cancelled = true;
      clearInterval(retryId);
    };
  }, [
    room?.id,
    room?.status,
    room?.ben_bilirim_phase,
    room?.ben_bilirim_answer_deadline,
    room?.buzzer_active,
    room?.current_question_id,
    remainingMs,
  ]);

  const canSelectLetter =
    isCompetitor &&
    isMyTurn &&
    phase === 'letter_select' &&
    !busy &&
    !isSpectator;

  const canSubmitAnswer =
    isCompetitor &&
    Boolean(safeQuestion) &&
    !busy &&
    !answerTimeExpired &&
    ((phase === 'answering' && isMyTurn && !iFailedThisQuestion) ||
      (phase === 'buzzer_answering' &&
        room?.buzzer_winner === userId &&
        !iFailedThisQuestion));

  const showBuzzer =
    isCompetitor && buzzerOpen && !iFailedThisQuestion;

  const lockedAsTurnPlayer =
    isCompetitor &&
    ((phase === 'buzzer' && (isMyTurn || iFailedThisQuestion)) ||
      (phase === 'answering' && isMyTurn && answerTimeExpired) ||
      (phase === 'buzzer_answering' &&
        room?.buzzer_winner === userId &&
        answerTimeExpired));

  async function handleSelectLetter(letter) {
    if (!canSelectLetter) return;
    setBusy(true);
    setLocalError('');
    try {
      await benBilirimSelectLetter(room.id, letter);
    } catch (err) {
      setLocalError(err.message ?? t("Harf seçilemedi.", "Could not select a letter."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmitAnswer || !answerText.trim() || answerTimeExpired) return;
    setBusy(true);
    setLocalError('');
    try {
      const trimmed = answerText.trim();
      const updatedRoom = await benBilirimSubmitAnswer(room.id, trimmed);
      const reveal = updatedRoom?.ben_bilirim_round_reveal;
      if (reveal) {
        applyRoundReveal(reveal);
        if (lobbyChannel) {
          await broadcastBenBilirimReveal(room.id, reveal, lobbyChannel);
        }
      }
      setAnswerText('');
    } catch (err) {
      setLocalError(err.message ?? t("Cevap gönderilemedi.", "Your answer could not be submitted."));
    } finally {
      setBusy(false);
    }
  }

  async function handleTakeLetter() {
    if (harfAlLockRef.current || busy || harfAlLocked) return;
    if (!showHarfAl) return;

    const snapshot = roomRef.current;

    if (!canTakeHarfAlNow(snapshot)) return;

    harfAlLockRef.current = true;
    harfAlInflightRef.current += 1;
    setHarfAlLocked(true);
    setBusy(true);
    setLocalError('');

    try {
      await benBilirimTakeLetter(snapshot.id);
      await refreshQuestionState();
    } catch (err) {
      setLocalError(err.message ?? t("Harf alınamadı.", "Could not reveal a letter."));
    } finally {
      harfAlInflightRef.current = Math.max(0, harfAlInflightRef.current - 1);
      harfAlLockRef.current = false;
      setHarfAlLocked(false);
      setBusy(false);
    }
  }

  async function handleBuzzer() {
    if (!showBuzzer) return;
    setBusy(true);
    setLocalError('');
    try {
      await benBilirimPressBuzzer(room.id);
    } catch (err) {
      setLocalError(err.message ?? t("Buzzer kullanılamadı.", "Could not buzz in."));
    } finally {
      setBusy(false);
    }
  }

  const displayError = localError || parentError;
  const selectedCount = room?.selected_letters?.length ?? 0;
  const answerSeconds = getBenBilirimAnswerSeconds(room);
  const showAnswerReveal = Boolean(roundReveal);
  const wordFullyRevealed =
    showAnswerReveal && roundReveal?.type === 'no_winner';
  const questionForDisplay = currentQuestion ?? revealQuestionSnapshot;

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <p className="text-center text-slate-300">{t("Oda verileri yükleniyor…", "Loading room details…")}</p>
      </div>
    );
  }

  return (
    <div className="game-studio game-studio--letters relative min-h-screen px-4 py-6">
      {showAnswerReveal && roundReveal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 px-4 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <div
            className={`rounded-2xl border bg-slate-900/95 px-8 py-6 text-center shadow-2xl ${
              roundReveal.type === 'winner'
                ? 'border-amber-500/50'
                : 'border-emerald-500/50'
            }`}
          >
            {roundReveal.type === 'winner' ? (
              <>
                <p className="text-sm font-medium tracking-widest text-amber-400/90 uppercase"> {t("Doğru cevap", "Correct answer")} </p>
                <p className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                  <span className="text-amber-300">{roundReveal.playerName}</span>{' '} {t("Doğru Bildi!", "Got it right!")} </p>
                <p className="mt-3 text-lg text-slate-300">{roundReveal.answer}</p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium tracking-widest text-emerald-400/90 uppercase"> {t("Kimse bilemedi", "No one got it")} </p>
                <p className="mt-3 text-2xl font-bold text-white sm:text-3xl"> {t("Doğru Cevap:", "Correct answer:")}{' '}
                  <span className="text-emerald-300">{roundReveal.answer}</span>
                </p>
              </>
            )}
            <p className="mt-4 text-xs text-slate-400"> {t("Sonraki harfe geçiliyor…", "Moving to the next letter…")} </p>
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-6xl flex-col gap-6 lg:flex-row">
        <div className="game-studio__main flex-1">
          <header className="game-studio__header mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-widest text-amber-400 uppercase"> {t("Ben Bilirim", "I Know It")} </p>
              <p className="font-mono text-lg text-slate-300">
               {t("Harf", "Letter")}f {selectedCount} / {totalLettersInGame}
                {camerasOn && (
                  <span className="ml-2 text-emerald-400">{t("· 📹 Canlı", "· 📹 Live")}</span>
                )}
              </p>
            </div>
            {(phase === 'answering' || phase === 'buzzer_answering') &&
              room?.ben_bilirim_answer_deadline && (
                <div className="game-studio__timer shrink-0" aria-label={t("Kalan süre", "Time remaining")}>
                  <GameTimer
                    remainingMs={Math.max(0, remainingMs ?? 0)}
                    totalMs={Math.max(1000, getBenBilirimTotalMs(room) || answerSeconds * 1000)}
                  />
                </div>
              )}
          </header>

          <div className="game-studio__summary" role="status"><span>{isMyTurn ? t("Sıra sende", "Your turn") : t("Sıradaki yarışmacı", "Next contestant")} <strong>{isMyTurn ? t("Hazır ol", "Get ready") : (turnPlayer?.display_name ?? t("Bekleniyor", "Waiting"))}</strong></span><span>{phase === 'letter_select' ? t("Harf seçimi", "Letter selection") : buzzerOpen ? t("Buzzer açık", "Buzzer open") : t("Kelime turu", "Word round")}</span></div>
          {(displayError) && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2 text-sm text-red-300"
            >
              {displayError}
            </div>
          )}
          {room.current_question_id && !safeQuestion && !questionStateError && <p role="status">{t("Soru yükleniyor…", "Loading question…")}</p>}
          {questionStateError && <div role="alert" className="mb-4 text-red-300"><p>{questionStateError}</p><button type="button" onClick={() => void refreshQuestionState()}>{t("Soruyu yeniden yükle", "Reload question")}</button></div>}

          {isSpectator && (
            <p className="mb-4 text-center text-sm text-slate-400"> {t("İzleyici modu —", "Spectator mode —")}{' '}
              {turnPlayer ? (
                <>
                  <span className="text-amber-300">{turnPlayer.display_name}</span>{' '} {t("harf seçiyor / cevaplıyor", "is selecting a letter / answering")} </>
              ) : (
                t("yarışmacıları izliyorsunuz", "watching the contestants")
              )}
            </p>
          )}

          {phase === 'letter_select' && gameLetters.length > 0 && (
            <BenBilirimLetterGrid
              letters={gameLetters}
              selectedLetters={room?.selected_letters ?? []}
              letterPointsByLetter={letterPointsByLetter}
              onSelectLetter={handleSelectLetter}
              disabled={!canSelectLetter}
              activeTurnName={turnPlayer?.display_name}
            />
          )}

          {(phase === 'answering' ||
            phase === 'buzzer' ||
            phase === 'buzzer_answering' ||
            buzzerOpen ||
            showAnswerReveal) &&
            questionForDisplay && (
              <div className="game-studio__word space-y-6">
                <BenBilirimWordArea
                  question={questionForDisplay}
                  room={room}
                  revealedIndices={revealedIndices}
                  fullyRevealed={wordFullyRevealed}
                  maskedWord={safeQuestion?.masked_word}
                  revealWord={showAnswerReveal ? roundReveal?.answer : null}
                  category={room?.category}
                />

                {!showAnswerReveal && showHarfAl && (
                  <BenBilirimHarfAlButton
                    currentPoint={currentQuestionPoint}
                    onTakeLetter={handleTakeLetter}
                    disabled={busy || harfAlAtMax}
                    loading={busy || harfAlLocked}
                    atMaxLimit={harfAlAtMax && maxHarfAl > 0}
                  />
                )}

                {lockedAsTurnPlayer && (
                  <p className="text-center text-sm text-slate-400">
                    {t('Süren doldu veya yanlış cevap — diğer yarışmacılar buzzer için bekleniyor.', 'Time ran out or your answer was incorrect — waiting for other players to buzz in.')}
                  </p>
                )}

                {!showAnswerReveal &&
                  (canSubmitAnswer ||
                  (phase === 'answering' && isMyTurn) ||
                  (phase === 'buzzer_answering' &&
                    room?.buzzer_winner === userId)) && (
                  <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-3">
                    <label htmlFor="ben-bilirim-answer" className="block text-center text-sm text-slate-300"> {room?.content_language === 'en' ? t('İngilizce kelimeyi yazın', 'Type the English word') : t('Türkçe kelimeyi yazın', 'Type the Turkish word')} </label>
                    <input
                      id="ben-bilirim-answer"
                      type="text"
                      enterKeyHint="send"
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      disabled={busy || !canSubmitAnswer}
                      autoComplete="off"
                      className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-center text-lg font-semibold text-white uppercase tracking-widest focus:border-amber-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                      placeholder={canSubmitAnswer ? t('CEVAP', 'ANSWER') : t("Süre doldu", "Time is up")}
                    />
                    <button
                      type="submit"
                      disabled={busy || !canSubmitAnswer || !answerText.trim()}
                      className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-slate-900 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy ? t("Gönderiliyor…", "Submitting…") : t("Cevabı gönder", "Submit answer")}
                    </button>
                    {answerTimeExpired && (
                      <p className="text-center text-xs text-red-400"> {t("Süre doldu — cevap kabul edilmiyor.", "Time is up — answers are closed.")} </p>
                    )}
                  </form>
                )}

                {!showAnswerReveal && phase === 'buzzer_answering' && buzzerWinnerPlayer && (
                  <p className="text-center text-sm text-red-300">
                    Buzzer:{' '}
                    <span className="font-semibold">
                      {buzzerWinnerPlayer.display_name}
                    </span>{' '} {t("cevaplıyor", "is answering")} </p>
                )}

                {buzzerOpen && !isCompetitor && (
                  <p className="text-center text-sm text-red-300/90"> {t("Buzzer açık — yarışmacılar cevap verebilir.", "Buzzer open — contestants can answer.")} </p>
                )}

                {!showAnswerReveal && showBuzzer && (
                  <BenBilirimBuzzer
                    onPress={handleBuzzer}
                    disabled={busy}
                    loading={busy}
                  />
                )}

                {!isCompetitor && phase !== 'letter_select' && (
                  <p className="text-center text-xs text-slate-500"> {t("Soru ekranını canlı izliyorsunuz.", "You are watching the question live.")} </p>
                )}
              </div>
            )}
        </div>

        <aside className="w-full shrink-0 space-y-4 lg:w-72">
          {camerasOn && isCompetitor && myPlayer?.seat_number && (
            <div className="overflow-hidden rounded-xl border border-slate-700/60">
              <CompetitorVideoFrame
                label={t("Sen", "You")}
                videoTrack={agora?.localVideoTrack}
                isLocal
              />
            </div>
          )}
          <Scoreboard
            players={seatedPlayers}
            currentUserId={userId}
            myPlayer={myPlayer}
            gamePlaying={room?.status === 'playing'}
          />
          <div className="rounded-xl border border-slate-700/50 bg-surface-muted p-3">
            <p className="mb-2 text-xs font-medium text-slate-400 uppercase">{t("Sıra", "Turn")}</p>
            <ol className="space-y-2">
              {(room?.turn_order ?? []).map((uid, i) => {
                const p = seatedPlayers.find((pl) => pl.user_id === uid);
                if (!p) return null;
                const active = i === (room?.current_turn_index ?? 0);
                return (
                  <li
                    key={uid}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${
                      active ? 'bg-amber-500/15 text-amber-200' : 'text-slate-300'
                    }`}
                  >
                    <UserAvatar
 userId={p.user_id} roomNewTab={true}
                      avatarUrl={p.avatar_url}
                      username={p.display_name}
                      equippedTitle={p.equipped_title}
                      equippedFrame={p.equipped_frame}
                      size="xs"
                      showTitle={false}
                    />
                    <span className="truncate"><PlayerRoomLink userId={p.user_id} username={p.display_name} newTab>{p.display_name}</PlayerRoomLink></span>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
