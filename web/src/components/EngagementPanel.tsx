import { getLocale } from '../lib/i18n';
import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import type { Engagement, GameEvent } from '../types/engagement';
import { createRefreshScheduler } from '../lib/refreshScheduler';
import { chatDayStart } from '../lib/chatDay';
import { useEventClock } from '../hooks/useEventClock';

const NO_EVENTS: GameEvent[] = [];
export default function EngagementPanel({ onEvents }: { onEvents?: (events: GameEvent[]) => void }) {
  useLanguage();
  const [data, setData] = useState<Engagement | null>(null);
  const now = useEventClock(data?.events ?? NO_EVENTS);
  useEffect(() => { onEvents?.(data?.events ?? NO_EVENTS); }, [data, onEvents]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const version = ++generation.current;
    try {
      const result = await supabase.rpc('get_engagement');
      if (result.error) throw result.error;
      if (version === generation.current) { setData(result.data as Engagement | null); setError(''); }
    } catch (err) { if (version === generation.current) setError(errorMessage(err)); }
  }, []);
  useEffect(() => {
    const queue = createRefreshScheduler(async () => { if (!document.hidden) await load(); }, 30000);
    const refresh = () => { if (!document.hidden) queue.request(); };
    refresh();
    const channel = supabase.channel('menu-xp-events:' + crypto.randomUUID()).on('postgres_changes', { event: '*', schema: 'public', table: 'game_events' }, refresh).subscribe();
    const timer = setInterval(refresh, 300000);
    let midnight: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      midnight = setTimeout(() => { refresh(); scheduleMidnight(); }, Math.max(50, chatDayStart() + 86400000 - Date.now() + 20));
    };
    scheduleMidnight();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { generation.current++; queue.stop(); void supabase.removeChannel(channel); clearInterval(timer); clearTimeout(midnight); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);
  async function claim(id?: string) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const result = id ? await supabase.rpc('claim_daily_quest', { p_quest_id: id }) : await supabase.rpc('claim_daily_checkin');
      if (result.error) throw result.error;
      setNotice(t("Ödül cüzdanına eklendi.", "Reward added to your wallet.")); await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { lock.current = false; setBusy(false); }
  }
  useEffect(() => { if (window.location.hash === '#daily-arena') document.getElementById('daily-arena')?.scrollIntoView(); }, []);
  const todayStreak = data?.streak && data.streak.last_day >= new Date(Date.parse(`${data.day}T00:00:00Z`) - 86400000).toISOString().slice(0,10) ? data.streak.current_streak : 0;
  return <section id="daily-arena" aria-label={t("Günlük arena", "Daily arena")} className="bg-cardPop border-4 border-black rounded-3xl p-5 md:p-6 space-y-5 shadow-[6px_6px_0_#000]">
    <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-black tracking-widest text-neonPink">{t("HER GÜN YENİ BİR HEDEF", "A NEW GOAL EVERY DAY")}</p><h2 className="text-2xl font-black mt-2">{t("GÜNLÜK ARENA", "DAILY ARENA")}</h2></div><Link to="/store" className="text-sm text-neonCyan self-center">{t("Ödüllerini harca →", "Spend your rewards →")}</Link></div>
    {error && <p role="alert" className="text-neonPink text-sm">{error} <button onClick={() => void load()}>{t("Tekrar dene", "Try again")}</button></p>}
    {notice && <p role="status" className="text-neonGreen text-sm">{notice}</p>}
    {!data && !error && <p role="status">{t("Günlük hedefler yükleniyor…", "Loading daily goals…")}</p>}
    {data && <>
      {data.events.filter(event => event.is_active !== false && Date.parse(event.ends_at) > now).map(event => <div key={event.id} className="rounded-2xl border-2 border-neonYellow bg-black p-4"><p className="text-neonYellow font-black">{Date.parse(event.starts_at) <= now ? t("● ŞİMDİ AKTİF", "● ACTIVE NOW") : t("YAKINDA", "COMING SOON")} · {localizeCatalogText(event.name)} · {event.xp_multiplier}× XP</p><p className="text-sm mt-1">{localizeCatalogText(event.description)}</p><p className="text-xs text-zinc-400 mt-2">{t("Bitiş:", "Ends:")} {new Date(event.ends_at).toLocaleString(getLocale())}</p></div>)}
      <div className="bg-black rounded-2xl p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-black text-neonYellow">🔥 {todayStreak} {t("günlük seri", "day streak")}</h3><p className="text-xs text-zinc-400">{t("En iyi:", "Best:")} {data.streak?.best_streak ?? 0} {t("gün · Her gün uğra, serini sürdür.", "days · Visit daily to keep your streak.")}</p></div><button disabled={busy || data.checked_in || !data.streak_rewards.length} onClick={() => void claim()} className="rounded-xl bg-neonYellow text-black px-4 py-3 text-xs font-black disabled:opacity-50">{data.checked_in ? t("BUGÜN ALINDI ✓", "CLAIMED TODAY ✓") : t("GÜNLÜK HEDİYENİ AL", "CLAIM DAILY GIFT")}</button></div>
        <div className="flex gap-2 overflow-x-auto pb-2">{data.streak_rewards.map(reward => <div key={reward.day_number} className="shrink-0 border border-white/20 rounded-xl p-3 text-center"><p className="text-xs text-zinc-400">{reward.day_number}{t(". gün", "day")}</p><p className="text-sm font-black text-neonCyan">{reward.reward_amount} {reward.reward_currency}</p></div>)}</div>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">{data.quests.map(quest => <article key={quest.id} className="border-2 border-black rounded-2xl p-4 bg-black/30 space-y-3"><h3 className="font-black">{localizeCatalogText(quest.name)}</h3><p className="text-xs text-zinc-400">{localizeCatalogText(quest.description)}</p><progress className="w-full accent-neonGreen" aria-label={localizeCatalogText(quest.name)} value={Math.min(quest.progress,quest.target)} max={quest.target} /><p className="text-xs">{Math.min(quest.progress,quest.target)} / {quest.target} · <span className="text-neonYellow">{quest.reward_amount} {quest.reward_currency}</span></p><button disabled={busy || quest.claimed || quest.progress < quest.target} onClick={() => void claim(quest.id)} className="w-full rounded-xl bg-neonGreen text-black p-2 text-xs font-black disabled:bg-black disabled:text-zinc-400">{quest.claimed ? t("ALINDI ✓", "CLAIMED ✓") : quest.progress >= quest.target ? t("GÖREV ÖDÜLÜNÜ AL", "CLAIM MISSION REWARD") : t("OYNA VE TAMAMLA", "PLAY TO COMPLETE")}</button></article>)}</div>
      {!data.quests.length && <p className="text-sm text-zinc-400">{t("Bugünün görevleri hazırlanıyor. Arenada yarışmaya devam edebilirsin.", "Today's missions are being prepared. You can keep competing in the arena.")}</p>}
      <p className="text-xs text-zinc-400">{t("Görevler Türkiye saatiyle 00.00’da yenilenir. Maçı tamamlamak görev ilerletir; XP yalnızca galibiyetle kazanılır. Giriş serisi ödül takvimi tekrar eder.", "Missions reset at midnight Türkiye time. Completing matches advances missions; XP is earned only from wins. The login streak reward schedule repeats.")}</p>
    </>}
  </section>;
}
