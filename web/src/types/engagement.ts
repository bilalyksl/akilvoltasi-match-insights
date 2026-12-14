export type Currency = 'coin' | 'gem';
export interface DailyQuest { id: string; name: string; description: string; target: number; progress: number; reward_currency: Currency; reward_amount: number; claimed: boolean }
export interface StreakReward { day_number: number; reward_currency: Currency; reward_amount: number }
export interface GameEvent { is_active?: boolean; id: string; name: string; description: string; xp_multiplier: number; starts_at: string; ends_at: string }
export interface Engagement { day: string; quests: DailyQuest[]; streak: { last_day: string; current_streak: number; best_streak: number } | null; checked_in: boolean; streak_rewards: StreakReward[]; events: GameEvent[] }
export interface StoreItem { id: string; name: string; type: 'title' | 'frame'; asset_value: string; price: number; currency: Currency; min_level: number }
export interface StoreSummary { user_id: string; coins: number; gems: number; level: number; items: StoreItem[]; owned: string[] }
export interface MatchRecord { room_id: string; game_mode: string; category: string; score: number; correct_count: number; wrong_count: number; won: boolean; xp_earned: number; finished_at: string }
