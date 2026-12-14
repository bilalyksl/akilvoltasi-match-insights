import { t, useLanguage } from '../lib/i18n';
const SIZE_CONFIG = {
  sm: {
    box: 'h-20 w-20',
    stroke: 6,
    text: 'text-2xl',
    label: false,
  },
  md: {
    box: 'h-28 w-28',
    stroke: 8,
    text: 'text-3xl',
    label: false,
  },
  /** İzleyici grid ortası: mobilde küçük, masaüstünde büyük */
  overlay: {
    box: 'h-[4.5rem] w-[4.5rem] sm:h-24 sm:w-24 md:h-32 md:w-32 lg:h-40 lg:w-40',
    stroke: 8,
    text: 'text-xl sm:text-2xl md:text-3xl lg:text-4xl',
    label: true,
    labelClass: 'mt-0.5 text-[8px] sm:mt-1 sm:text-[10px] md:text-xs',
  },
  lg: {
    box: 'h-32 w-32 sm:h-40 sm:w-40 md:h-48 md:w-48 lg:h-[12.5rem] lg:w-[12.5rem]',
    stroke: 10,
    text: 'text-3xl sm:text-4xl lg:text-5xl',
    label: true,
    labelClass: 'mt-1 text-[10px] sm:mt-2 sm:text-xs',
  },
};

const VIEW = 120;
const R = 54;
const CIRCUMFERENCE = 2 * Math.PI * R;

export default function CenterGameTimer({ remainingMs, totalMs, size = 'lg' }) {
  useLanguage();
  const progress = totalMs > 0 ? remainingMs / totalMs : 0;
  const seconds = Math.ceil(remainingMs / 1000);
  const urgent = seconds <= 10;
  const cfg = SIZE_CONFIG[size] ?? SIZE_CONFIG.lg;
  const offset = CIRCUMFERENCE * (1 - progress);

  return (
    <div className="pointer-events-none flex flex-col items-center">
      <div className={`relative shrink-0 ${cfg.box}`}>
        <svg className="size-full -rotate-90" viewBox={`0 0 ${VIEW} ${VIEW}`}>
          <circle
            cx={VIEW / 2}
            cy={VIEW / 2}
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth={cfg.stroke}
            className="text-slate-800/90"
          />
          <circle
            cx={VIEW / 2}
            cy={VIEW / 2}
            r={R}
            fill="none"
            stroke="currentColor"
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            className={`transition-[stroke-dashoffset] duration-100 ${
              urgent ? 'text-red-400' : 'text-cyan-400'
            }`}
          />
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center font-bold tabular-nums ${cfg.text} ${
            urgent ? 'text-red-300' : 'text-white'
          }`}
        >
          {seconds}
        </span>
      </div>
      {cfg.label && (
        <p
          className={`font-semibold tracking-[0.2em] text-cyan-300/80 uppercase ${cfg.labelClass ?? 'mt-1 text-xs'}`}
        > {t("Kalan süre", "Time remaining")} </p>
      )}
    </div>
  );
}
