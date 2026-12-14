import { getLocale } from '../../lib/i18n';
import { localizeCatalogText } from '../../lib/catalogLocale';
import { t, useLanguage } from '../../lib/i18n';
import { useState } from 'react';
import type { Achievement, ProfileRecord } from '../../types/progression';
import './achievements.css';

type Stats = Pick<ProfileRecord, 'total_games' | 'total_wins' | 'level'>;
function progress(a: Achievement, stats?: Stats) {
  if (!stats || !a.criteria_type || a.threshold <= 0) return null;
  const value = a.criteria_type === 'games' ? stats.total_games : a.criteria_type === 'wins' ? stats.total_wins : stats.level;
  return { value: Math.max(0, Math.min(a.threshold, value)), unit: a.criteria_type === 'games' ? 'oyun' : a.criteria_type === 'wins' ? 'galibiyet' : 'seviye' };
}

export default function AchievementGrid({ achievements, compact = false, stats }: { achievements: Achievement[]; compact?: boolean; stats?: Stats }) {
  useLanguage();
  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all');
  const earned = achievements.filter(a => a.unlocked_at).sort((a, b) => (b.unlocked_at ?? '').localeCompare(a.unlocked_at ?? ''));
  const locked = achievements.filter(a => !a.unlocked_at).sort((a, b) => {
    const ap = progress(a, stats), bp = progress(b, stats);
    return (bp ? bp.value / b.threshold : -1) - (ap ? ap.value / a.threshold : -1);
  });
  const shown = compact ? [...earned.slice(0, 3), ...locked.slice(0, 3)] : filter === 'earned' ? earned : filter === 'locked' ? locked : [...earned, ...locked];
  return <section className={'achievement-collection' + (compact ? ' achievement-collection--compact' : '')} aria-label={t("Başarım koleksiyonu", "Achievement collection")}>
    {!compact && <div className="achievement-collection__toolbar"><p><strong>{earned.length} / {achievements.length}</strong> {t("başarım kazanıldı", "achievements earned")}</p><div className="achievement-collection__filters" role="group" aria-label={t("Başarım filtresi", "Achievement filter")}>{([{ value: 'all', label: t("Tümü", "All"), count: achievements.length }, { value: 'earned', label: t("Kazanılanlar", "Earned"), count: earned.length }, { value: 'locked', label: t("Kilitliler", "Locked"), count: locked.length }] as const).map(item => <button key={item.value} type="button" aria-label={item.label} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label} <span>{item.count}</span></button>)}</div></div>}
    <div className="achievement-collection__grid">{shown.map(a => {
      const p = progress(a, stats);
      const date = a.unlocked_at ? new Date(a.unlocked_at) : null;
      return <article key={a.id} className={'achievement-card' + (a.unlocked_at ? ' achievement-card--earned' : '')}>
        <div className="achievement-card__top"><span className="achievement-card__icon" aria-hidden="true">{a.icon}</span><span className="achievement-card__state">{a.unlocked_at ? t("KAZANILDI ✓", "EARNED ✓") : t("KİLİTLİ", "LOCKED")}</span></div>
        <h3>{localizeCatalogText(a.name)}</h3><p className="achievement-card__description">{localizeCatalogText(a.description)}</p>
        {a.unlocked_at ? date && Number.isFinite(date.getTime()) && <time dateTime={a.unlocked_at}>{date.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}</time> : p ? <div className="achievement-card__progress"><progress aria-label={localizeCatalogText(a.name) + t(" ilerlemesi", " progress")} max={a.threshold} value={p.value} /><span>{p.value.toLocaleString(getLocale())} / {a.threshold.toLocaleString(getLocale())} {p.unit}</span><small>{p.value >= a.threshold ? t("Kazanım onayı bekleniyor.", "Waiting for achievement confirmation.") : (a.threshold - p.value).toLocaleString(getLocale()) + ' ' + p.unit + t(" kaldı", " remaining")}</small></div> : <p className="achievement-card__hint">{t("Bu hedefi tamamladığında açılır.", "Unlocks when you complete this goal.")}</p>}
      </article>;
    })}</div>
    {shown.length === 0 && <div className="achievement-collection__empty"><p>{achievements.length ? t("Bu görünümde başarım yok.", "No achievements in this view.") : t("Henüz başarım tanımlanmamış.", "No achievements defined yet.")}</p>{achievements.length > 0 && <button type="button" onClick={() => setFilter('all')}>{t("Tüm başarımları göster", "Show all achievements")}</button>}</div>}
  </section>;
}
