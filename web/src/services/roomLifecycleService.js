import {
  GAME_RESULTS_DISPLAY_MS,
  ROOM_CLOSED_BROADCAST_EVENT,
} from '../constants/gameResults';
import { supabase } from '../lib/supabaseClient';

/**
 * Sıralama ekranında kalan süre (finished_at sunucu saatine göre).
 * @param {string | null | undefined} finishedAt
 */
export function getResultsRemainingMs(finishedAt) {
  if (!finishedAt) {
    return GAME_RESULTS_DISPLAY_MS;
  }
  const endedAt = new Date(finishedAt).getTime();
  if (Number.isNaN(endedAt)) {
    return GAME_RESULTS_DISPLAY_MS;
  }
  return Math.max(0, GAME_RESULTS_DISPLAY_MS - (Date.now() - endedAt));
}

/**
 * Bitmiş odayı veritabanından siler (yalnızca status = finished).
 * @param {string} roomId
 */
export async function purgeFinishedRoom(roomId) {
  if (!roomId) return false;

  const { data, error } = await supabase.rpc('purge_finished_room', {
    p_room_id: roomId,
  });

  if (error) {
    console.warn('[roomLifecycle] purge_finished_room:', error.message);
    return false;
  }

  return Boolean(data);
}

export { ROOM_CLOSED_BROADCAST_EVENT };
