import { t, useLanguage } from '../../lib/i18n';
export default function BenBilirimHarfAlButton({
  currentPoint,
  onTakeLetter,
  disabled,
  loading,
  atMaxLimit,
}) {
  useLanguage();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
      <p className="text-center text-xs text-slate-400"> {t("Soru değeri:", "Question value:")}{' '}
        <span className="font-semibold text-amber-300">{currentPoint}</span> {t("puan", "points")} </p>
      {atMaxLimit ? (
        <p className="rounded-xl border border-slate-600/60 bg-slate-900/60 px-4 py-3 text-center text-sm text-slate-400"> {t("Maksimum harf sınırına ulaşıldı!", "Maximum letter hints reached!")} </p>
      ) : (
        <button
          type="button"
          onClick={onTakeLetter}
          disabled={disabled || loading}
          className="w-full rounded-xl border border-violet-500/50 bg-gradient-to-b from-violet-500/30 to-violet-950/40 px-6 py-3.5 text-base font-bold text-violet-100 shadow-[0_0_24px_rgba(139,92,246,0.2)] transition hover:border-violet-400 hover:from-violet-500/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t("Açılıyor…", "Revealing…") : t("Harf Al (−100 Puan)", "Reveal a letter (−100 points)")}
        </button>
      )}
    </div>
  );
}
