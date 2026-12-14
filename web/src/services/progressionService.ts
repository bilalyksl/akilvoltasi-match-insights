import { t } from '../lib/i18n.js';
import { localizeSystemMessage } from '../lib/systemMessage.js';
import { localizeCatalogText } from '../lib/catalogLocale.js';
import { supabase } from '../lib/supabaseClient';
import type { Leaderboards, ProfileSummary, RewardValue, RewardType } from '../types/progression';

export async function getMyProfile(): Promise<ProfileSummary> {
  const { data, error } = await supabase.rpc('get_my_profile');
  if (error) throw error;
  if (!data) throw new Error(t("Üye profili bulunamadı.","Member profile not found."));
  return data as ProfileSummary;
}
export async function getLeaderboards(): Promise<Leaderboards> {
  const { data, error } = await supabase.rpc('get_leaderboards');
  if (error) throw error;
  return data as Leaderboards;
}
export async function claimReward(id: string): Promise<void> {
  const { error } = await supabase.rpc('claim_level_reward', { p_reward_id: id });
  if (error) throw error;
}
export function errorMessage(error: unknown): string {
  return localizeSystemMessage(error instanceof Error ? error.message : typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : t("İşlem tamamlanamadı.","The action could not be completed."));
}
export function levelProgress(xp: number, floor: number, next: number | null): number {
  return next === null ? 100 : Math.min(100, Math.max(0, ((xp - floor) / Math.max(1, next - floor)) * 100));
}
export function rewardLabel(type: RewardType, value: RewardValue): string {
  if (type === 'coin' || type === 'gem') return `${value.amount ?? 0} ${type === 'coin' ? t('altın', 'gold') : t('elmas', 'gems')}`;
  if (type === 'premium') return t('{days} gün premium', '{days} days of premium', {days:value.days ?? 0});
  return localizeCatalogText(value.name ?? type);
}
