import { supabase } from '../lib/supabaseClient';

/**
 * Get top 10 leaderboard
 * @returns {Promise<Array<{user_id: string, username: string, avatar_url: string, title: string, total_wins: number, total_games: number}>>}
 */
export async function getTop10Leaderboard() {
  const { data, error } = await supabase.rpc('get_top_10_leaderboard');
  if (error) throw error;
  return data ?? [];
}
