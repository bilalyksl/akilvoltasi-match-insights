import { t, useLanguage } from '../lib/i18n';
const SPLATS_FULL = [
  { top: '8%', left: '12%', w: 'w-24', h: 'h-20', rot: '-12deg', op: 'opacity-70' },
  { top: '22%', left: '55%', w: 'w-32', h: 'h-28', rot: '8deg', op: 'opacity-55' },
  { top: '45%', left: '8%', w: 'w-36', h: 'h-32', rot: '15deg', op: 'opacity-65' },
  { top: '38%', left: '62%', w: 'w-28', h: 'h-24', rot: '-20deg', op: 'opacity-50' },
  { top: '62%', left: '28%', w: 'w-40', h: 'h-36', rot: '5deg', op: 'opacity-60' },
  { top: '70%', left: '58%', w: 'w-22', h: 'h-20', rot: '22deg', op: 'opacity-75' },
  { top: '15%', left: '78%', w: 'w-20', h: 'h-18', rot: '-8deg', op: 'opacity-45' },
  { top: '78%', left: '5%', w: 'w-26', h: 'h-22', rot: '18deg', op: 'opacity-55' },
];

/** İzleyici grid hücresi için daha küçük lekeler (yüzde tabanlı) */
const SPLATS_CARD = [
  { top: '5%', left: '10%', w: 'w-[28%]', h: 'h-[22%]', rot: '-10deg', op: 'opacity-75' },
  { top: '20%', left: '52%', w: 'w-[35%]', h: 'h-[28%]', rot: '12deg', op: 'opacity-60' },
  { top: '42%', left: '5%', w: 'w-[40%]', h: 'h-[30%]', rot: '18deg', op: 'opacity-70' },
  { top: '35%', left: '58%', w: 'w-[32%]', h: 'h-[24%]', rot: '-15deg', op: 'opacity-55' },
  { top: '58%', left: '25%', w: 'w-[38%]', h: 'h-[32%]', rot: '6deg', op: 'opacity-65' },
  { top: '68%', left: '55%', w: 'w-[26%]', h: 'h-[20%]', rot: '20deg', op: 'opacity-80' },
];

/**
 * Domates debuff leke katmanı.
 * @param {'full' | 'card' | 'video'} [variant]
 */
export default function TomatoSplatterOverlay({ variant = 'full' }) {
  useLanguage();
  const isCard = variant === 'card' || variant === 'video';
  const splats = isCard ? SPLATS_CARD : SPLATS_FULL;

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 overflow-hidden ${
        variant === 'video' ? 'rounded-lg' : isCard ? 'rounded-xl' : 'rounded-2xl'
      }`}
      role="presentation"
      aria-hidden
    >
      <div className="absolute inset-0 bg-red-700/30 backdrop-blur-[2px]" />

      {splats.map((s, i) => (
        <div
          key={i}
          className={`absolute ${s.w} ${s.h} ${s.op} rounded-[45%]`}
          style={{
            top: s.top,
            left: s.left,
            transform: `rotate(${s.rot})`,
            background:
              'radial-gradient(ellipse at 40% 35%, #fca5a5 0%, #ef4444 45%, #991b1b 85%)',
            boxShadow: 'inset 0 0 12px rgba(127,29,29,0.35)',
          }}
        />
      ))}

      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={`animate-pulse drop-shadow-lg ${
            isCard ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'
          }`}
        >
          🍅
        </span>
      </div>

      {!isCard && (
        <p className="absolute bottom-3 left-0 right-0 text-center text-xs font-bold tracking-wide text-red-100/90 drop-shadow"> {t("Domates yediniz!", "You've been hit by a tomato!")} </p>
      )}

      {isCard && (
        <p className="absolute bottom-1.5 left-0 right-0 text-center text-[9px] font-bold text-red-100/90 drop-shadow sm:text-[10px]"> {t("Domates!", "Tomato!")} </p>
      )}
    </div>
  );
}
