import { localizeCatalogText } from '../../lib/catalogLocale';
import { t, useLanguage } from '../../lib/i18n';
import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useProfileSummary } from '../../hooks/useProfileSummary';
import AchievementGrid from './AchievementGrid';
import LevelProgress from './LevelProgress';
export default function AchievementShowcase() {
  useLanguage();
  const { data, error, loading, levelUp, refresh } = useProfileSummary();
  const section = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && hash === '#achievement-showcase') section.current?.scrollIntoView({ block: 'start' });
  }, [ready, hash]);
  const earned = data?.achievements.filter(item => item.unlocked_at).length ?? 0;
  const rewards = data?.rewards.filter(item => !item.claimed && item.reward.is_active).length ?? 0;
  return <section id="achievement-showcase" ref={section} className="achievement-showcase" aria-label={t("Başarım vitrinin", "Your achievement showcase")}>
    <div className="achievement-showcase__header"><h2>{t("BAŞARIM VİTRİNİN", "YOUR ACHIEVEMENT SHOWCASE")}</h2><Link to="/profile#rewards">{t("Ödüllerim →", "My rewards →")}</Link></div>
    {levelUp && <p role="status" className="text-neonGreen font-black">{t("Seviye atladın! Seviye", "Level up! Level")} {levelUp} {t("· Ödüllerini profilinden al.", "· Claim your rewards from your profile.")}</p>}
    {error && <p role="alert" className="text-neonPink text-sm">{error} <button onClick={() => void refresh()}>{t("Tekrar dene", "Try again")}</button></p>}
    {loading && <p role="status">{t("Başarımlar yükleniyor…", "Loading achievements…")}</p>}
    {data && <><div className="achievement-showcase__summary"><strong>{t("Seviye", "Level")} {data.profile.level} · {localizeCatalogText(data.level_info.level_name)}</strong><span>{earned} / {data.achievements.length} {t("başarım", "achievements")}</span></div><LevelProgress xp={data.profile.xp} floor={data.level_info.xp_required} next={data.next_level?.xp_required ?? null} />
      {rewards > 0 && <Link className="achievement-showcase__reward" to="/profile#rewards">{rewards} {t("ödülün hazır. Profilinden al →", "rewards ready. Claim from your profile →")}</Link>}
      <AchievementGrid achievements={data.achievements} stats={data.profile} compact />
      <div className="achievement-showcase__footer"><p>{earned === 0 ? t("İlk başarımınla vitrinin dolmaya başlasın.", "Start filling your showcase with your first achievement.") : t("Son kazanımların ve sıradaki hedeflerin.", "Your latest achievements and next goals.")}</p><Link to="/profile#achievements">{t("Tüm başarımları gör", "View all achievements")}</Link></div></>}
  </section>;
}
