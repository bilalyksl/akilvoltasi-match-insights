import { t, useLanguage } from '../../lib/i18n';
import { BEN_BILIRIM_DEFAULT_POINTS } from '../../constants/benBilirim';

export default function BenBilirimLetterGrid({
  letters,
  selectedLetters = [],
  letterPointsByLetter = {},
  onSelectLetter,
  disabled = false,
  activeTurnName,
}) {
  useLanguage();
  const selectedSet = new Set(selectedLetters);

  return (
    <div className="space-y-4">
      {activeTurnName && (
        <p className="text-center text-sm text-slate-300"> {t("Sıra:", "Turn:")}{' '}
          <span className="font-semibold text-amber-300">{activeTurnName}</span>
        </p>
      )}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-2.5">
        {letters.map((letter) => {
          const used = selectedSet.has(letter);
          const point =
            letterPointsByLetter[letter] ?? BEN_BILIRIM_DEFAULT_POINTS[letter] ?? 100;

          return (
            <button
              key={letter}
              type="button"
              disabled={disabled || used}
              onClick={() => onSelectLetter?.(letter)}
              className={`flex min-h-[3.25rem] flex-col items-center justify-center rounded-xl border text-center transition sm:min-h-[3.75rem] ${
                used
                  ? 'cursor-not-allowed border-slate-700/50 bg-slate-900/40 text-slate-600 line-through opacity-50'
                  : disabled
                    ? 'cursor-default border-indigo-500/30 bg-indigo-950/30 text-indigo-200'
                    : 'cursor-pointer border-amber-500/50 bg-gradient-to-b from-amber-500/25 to-amber-900/30 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.15)] hover:scale-[1.03] hover:border-amber-400 hover:from-amber-400/35 active:scale-[0.98]'
              }`}
            >
              <span className="text-lg font-bold sm:text-xl">{letter}</span>
              <span className="text-[10px] font-medium text-amber-200/80 sm:text-xs">
                {point}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
