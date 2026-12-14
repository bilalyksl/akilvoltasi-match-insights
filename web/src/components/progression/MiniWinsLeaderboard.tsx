import { t, useLanguage } from '../../lib/i18n';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import { errorMessage } from '../../services/progressionService';
import { subscribeLeaderboardRefresh } from '../../hooks/useLeaderboardRefresh';
interface Winner { user_id: string; username: string; total_wins: number }
export default function MiniWinsLeaderboard() {
  useLanguage();
  const [rows, setRows] = useState<Winner[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(false);
  const [winsEnabled, setWinsEnabled] = useState(false);
  useEffect(() => {
    let active = true; let version = 0;
    const load = async () => {
      const request = ++version;
      try {
        const settings = await supabase.rpc('get_leaderboard_settings');
        if (!active || request !== version) return;
        if (settings.error) throw settings.error;
        if (!settings.data || typeof settings.data.mini_enabled !== 'boolean') throw new Error(t("Liderlik ayarları yüklenemedi.", "Could not load leaderboard settings."));
        setVisible(settings.data.mini_enabled); setWinsEnabled(settings.data.wins_enabled);
        if (!settings.data.mini_enabled) { setRows([]); setError(''); return; }
        const { data, error: err } = await supabase.rpc('get_top_10_leaderboard');
        if (!active || request !== version) return;
        if (err) setError(errorMessage(err)); else { setRows((data ?? []) as Winner[]); setError(''); }
      } catch (err) { if (active && request === version) setError(errorMessage(err)); }
      finally { if (active && request === version) setLoading(false); }
    };
    const stop = subscribeLeaderboardRefresh(load);
    return () => { active = false; stop(); };
  }, []);
  if (!visible) return null;
  return <section className="bg-cardPop border-4 border-black rounded-3xl p-5 space-y-4 shadow-[6px_6px_0_#000]" aria-label={t("En Çok Kazananlar", "Most Wins")}>
    <h2 className="text-sm font-black text-neonYellow">{t("En Çok Kazananlar", "Most Wins")}</h2>
    {error && <p role="alert" className="text-neonPink text-xs">{error}</p>}
    <table className="w-full text-xs text-left"><thead className="text-zinc-400"><tr><th className="py-2">{t("Sıra", "Rank")}</th><th>{t("Kullanıcı", "User")}</th><th className="text-right">{t("Kazanma", "Wins")}</th></tr></thead><tbody>{rows.map((row, i) => <tr key={row.user_id} className="border-t border-white/10"><td className="py-3 text-neonYellow">{i + 1}</td><td className="max-w-28 truncate font-bold">{row.username}</td><td className="text-right text-neonGreen font-black">{row.total_wins}</td></tr>)}</tbody></table>
    {loading && <p role="status" className="text-xs text-zinc-400">{t("Sıralama yükleniyor…", "Loading leaderboard…")}</p>}
    {!loading && !rows.length && !error && <p className="text-xs text-zinc-400">{t("İlk galibiyeti sen al, listede yerini kap!", "Get the first win and claim your place!")}</p>}
    {winsEnabled && <Link to="/leaderboard?tab=wins" className="block text-center text-neonCyan font-black text-xs">{t("Tümünü Gör →", "View All →")}</Link>}
  </section>;
}
