export default function GameTimer({ remainingMs = 0, totalMs = 60000 }) {
  const safeRemaining = Number.isFinite(remainingMs) ? Math.max(0, remainingMs) : 0;
  const safeTotal = Number.isFinite(totalMs) && totalMs > 0 ? totalMs : 60000;
  const progress = safeTotal > 0 ? safeRemaining / safeTotal : 0;
  const seconds = Math.ceil(safeRemaining / 1000);
  const urgent = seconds <= 5;
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - progress);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative size-32">
        <svg className="size-full -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-slate-700"
          />
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={`transition-[stroke-dashoffset] duration-100 ${
              urgent ? 'text-red-400' : 'text-indigo-400'
            }`}
          />
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center text-3xl font-bold tabular-nums ${
            urgent ? 'text-red-300' : 'text-white'
          }`}
        >
          {seconds}
        </span>
      </div>
      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-700">
        <div
          className={`h-full transition-all duration-100 ${
            urgent ? 'bg-red-500' : 'bg-indigo-500'
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  );
}
