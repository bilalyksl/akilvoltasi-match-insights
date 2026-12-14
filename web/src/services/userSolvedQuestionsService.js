import { t } from '../lib/i18n.js';
import { supabase } from '../lib/supabaseClient';
import { GAME_MODE, normalizeCategory } from '../constants/gameOptions';
import {
  getSeatedPlayers,
  isBenBilirimPlayableLetter,
} from './gameService';

/**
 * Soru havuzu filtresi: odadaki kayıtlı üyeler + (varsa) aktif kullanıcı.
 * @param {object[]} players
 * @param {string | null | undefined} currentUserId
 * @returns {Promise<string[]>}
 */
export async function resolveQuestionFilterPlayerIds(players, currentUserId = null) {
  const seatedIds = getSeatedPlayers(players ?? [])
    .map((p) => p.user_id)
    .filter(Boolean);

  const candidateIds = [...new Set([...seatedIds, currentUserId].filter(Boolean))];

  if (candidateIds.length === 0) {
    return [];
  }

  try {
    const { data, error } = await supabase.rpc('filter_registered_user_ids', {
      p_user_ids: candidateIds,
    });

    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn('[userSolvedQuestions] Üye filtresi alınamadı:', err);
    return [];
  }
}

/** @deprecated resolveQuestionFilterPlayerIds kullanın */
export async function getRegisteredPlayerIdsFromSeatedPlayers(players) {
  return resolveQuestionFilterPlayerIds(players);
}

/**
 * @param {object} room
 * @returns {number}
 */
export function getLobbyQuestionLimit(room) {
  if (!room) return 10;
  if (room.game_mode === GAME_MODE.BEN_BILIRIM) {
    return room.total_letters ?? room.total_questions ?? 10;
  }
  return room.total_questions ?? 10;
}

/**
 * Global soru havuzu: üyelerin çözdüğü soruları RPC ile hariç tutar.
 * @param {{
 *   category: string;
 *   limit: number;
 *   playerIds?: string[];
 *   difficulty?: number | null;
 *   benBilirim?: boolean;
 * }} params
 */
export async function fetchUnsolvedQuestionsDynamic({
  category,
  limit,
  playerIds = [],
  difficulty = null,
  benBilirim = false,
}) {
  const normalizedCategory = normalizeCategory(category);
  const pLimit = Math.min(100, Math.max(1, Math.trunc(Number(limit)) || 10));

  const { data, error } = await supabase.rpc('get_unsolved_questions_dynamic', {
    p_category: normalizedCategory,
    p_player_ids: playerIds,
    p_limit: pLimit,
    p_difficulty: benBilirim ? null : difficulty,
    p_ben_bilirim: benBilirim,
  });

  if (error) throw error;
  return data ?? [];
}

async function fetchQuestionsPublicUnfiltered(
  category,
  limit,
  difficulty,
  benBilirim
) {
  const normalizedCategory = normalizeCategory(category);

  let query = supabase
    .from('questions_public')
    .select('id, category, question_text, options, difficulty, letter, point')
    .eq('category', normalizedCategory);

  if (benBilirim) {
    query = query.not('letter', 'is', null);
  } else if (difficulty != null) {
    query = query.eq('difficulty', difficulty);
  }

  const { data, error } = await query.order('id', { ascending: true }).limit(limit);

  if (error) throw error;

  let rows = data ?? [];
  if (benBilirim) {
    rows = rows.filter((q) => isBenBilirimPlayableLetter(q?.letter));
  }
  return rows;
}

/**
 * Tüm modlar için standart soru çekme (önce filtreli RPC, sonra misafir/fallback).
 * @param {object} room
 * @param {object[]} players
 * @param {{ userId?: string | null; limit?: number }} [options]
 */
export async function fetchQuestionsForRoom(room, players, options = {}) {
  if (room?.id && ['playing', 'finished'].includes(room.status)) {
    const { data, error } = await supabase.rpc('get_shared_room_questions', { p_room_id: room.id });
    if (error) throw error;
    return data ?? [];
  }
  if (room?.ai_enabled) {
    const { data, error } = await supabase.rpc('get_room_ai_questions', { p_room_id: room.id });
    if (error) throw error;
    return data ?? [];
  }
  console.info('[fetchQuestionsForRoom] Starting question fetch', {
    roomId: room?.id,
    category: room?.category,
    gameMode: room?.game_mode,
    sessionIds: room?.session_question_ids,
  });

  const sessionIds = room?.session_question_ids;
  if (Array.isArray(sessionIds) && sessionIds.length > 0) {
    console.info('[fetchQuestionsForRoom] Using session_question_ids:', sessionIds.length);
    try {
      const questions = await fetchQuestionsByIds(sessionIds);
      console.info('[fetchQuestionsForRoom] Fetched questions from session IDs:', questions.length);
      return questions;
    } catch (err) {
      console.error('[fetchQuestionsForRoom] Failed to fetch session questions:', err);
      throw new Error(t('Soru havuzundan sorular çekilemedi', 'Could not load questions from the question bank.'));
    }
  }

  const playerIds = await resolveQuestionFilterPlayerIds(players, options.userId);
  const limit = options.limit ?? getLobbyQuestionLimit(room);
  const benBilirim = room?.game_mode === GAME_MODE.BEN_BILIRIM;
  const difficulty = room?.difficulty ?? null;

  console.info('[fetchQuestionsForRoom] Using dynamic filter', {
    playerIds: playerIds.length,
    limit,
    benBilirim,
    difficulty,
  });

  try {
    const dynamicRows = await fetchUnsolvedQuestionsDynamic({
      category: room.category,
      limit,
      playerIds,
      difficulty,
      benBilirim,
    });

    if (dynamicRows.length > 0) {
      const filtered = benBilirim
        ? dynamicRows.filter((q) => isBenBilirimPlayableLetter(q?.letter))
        : dynamicRows;
      console.info('[fetchQuestionsForRoom] Dynamic questions fetched:', filtered.length);
      return filtered;
    }
  } catch (err) {
    console.warn('[fetchQuestionsForRoom] Dinamik soru RPC hatası, fallback:', err);
  }

  console.info('[fetchQuestionsForRoom] Using fallback to public questions');
  try {
    const fallbackQuestions = await fetchQuestionsPublicUnfiltered(
      room.category,
      Math.max(limit, benBilirim ? 27 : 50),
      difficulty,
      benBilirim
    );
    console.info('[fetchQuestionsForRoom] Fallback questions fetched:', fallbackQuestions.length);
    return fallbackQuestions;
  } catch (err) {
    console.error('[fetchQuestionsForRoom] Fallback also failed:', err);
    throw new Error(t('Soru havuzundan sorular çekilemedi', 'Could not load questions from the question bank.'));
  }
}

/** @alias fetchQuestionsForRoom */
export const loadSessionQuestionsForRoom = fetchQuestionsForRoom;

/**
 * Oturum soru ID sırasını koruyarak questions_public satırlarını getirir.
 * @param {string[]} ids
 */
export async function fetchQuestionsByIds(ids) {
  const uniqueIds = [...new Set((ids ?? []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const { data, error } = await supabase
    .from('questions_public')
    .select('id, category, question_text, options, difficulty, letter, point')
    .in('id', uniqueIds);

  if (error) throw error;

  const byId = new Map((data ?? []).map((row) => [row.id, row]));
  return uniqueIds.map((id) => byId.get(id)).filter(Boolean);
}

/**
 * Tek üye için çözülmüş soru kaydı.
 * @param {string} userId
 * @param {string} questionId
 */
export async function markQuestionSolvedForUser(userId, questionId) {
  if (!userId || !questionId) return;
  await bulkUpsertUserSolvedQuestions([userId], [questionId]);
}

/**
 * Üye × soru kartezyen upsert (RPC — çoklu kullanıcı için RLS güvenli).
 * @param {string[]} userIds
 * @param {string[]} questionIds
 */
export async function bulkUpsertUserSolvedQuestions(userIds, questionIds) {
  const members = [...new Set((userIds ?? []).filter(Boolean))];
  const questions = [...new Set((questionIds ?? []).filter(Boolean))];

  if (members.length === 0 || questions.length === 0) {
    return;
  }

  const rows = members.flatMap((userId) =>
    questions.map((questionId) => ({ user_id: userId, question_id: questionId }))
  );

  try {
    const { error: rpcError } = await supabase.rpc('upsert_user_solved_questions', {
      p_user_ids: members,
      p_question_ids: questions,
    });

    if (!rpcError) {
      console.info('[userSolvedQuestions] Oturum soruları işaretlendi:', {
        members: members.length,
        questions: questions.length,
        rows: rows.length,
      });
      return;
    }

    console.warn('[userSolvedQuestions] RPC upsert başarısız, doğrudan upsert deneniyor:', rpcError);

    const { error: directError } = await supabase
      .from('user_solved_questions')
      .upsert(rows, { onConflict: 'user_id,question_id' });

    if (directError) throw directError;

    console.info('[userSolvedQuestions] Doğrudan upsert tamamlandı:', {
      members: members.length,
      questions: questions.length,
    });
  } catch (err) {
    console.warn('[userSolvedQuestions] Çözülmüş soru kaydı yazılamadı:', err);
  }
}

/**
 * Oyun sonu: oturumdaki soruları odadaki üyelere toplu işaretle.
 * @param {object} room
 * @param {object[]} players
 * @param {string[]} [questionIds]
 */
export async function persistSessionSolvedQuestionsForMembers(room, players, questionIds) {
  const ids =
    questionIds ??
    (Array.isArray(room?.session_question_ids) ? room.session_question_ids : []);

  if (!ids.length) return;

  const memberIds = await resolveQuestionFilterPlayerIds(players);
  if (!memberIds.length) return;

  await bulkUpsertUserSolvedQuestions(memberIds, ids);
}
