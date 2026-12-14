import { t, useLanguage } from '../../lib/i18n';
export default function BenBilirimBuzzer({ onPress, disabled, loading }) {
  useLanguage();
  return (
    <div className="flex flex-col items-center gap-3 py-6">
      <p className="text-center text-sm font-medium text-red-300"> {t("Sıradaki yarışmacı bilemedi — ilk basan cevap verir!", "The current player missed it — first to buzz answers!")} </p>
      <button
        type="button"
        disabled={disabled || loading}
        onClick={onPress}
        className="w-full max-w-md rounded-2xl bg-gradient-to-b from-red-500 to-red-800 px-8 py-10 text-2xl font-black tracking-wide text-white shadow-[0_0_40px_rgba(239,68,68,0.55)] transition hover:from-red-400 hover:to-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-3xl"
      >
        {loading ? '…' : t("CEVAP VER", "BUZZ IN")}
      </button>
    </div>
  );
}
