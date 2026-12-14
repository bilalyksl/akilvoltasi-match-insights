import { supabase } from '../lib/supabaseClient';
import {
  BEN_BILIRIM_DEFAULT_DIFFICULTY,
  BEN_BILIRIM_DEFAULT_QUESTION_TIME,
  BEN_BILIRIM_LETTERS,
} from '../constants/benBilirim';
import { GAME_MODE, normalizeCategory } from '../constants/gameOptions';
import { getBenBilirimRemainingMs } from './benBilirimService';

export { GAME_MODE };

export async function startGame(roomId) {
  const { data, error } = await supabase.rpc('start_game', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

export async function submitAnswer({
  roomId,
  questionId,
  selectedIndex,
  timeTakenMs,
}) {
  const { data, error } = await supabase.rpc('submit_player_answer', {
    p_question_id: questionId,
    p_room_id: roomId,
    p_selected_index: selectedIndex,
    p_time_taken_ms: Math.round(timeTakenMs),
  });
  if (error) throw error;
  return data;
}

/**
 * Batch persist player answers at game end
 * @param {string} roomId
 * @param {Array<{room_player_id: string, question_id: string, question_index: number, selected_index: number, is_correct: boolean, time_taken_ms: number, user_id: string}>} answers
 */
export async function persistPlayerAnswersBatch(roomId, answers) {
  if (!answers || answers.length === 0) return;

  const { error } = await supabase.rpc('persist_player_answers_batch', {
    p_room_id: roomId,
    p_answers: answers,
  });

  if (error) throw error;
}

/**
 * Unified batch persistence for all player results at game end
 * @param {string} roomId
 * @param {string} gameMode
 * @param {string} category
 * @param {Array<{
 *   player_id: string;
 *   room_player_id: string;
 *   user_id: string;
 *   final_score: number;
 *   avg_response_time_ms: number;
 *   correct_count: number;
 *   wrong_count: number;
 *   is_winner: boolean;
 *   answers: Array<{
 *     question_id: string;
 *     selected_index: number;
 *     is_correct: boolean;
 *     time_taken_ms: number;
 *   }>;
 * }>} gameResults
 */
export async function persistFullGameResultsBatch(roomId, gameMode, category, gameResults) {
  if (!gameResults || gameResults.length === 0) return;

  // Ensure gameResults is always an array
  const formattedResults = Array.isArray(gameResults) ? gameResults : [gameResults];

  const { data, error } = await supabase.rpc('persist_full_game_results_batch', {
    p_room_id: roomId,
    p_game_mode: gameMode,
    p_category: category,
    p_game_results: formattedResults, // Direct JS array, no JSON.stringify
  });

  if (error) {
    console.error('[DB Persist Error] Supabase RPC Hatası:', error);
    throw error;
  }

  if (data && !data.success) {
    console.error('[DB Persist Error] SQL Mantık Hatası:', data.error);
    throw new Error(`SQL Error: ${data.error}`);
  }


  return data;
}

export async function advanceQuestion(roomId) {
  const { data, error } = await supabase.rpc('advance_question', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

/** @deprecated finishSpeedrunGame kullanın */
export async function finishSpeedrunIfExpired(roomId) {
  return finishSpeedrunGame(roomId);
}

/**
 * Speedrun: süre doldu veya tüm yarışmacılar bitti → status = finished
 * @param {string} roomId
 */
export async function finishSpeedrunGame(roomId) {
  const { data, error } = await supabase.rpc('finish_speedrun_game', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data;
}

/**
 * @param {object[]} players
 * @param {object} room
 */
export function areAllCompetitorsDone(players, room) {
  const seated = getSeatedPlayers(players);
  if (seated.length === 0) return false;
  return seated.every((p) => hasPlayerFinishedAll(p, room));
}

/**
 * @param {string} category
 * @param {number} [limit]
 * @param {number | null} [difficulty]
 * @param {{ benBilirim?: boolean; logLabel?: string; playerIds?: string[] }} [options]
 */
export async function fetchQuestionsByCategory(
  category,
  limit = 50,
  difficulty = null,
  options = {}
) {
  const normalizedCategory = normalizeCategory(category);
  const {
    benBilirim = false,
    logLabel = 'fetchQuestionsByCategory',
    playerIds = [],
  } = options;

  try {
    const { fetchUnsolvedQuestionsDynamic } = await import('./userSolvedQuestionsService');
    const filtered = await fetchUnsolvedQuestionsDynamic({
      category: normalizedCategory,
      limit,
      playerIds,
      difficulty,
      benBilirim,
    });

    if (filtered.length > 0) {
      const rows = benBilirim
        ? filtered.filter((q) => isBenBilirimPlayableLetter(q?.letter))
        : filtered;
      console.info(`[${logLabel}]`, {
        category: normalizedCategory,
        benBilirim,
        filtered: true,
        playerIds: playerIds.length,
        count: rows.length,
      });
      return rows;
    }
  } catch (err) {
    console.warn(`[${logLabel}] Filtreli RPC başarısız, düz liste deneniyor:`, err);
  }

  let query = supabase
    .from('questions_public')
    .select('id, category, question_text, options, difficulty, letter, point')
    .eq('category', normalizedCategory);

  if (benBilirim) {
    query = query.not('letter', 'is', null);
  } else if (difficulty != null) {
    query = query.eq('difficulty', difficulty);
  }

  const { data, error } = await query
    .order('id', { ascending: true })
    .limit(limit);

  console.info(`[${logLabel}]`, {
    category: normalizedCategory,
    benBilirim,
    filtered: false,
    difficulty: benBilirim ? 'any (letter required)' : difficulty,
    count: data?.length ?? 0,
    error: error?.message ?? null,
  });

  if (error) throw error;
  return data ?? [];
}

const BEN_BILIRIM_PLAYABLE_LETTERS = new Set(BEN_BILIRIM_LETTERS);

export function isBenBilirimPlayableLetter(letter) {
  if (letter == null || letter === '') return false;
  return /^\p{L}$/u.test(String(letter).trim());
}

export async function fetchBenBilirimQuestions(category, limit = 50, playerIds = []) {
  const rows = await fetchQuestionsByCategory(category, limit, null, {
    benBilirim: true,
    logLabel: 'fetchBenBilirimQuestions',
    playerIds,
  });
  return rows.filter((q) => isBenBilirimPlayableLetter(q?.letter));
}

export function getBenBilirimRoomDifficulty(room) {
  if (isBenBilirimMode(room)) {
    return room?.difficulty ?? BEN_BILIRIM_DEFAULT_DIFFICULTY;
  }
  return room?.difficulty ?? 1;
}

export function getQuestionAtIndex(questions, index) {
  if (!questions?.length || index < 0 || index >= questions.length) {
    return null;
  }
  return questions[index];
}

export function isSpeedrunMode(room) {
  return room?.game_mode === GAME_MODE.SPEEDRUN;
}

export function isClassicMode(room) {
  return !room?.game_mode || room.game_mode === GAME_MODE.CLASSIC;
}

export function isBenBilirimMode(room) {
  return room?.game_mode === GAME_MODE.BEN_BILIRIM;
}

/** Klasik mod: soru başına kalan süre */
export function getClassicRemainingMs(room) {
  if (!room?.question_started_at || room.status !== 'playing') return 0;
  const totalMs = getRoomQuestionTimeSeconds(room) * 1000;
  const startedAt = new Date(room.question_started_at).getTime();
  return Math.max(0, totalMs - (Date.now() - startedAt));
}

/** Speedrun: toplam oyun süresi kalan */
export function getSpeedrunRemainingMs(room) {
  if (!room?.question_started_at || room.status !== 'playing') return 0;
  const totalMs = (room.total_game_seconds ?? 120) * 1000;
  const startedAt = new Date(room.question_started_at).getTime();
  return Math.max(0, totalMs - (Date.now() - startedAt));
}

export function getRoomQuestionTimeSeconds(room, { benBilirim = false } = {}) {
  const fallback = benBilirim ? BEN_BILIRIM_DEFAULT_QUESTION_TIME : 15;
  const seconds = room?.question_time_seconds;
  if (seconds != null && Number.isFinite(Number(seconds)) && Number(seconds) > 0) {
    return Number(seconds);
  }
  return fallback;
}

export function getRemainingMs(room) {
  if (!room) return 0;
  if (isBenBilirimMode(room)) return getBenBilirimRemainingMs(room);
  if (isSpeedrunMode(room)) return getSpeedrunRemainingMs(room);
  return getClassicRemainingMs(room);
}

export function getTotalTimerMs(room) {
  if (!room) return 15000;
  if (isSpeedrunMode(room)) {
    return (room.total_game_seconds ?? 120) * 1000;
  }
  if (isBenBilirimMode(room)) {
    return getRoomQuestionTimeSeconds(room, { benBilirim: true }) * 1000;
  }
  return getRoomQuestionTimeSeconds(room) * 1000;
}

export function isTimeExpired(room) {
  return getRemainingMs(room) <= 0;
}

export function getSeatedPlayers(players) {
  return players
    .filter((p) => p.seat_number != null && ['host', 'player'].includes(p.role))
    .sort((a, b) => (a.seat_number ?? 99) - (b.seat_number ?? 99));
}

export function getGridCompetitors(players, max = 4) {
  return getSeatedPlayers(players).slice(0, max);
}

export function canAdvanceQuestion(room, players) {
  if (!room || room.status !== 'playing' || isSpeedrunMode(room)) return false;

  const seated = getSeatedPlayers(players);
  if (seated.length === 0) return false;

  const allAnswered = seated.every((p) => p.state === 'answered');
  return allAnswered || isTimeExpired(room);
}

export function hasPlayerFinishedAll(player, room) {
  return (player?.current_question_index ?? 0) >= (room?.total_questions ?? 0);
}

export function getCompetitorQuestionIndex(player, room) {
  if (isSpeedrunMode(room)) {
    return Math.min(player?.current_question_index ?? 0, room.total_questions - 1);
  }
  return room?.current_question_index ?? 0;
}

export function parseQuestionOptions(options) {
  if (Array.isArray(options)) return options;
  if (typeof options === 'string') {
    try {
      const parsed = JSON.parse(options);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function getGameModeLabel(mode) {
  if (mode === GAME_MODE.RISK) return 'Risk Zinciri';
  if (mode === GAME_MODE.SPEEDRUN) return 'Zamana Karşı';
  if (mode === GAME_MODE.BEN_BILIRIM) return 'Ben Bilirim';
  return 'Klasik Mod';
}

/**
 * Quick Play Matchmaking - Find a random public waiting room
 * @returns {Promise<{roomId: string; lobbyCode: string} | null>}
 */
export async function findPublicRoom() {
  const { data, error } = await supabase
    .from('rooms')
    .select('id, lobby_code, room_players(role)')
    .eq('entry_fee', 0)
    .eq('is_public', true)
    .eq('status', 'waiting')
    .order('created_at', { ascending: true })
    .limit(30);

  if (error) throw error;

  const candidate = data?.find(room => room.room_players.filter(p => p.role !== 'spectator').length < 6);
  if (candidate) {
    return { roomId: candidate.id, lobbyCode: candidate.lobby_code };
  }

  return null;
}
