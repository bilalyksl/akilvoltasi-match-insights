import { t } from '../lib/i18n.js';
import { supabase } from '../lib/supabaseClient';
import { GAME_MODE } from '../constants/gameOptions';
import {
  BEN_BILIRIM_BUZZER_ANSWER_SECONDS,
  BEN_BILIRIM_DEFAULT_QUESTION_TIME,
  BEN_BILIRIM_LETTERS,
  BEN_BILIRIM_MIN_HIDDEN_LETTERS,
} from '../constants/benBilirim';

const LETTER_ORDER = BEN_BILIRIM_LETTERS;

export async function getBenBilirimQuestionState(roomId) {
  const { data, error } = await supabase.rpc('get_ben_bilirim_question_state', { p_room_id: roomId });
  if (error) throw error;
  return data;
}

export function isBenBilirimMode(room) {
  return room?.game_mode === GAME_MODE.BEN_BILIRIM;
}

export function getBenBilirimGameLetters(room) {
  const pool = room?.game_letters;
  if (!Array.isArray(pool) || pool.length === 0) return [];
  const inPool = new Set(
    pool.map((l) => String(l).toLocaleUpperCase('tr-TR'))
  );
  return [...inPool].sort((a, b) => a.localeCompare(b, 'tr'));
}

export function hasBenBilirimFailedOnQuestion(room, userId) {
  if (!userId) return false;
  const failed = room?.ben_bilirim_failed_users;
  return Array.isArray(failed) && failed.includes(userId);
}

export function getBenBilirimTurnUserId(room) {
  const order = room?.turn_order;
  const idx = room?.current_turn_index ?? 0;
  if (!Array.isArray(order) || order.length === 0) return null;
  return order[idx % order.length] ?? null;
}

export function getBenBilirimAnswerWord(options) {
  return getBenBilirimDisplayWord(options);
}

/** Ekranda gösterilecek kelime — tr-TR büyük harf, I/İ dönüşümü yok */
export function getBenBilirimDisplayWord(options) {
  const raw = Array.isArray(options) ? options[0] : null;
  if (raw == null) return '';
  return formatBenBilirimDisplayText(raw);
}

export function formatBenBilirimDisplayText(str) {
  if (str == null || str === '') return '';
  return String(str).trim().toLocaleUpperCase('tr-TR');
}

/** Cevap karşılaştırması — I/İ toleranslı kanonik form */
export function clearTurkishChars(str) {
  if (str == null || str === '') return '';
  return String(str)
    .trim()
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .toLocaleUpperCase('tr-TR')
    .replace(/İ/g, 'I');
}

/** @deprecated Karşılaştırma için clearTurkishChars kullanın */
export function normalizeBenBilirimAnswer(str) {
  return clearTurkishChars(str);
}

export function compareBenBilirimAnswers(userAnswer, correctAnswer) {
  return clearTurkishChars(userAnswer) === clearTurkishChars(correctAnswer);
}

export function countBenBilirimHiddenLetters(word, revealedIndices = []) {
  if (!word) return 0;
  const effective = new Set(getBenBilirimEffectiveRevealedIndices(revealedIndices));
  return [...word].filter((char, i) => char !== ' ' && !effective.has(i)).length;
}

export function getBenBilirimMaxLettersToReveal(word) {
  if (!word) return 0;
  return Math.max(0, word.length - BEN_BILIRIM_MIN_HIDDEN_LETTERS);
}

/** Baş harf (0. indeks) her zaman açık sayılır */
export const BEN_BILIRIM_STARTER_INDEX = 0;

export function getBenBilirimEffectiveRevealedIndices(revealedIndices = []) {
  const set = new Set(
    Array.isArray(revealedIndices) ? revealedIndices : []
  );
  set.add(BEN_BILIRIM_STARTER_INDEX);
  return [...set];
}

export function formatBenBilirimStarterLetter(letter) {
  if (letter == null || letter === '') return '';
  return String(letter).trim().toLocaleUpperCase('tr-TR');
}

export function countBenBilirimRevealedHints(word, revealedIndices = []) {
  if (!word) return 0;
  const set = new Set(
    Array.isArray(revealedIndices) ? revealedIndices : []
  );
  return [...word].filter(
    (char, i) => char !== ' ' && i > BEN_BILIRIM_STARTER_INDEX && set.has(i)
  ).length;
}

export function getBenBilirimHarfAlEligibleIndices(word, revealedIndices = []) {
  if (!word) return [];
  const effective = new Set(getBenBilirimEffectiveRevealedIndices(revealedIndices));
  return [...word]
    .map((char, i) =>
      char !== ' ' && i > BEN_BILIRIM_STARTER_INDEX && !effective.has(i) ? i : null
    )
    .filter((i) => i != null);
}

export function canTakeBenBilirimLetter(word, revealedIndices = []) {
  if (countBenBilirimHiddenLetters(word, revealedIndices) <= BEN_BILIRIM_MIN_HIDDEN_LETTERS) {
    return false;
  }
  const max = getBenBilirimMaxLettersToReveal(word);
  if (max <= 0) return false;
  return getBenBilirimHarfAlEligibleIndices(word, revealedIndices).length > 0
    && countBenBilirimRevealedHints(word, revealedIndices) < max;
}

export function getBenBilirimWordBlanks(
  word,
  revealedIndices = [],
  fullyRevealed = false,
  starterLetter = null
) {
  if (!word) return [];
  const revealedSet = new Set(getBenBilirimEffectiveRevealedIndices(revealedIndices));
  const starter = formatBenBilirimStarterLetter(starterLetter);

  return [...word].map((char, index) => {
    if (char === ' ') {
      return { char, display: ' ', revealed: true, index };
    }
    const revealed = fullyRevealed || revealedSet.has(index);
    let display = revealed ? char : '—';
    if (index === BEN_BILIRIM_STARTER_INDEX && revealed) {
      display = starter || char;
    }
    return {
      char,
      display,
      revealed,
      index,
    };
  });
}

export function getBenBilirimCurrentQuestionPoint(room, question) {
  if (room?.current_question_point != null) {
    return room.current_question_point;
  }
  return question?.point ?? 100;
}

export function getBenBilirimRemainingMs(room) {
  if (!room?.ben_bilirim_answer_deadline || room.status !== 'playing') {
    return 0;
  }
  const deadline = new Date(room.ben_bilirim_answer_deadline).getTime();
  return Math.max(0, deadline - Date.now());
}

/** Oda soru süresi (sn) — Ben Bilirim varsayılan 60, diğer modlar 15 */
export function getRoomQuestionTimeSeconds(room, { benBilirim = false } = {}) {
  const fallback = benBilirim ? BEN_BILIRIM_DEFAULT_QUESTION_TIME : 15;
  const seconds = room?.question_time_seconds;
  if (seconds != null && Number.isFinite(Number(seconds)) && Number(seconds) > 0) {
    return Number(seconds);
  }
  return fallback;
}

export function getBenBilirimAnswerSeconds(room) {
  return getRoomQuestionTimeSeconds(room, { benBilirim: true });
}

export function getBenBilirimTotalMs(room) {
  const phase = room?.ben_bilirim_phase;
  if (phase === 'buzzer_answering') {
    return BEN_BILIRIM_BUZZER_ANSWER_SECONDS * 1000;
  }
  const seconds = getBenBilirimAnswerSeconds(room);
  return (Number.isFinite(seconds) ? seconds : BEN_BILIRIM_DEFAULT_QUESTION_TIME) * 1000;
}

export function buildLetterPointsMap(questions) {
  const map = {};
  for (const q of questions ?? []) {
    if (q?.letter) {
      map[String(q.letter).toLocaleUpperCase('tr-TR')] = q.point ?? 100;
    }
  }
  return map;
}

export function getQuestionById(questions, id) {
  if (!id || !questions?.length) return null;
  return questions.find((q) => q.id === id) ?? null;
}

export async function benBilirimSelectLetter(roomId, letter) {
  const { data, error } = await supabase.rpc('ben_bilirim_select_letter', {
    p_room_id: roomId,
    p_letter: letter,
  });
  if (error) throw error;
  return data;
}

export async function benBilirimSubmitAnswer(roomId, answer) {
  const normalized = clearTurkishChars(answer);
  const { data, error } = await supabase.rpc('ben_bilirim_submit_answer', {
    p_room_id: roomId,
    p_answer: normalized,
  });
  if (error) throw error;
  return data;
}

export async function benBilirimTakeLetter(roomId, { revealedIndices = [], word = '' } = {}) {
  if (word && revealedIndices.length >= 0) {
    if (!canTakeBenBilirimLetter(word, revealedIndices)) {
      throw new Error(t('Maksimum harf sınırına ulaşıldı', 'You have reached the letter limit.'));
    }
  }
  const { data, error } = await supabase.rpc('ben_bilirim_take_letter', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

export async function benBilirimPressBuzzer(roomId) {
  const { data, error } = await supabase.rpc('ben_bilirim_press_buzzer', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

/**
 * Süre dolumu — buzzer_active ve phase güncellemesi.
 * @param {string} roomId
 * @param {{ force?: boolean }} [options] force=true: istemci timer 0 iken sunucu saatine bakmadan işle
 */
export async function benBilirimHandleTimeout(roomId, { force = false } = {}) {
  const { data, error } = await supabase.rpc('ben_bilirim_handle_timeout', {
    p_room_id: roomId,
    p_force: force,
  });
  if (error) throw error;
  return data;
}

export function shouldTriggerBenBilirimExpire(room) {
  if (!room || room.status !== 'playing') return false;
  if (!room.ben_bilirim_answer_deadline) return false;
  const phase = room.ben_bilirim_phase;
  if (phase !== 'answering' && phase !== 'buzzer_answering') return false;
  if (phase === 'buzzer') return false;
  return getBenBilirimRemainingMs(room) <= 0;
}

export function isBenBilirimBuzzerOpen(room) {
  return Boolean(room?.buzzer_active) && room?.buzzer_winner == null;
}

export { BEN_BILIRIM_LETTERS };
