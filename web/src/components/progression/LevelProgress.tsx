import { getLocale } from '../../lib/i18n';
import { t, useLanguage } from '../../lib/i18n';
import { levelProgress } from '../../services/progressionService';
export default function LevelProgress({ xp, floor, next }: { xp: number; floor: number; next: number | null }) {
  useLanguage();
  const percent = levelProgress(xp, floor, next);
  return <div className="min-w-32 space-y-2"><div className="h-2 overflow-hidden rounded-full bg-black" role="progressbar" aria-label={t("Sonraki seviyeye ilerleme", "Progress to next level")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><div className="h-full rounded-full bg-neonCyan transition-all" style={{ width: `${percent}%` }} /></div><p className="text-xs text-zinc-300">{next === null ? t("{xp} XP · En yüksek seviye", "{xp} XP · Maximum level", {xp: xp.toLocaleString(getLocale())}) : t("{xp} / {next} XP · {remaining} XP kaldı", "{xp} / {next} XP · {remaining} XP remaining", {xp: xp.toLocaleString(getLocale()), next: next.toLocaleString(getLocale()), remaining: Math.max(0, next - xp).toLocaleString(getLocale())})}</p></div>;
}
