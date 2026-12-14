import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import AdminLayout, { AdminFeedback } from '../components/admin/AdminLayout';
import { useArenaRpc } from '../hooks/useArenaRpc';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import type { LeaderboardVisibility } from '../types/progression';

export default function AdminLeaderboards() {
  useLanguage();
  const switches = [
    ['levels_enabled', t('Seviye / XP liderliği','Level / XP leaderboard')],
    ['wins_enabled', t('Kazanma liderliği','Wins leaderboard')],
    ['mini_enabled', t('Ana menüdeki mini liderlik','Main menu mini leaderboard')],
  ] as const;
  const { data, error, ready, load } = useArenaRpc<LeaderboardVisibility & {is_admin: boolean}>('get_leaderboard_settings', {}, ['leaderboard_settings']);
  const [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [saveError, setSaveError] = useState('');
  const lock = useRef(false);
  async function toggle(key: keyof LeaderboardVisibility, value: boolean) {
    if (lock.current) return;
    lock.current = true; setSaving(true); setMessage(''); setSaveError('');
    try {
      const result = await supabase.from('leaderboard_settings').update({[key]: value}).eq('id', 1).select(key).single();
      if (result.error) throw result.error;
      await load(); setMessage(t("Ayar kaydedildi. Açık ekranlar kısa süre içinde güncellenecek.", "Setting saved. Open screens will update shortly."));
    } catch (err) { setSaveError(errorMessage(err)); }
    finally { lock.current = false; setSaving(false); }
  }
  return <AdminLayout title={t("LİDERLİK AYARLARI", "LEADERBOARD SETTINGS")}>
    <p className="text-zinc-300">{t("Her alanı tüm oyuncular için ayrı ayrı aç veya kapat. XP, seviye ve galibiyet kayıtları korunur.", "Enable or disable each section for all players separately. XP, level and win records are preserved.")}</p>
    <AdminFeedback ready={ready} error={error} loading={t("Ayarlar yükleniyor…", "Loading settings…")} retry={load}/>{saveError&&<p role="alert">{saveError}</p>}
    {message && <p role="status" className="text-neonGreen">{message}</p>}

    {ready && !error && !data?.is_admin && <p role="alert">{t("Yönetici yetkisi gerekli.", "Administrator access required.")}</p>}
    {data?.is_admin && switches.map(([key, label]) => <section key={key} className="flex items-center justify-between gap-4 bg-cardPop border-2 border-black rounded-2xl p-5">
      <h2 className="font-black">{label}</h2>
      <button type="button" role="switch" aria-label={label} aria-checked={data[key]} disabled={saving} onClick={() => void toggle(key, !data[key])} className={`shrink-0 rounded-xl px-5 py-3 font-black disabled:opacity-50 ${data[key] ? 'bg-neonGreen text-black' : 'bg-black text-zinc-300 border border-zinc-500'}`}>{data[key] ? t("Açık", "Enabled") : t("Kapalı", "Disabled")}</button>
    </section>)}
  </AdminLayout>;
}
