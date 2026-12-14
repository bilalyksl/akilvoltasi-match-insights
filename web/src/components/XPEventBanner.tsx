import { getLocale } from '../lib/i18n';
import { localizeCatalogText } from '../lib/catalogLocale';
import { t, useLanguage } from '../lib/i18n';
import type { GameEvent } from '../types/engagement';
import { useEventClock } from '../hooks/useEventClock';
import { activeXPEvent } from '../lib/xpEvent';
export default function XPEventBanner({ events }: { events: GameEvent[] }) {
  useLanguage();
  const now = useEventClock(events);
  const event = activeXPEvent(events, now);
  if (!event) return null;
  return <aside role="status" aria-label={t("XP etkinliği", "XP event")} className="relative overflow-hidden rounded-3xl border-2 border-neonYellow bg-gradient-to-r from-neonYellow/15 via-cardPop to-black p-5 md:p-6 shadow-[0_0_24px_#dfff0030] flex flex-wrap items-center gap-5">
    <div aria-hidden="true" className="shrink-0 rounded-2xl bg-neonYellow text-black px-5 py-4 text-3xl font-black rotate-[-3deg]">{event.xp_multiplier}× XP</div>
    <div className="min-w-0 flex-1 space-y-2"><p className="text-neonYellow text-xs font-black tracking-widest">{t("BONUS XP ŞİMDİ AKTİF", "BONUS XP ACTIVE NOW")}</p><h2 className="text-xl md:text-2xl font-black break-words">{localizeCatalogText(event.name)}</h2><p className="text-sm text-zinc-200">{t("Galibiyetlerinden", "Earn")} {event.xp_multiplier} {t("kat XP kazan! Arenaya katıl, seviyeni daha hızlı yükselt.", "times XP from wins! Join the arena and level up faster.")}</p><p className="text-xs text-zinc-400">{t("Bitiş:", "Ends:")} <time dateTime={event.ends_at}>{new Date(event.ends_at).toLocaleString(getLocale(), { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</time> {t("· Türkiye saati", "· Türkiye time")}</p></div>
  </aside>;
}
