import { t, useLanguage } from '../../lib/i18n';
import {
  getBenBilirimCurrentQuestionPoint,
} from '../../services/benBilirimService';

export default function BenBilirimWordArea({
  question,
  room,
  fullyRevealed = false,
  maskedWord,
  revealWord,
  category,
}) {
  useLanguage();
  const word = fullyRevealed && revealWord ? revealWord : (maskedWord ?? '');
  const blanks = [...word].map(char => ({ char, display: char === '_' ? '—' : char, revealed: char !== '_' }));
  const currentPoint = getBenBilirimCurrentQuestionPoint(room, question);

  return (
    <div className="rounded-2xl border border-slate-700/60 bg-surface-elevated p-6 text-center shadow-lg">
      {category && (
        <p className="mb-2 text-xs font-medium tracking-widest text-indigo-400 uppercase">
          {category}
        </p>
      )}
      <p className="text-lg font-medium text-white sm:text-xl">
        <span className="sabotage-question">{question?.question_text}</span>
      </p>
      <p className="mt-2 text-sm text-amber-200">{room?.content_language === 'en' ? t('Soru ve cevap dili: İngilizce', 'Question and answer language: English') : t('Soru ve cevap dili: Türkçe', 'Question and answer language: Turkish')}</p>
      {room?.status === 'playing' && question && (
        <p className="mt-2 text-sm text-amber-200/90"> {t("Ödül:", "Reward:")} <span className="font-bold">{currentPoint}</span> {t("puan", "points")} </p>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {blanks.map((cell, i) => (
          <span
            key={`${i}-${cell.char}`}
            className={`inline-flex min-w-[2rem] items-center justify-center border-b-2 px-1 font-mono text-2xl font-bold sm:min-w-[2.5rem] sm:text-3xl ${
              cell.revealed
                ? 'border-emerald-400 text-emerald-300'
                : 'border-slate-500 text-slate-500'
            }`}
          >
            {cell.display}
          </span>
        ))}
      </div>
    </div>
  );
}
