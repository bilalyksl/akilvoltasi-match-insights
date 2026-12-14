import { getLocale } from '../lib/i18n';
import { t, useLanguage } from '../lib/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { MatchRecord } from '../types/engagement';
import { GAME_MODE_OPTIONS, getCategoryLabel } from '../constants/gameOptions';
import { matchInsights } from '../lib/matchInsights';
export default function MatchHistory({ matches }: { matches: MatchRecord[] }) {
  useLanguage();
  const [mode, setMode] = useState('all');
  const [onlyWins, setOnlyWins] = useState(false);
  const summary = matchInsights(matches);
  const visible = summary.ordered.filter(match => (mode === 'all' || match.game_mode === mode) && (!onlyWins || match.won));
  return <section className="bg-cardPop border-4 border-black rounded-3xl p-5 space-y-5" aria-label={t("Maç geçmişi", "Match history")}>
    <div><p className="text-neonPink text-xs font-black tracking-widest">{t("KENDİ REKABETİNİ TAKİP ET", "TRACK YOUR COMPETITION")}</p><h2 className="text-xl font-black mt-2">{t("SON 10 MAÇIN", "YOUR LAST 10 MATCHES")}</h2></div>
    {!matches.length ? <p className="text-sm text-zinc-400">{t("Henüz kaydedilmiş maçın yok.", "No recorded matches yet.")} <Link className="text-neonCyan" to="/menu">{t("İlk maçına katıl →", "Join your first match →")}</Link></p> : <>
      <div className="grid grid-cols-3 gap-2" aria-label={t("Son maçlarının özeti", "Recent match summary")}>{[
        [t("Galibiyet", "Wins"), summary.wins + ' / ' + matches.length],
        [t("İsabet", "Accuracy"), summary.accuracy === null ? '—' : '%' + summary.accuracy],
        [t("Kazanılan XP", "XP earned"), summary.xp.toLocaleString(getLocale())],
      ].map(([label, value]) => <div key={label} className="rounded-2xl bg-black p-3 sm:p-4"><p className="text-[11px] text-zinc-400">{label}</p><p className="text-lg sm:text-2xl font-black text-neonCyan mt-1">{value}</p></div>)}</div>
      <p className="text-xs text-zinc-400">{t("Özet yalnızca bu son", "This summary covers only the last")} {matches.length} {t("maçı kapsar. İsabet, doğru ve yanlış cevaplardan hesaplanır; paslar dahil değildir.", "matches. Accuracy is based on correct and incorrect answers; passes are excluded.")}</p>
      {summary.strongest && <p className="border-l-2 border-neonGreen bg-neonGreen/5 p-3 text-sm"><strong className="text-neonGreen">{t("Güçlü alanın:", "Your strongest area:")} {getCategoryLabel(summary.strongest.category)}</strong><br />{summary.strongest.answered} {t("cevapta %", "answers, %")}{summary.strongest.accuracy} {t("isabet. En az 5 cevap verdiğin kategoriler karşılaştırılır.", "accuracy. Categories with at least 5 answers are compared.")}</p>}
      <div className="flex flex-wrap items-center gap-4"><label className="text-xs text-zinc-300">{t("Oyun modu", "Game mode")}<select value={mode} onChange={event => setMode(event.target.value)} className="block mt-2 bg-black border border-white/20 rounded-xl p-3 text-white"><option value="all">{t("Tüm modlar", "All modes")}</option>{GAME_MODE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={onlyWins} onChange={event => setOnlyWins(event.target.checked)} className="accent-neonGreen" />{t("Sadece galibiyetler", "Wins only")}</label><p role="status" className="text-xs text-zinc-400">{visible.length} {t("maç gösteriliyor", "matches shown")}</p></div>
      {!visible.length && <div className="bg-black rounded-2xl p-5 text-sm"><p>{t("Bu filtreye uygun maçın yok.", "No matches for this filter.")}</p><button className="text-neonCyan font-black mt-3" onClick={() => { setMode('all'); setOnlyWins(false); }}>{t("Filtreleri temizle", "Clear filters")}</button></div>}
      <div className="space-y-3">{visible.map(match => <article key={match.room_id} className="bg-black rounded-2xl p-4 flex flex-wrap gap-4 items-center justify-between"><div><strong className={match.won ? 'text-neonGreen' : 'text-zinc-300'}>{match.won ? t("ZAFER", "VICTORY") : t("TAMAMLANDI", "COMPLETED")}</strong><p className="text-xs mt-1">{GAME_MODE_OPTIONS.find(option => option.value === match.game_mode)?.label ?? match.game_mode} · {getCategoryLabel(match.category)}</p><time className="text-xs text-zinc-400" dateTime={match.finished_at}>{new Date(match.finished_at).toLocaleString(getLocale())}</time></div><div className="text-right text-sm"><Link to={'/match-review/'+match.room_id} className="block text-neonPink mb-2">{t("Kartımı paylaş · Soruları incele →", "Share my card · Review questions →")}</Link><p className="font-black text-neonCyan">{match.score} {t("puan · +", "points · +")}{match.xp_earned} XP</p><p className="text-xs text-zinc-400">{match.correct_count} {t("doğru /", "correct /")} {match.wrong_count} {t("yanlış", "incorrect")}</p></div></article>)}</div>
    </>}
  </section>;
}
