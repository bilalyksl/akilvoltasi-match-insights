export interface Level { level_number: number; xp_required: number; level_name: string }
export interface ProfileRecord {
  id: string; username: string; avatar_url: string | null; coins: number; gems: number;
  level: number; xp: number; total_games: number; total_wins: number;
  equipped_title: string | null; equipped_frame: string | null; premium_until: string | null;
}
export type RewardType = 'coin' | 'gem' | 'badge' | 'title' | 'premium';
export interface RewardValue { amount?: number; days?: number; name?: string }
export interface RewardReceipt { type: RewardType; value: RewardValue; description: string }
export interface EarnedReward {
  reward_id: string; claimed: boolean; claimed_at: string | null; receipt: RewardReceipt | null;
  reward: { id: string; level_number: number; reward_type: RewardType; reward_value: RewardValue; description: string; is_active: boolean };
}
export interface Achievement { id: string; name: string; description: string; icon: string; threshold: number; criteria_type?: 'games' | 'wins' | 'level'; unlocked_at: string | null }
export interface InventoryItem { item_id: string; is_equipped: boolean; store_items: { id: string; name: string; type: 'title' | 'frame'; asset_value: string } }
export interface ProfileSummary { tournament_awards?: {tournament_id:string;rank:number;title:string}[]; profile: ProfileRecord; level_info: Level; next_level: Level | null; rewards: EarnedReward[]; achievements: Achievement[]; inventory: InventoryItem[]; history?: import('./engagement').MatchRecord[] }
export interface RankingBase { equipped_title?: string | null; badges?: { name: string }[]; rank: number; user_id: string; username: string; avatar_url: string | null; equipped_frame: string | null; level: number }
export interface LevelRanking extends RankingBase { xp: number; level_name: string; level_xp: number; next_level_xp: number | null }
export interface WinsRanking extends RankingBase { total_wins: number; total_games: number; win_rate: number }
export interface LeaderboardVisibility { levels_enabled: boolean; wins_enabled: boolean; mini_enabled: boolean }
export interface Leaderboards { levels: LevelRanking[]; wins: WinsRanking[]; my_level: LevelRanking | null; my_wins: WinsRanking | null; visibility?: LeaderboardVisibility }
export interface ChatMessage { id: string; user_id: string; username: string; level: number; message: string; created_at: string }
