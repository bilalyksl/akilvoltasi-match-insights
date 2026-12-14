import { t, useLanguage } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw, Sparkles, Gift } from 'lucide-react';

import './growth.css';

// A local tutorial, deliberately separate from scored matches and the shared question bank.
const questions = [
  { get text() { return t("Bir ahtapotun kaç kalbi vardır?", "How many hearts does an octopus have?"); }, options: ['1', '2', '3', '4'], answer: 2, get explanation() { return t("Üç! İkisi solungaçlara, biri vücudun geri kalanına kan pompalar.", "Three! Two pump blood to the gills and one to the rest of the body."); } },
  { get text() { return t("Satrançta bir at, tahtanın merkezinden en fazla kaç kareye gidebilir?", "In chess, how many squares can a knight reach from the center of the board?"); }, options: ['4', '6', '8', '10'], answer: 2, get explanation() { return t("Atın L şeklindeki hareketi, merkezde sekiz farklı kareye ulaşabilir.", "A knight's L-shaped move can reach eight different squares from the center."); } },
  { get text() { return t("“Kürk Mantolu Madonna” romanının yazarı kimdir?", "Who wrote the novel “Madonna in a Fur Coat”?"); }, options: ['Sabahattin Ali', 'Yaşar Kemal', 'Orhan Kemal', 'Sait Faik Abasıyanık'], answer: 0, get explanation() { return t("Raif Efendi ve Maria Puder’in hikâyesini Sabahattin Ali yazdı.", "Sabahattin Ali wrote the story of Raif Efendi and Maria Puder."); } },
] as const;
export default function TrialQuiz({ arenaPath = '/auth?tab=register' }: { arenaPath?: string }) {
  useLanguage();
  const [giftDelta, setGiftDelta] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusNextHeading = useRef(false);
  const question = questions[index];
  const choice = answers[index] ?? null;
  const score = answers.reduce((total, answer, i) => total + Number(answer === questions[i].answer), 0);
  useEffect(() => {
    if (focusNextHeading.current) {
      headingRef.current?.focus();
      focusNextHeading.current = false;
    }
  }, [index, finished]);
  function choose(value: number) {
    setAnswers(previous => previous[index] !== undefined ? previous : [...previous, value]);
  }
  function next() {
    if (choice === null) return;
    focusNextHeading.current = true;
    if (index === questions.length - 1) setFinished(true);
    else setIndex(previous => previous + 1);
  }
  return <section id="dene" tabIndex={-1} aria-label={t("Mini deneme", "Mini trial")} className="trial-card min-w-0 bg-cardPop border-4 border-black rounded-3xl shadow-[8px_8px_0_#000] p-5 md:p-7">
    <div className="flex items-center justify-between gap-3 mb-6"><span className="text-neonCyan text-xs font-black tracking-widest flex gap-2 items-center"><Sparkles size={16} /> {t("İLK HAMLE SENDEN", "MAKE THE FIRST MOVE")}</span><span className="text-xs text-zinc-300">{t("Üyelik gerekmez", "No account needed")}</span></div>
    {finished ? <div className="space-y-5">
      <p id="trial-score" className="text-neonGreen font-black text-6xl">{score}<span className="text-2xl text-zinc-400"> / {questions.length} {t("doğru", "correct")}</span></p>
      <h2 ref={headingRef} tabIndex={-1} aria-describedby="trial-score" className="text-3xl font-black">{score === questions.length ? t("Bilgin konuştu.", "Your knowledge shone.") : t("Isınma tamam.", "Warm-up complete.")}</h2>
      <p className="text-zinc-300">{t("Şimdi aynı heyecanı arkadaşlarınla yaşa. Odanı kur, davet bağlantını paylaş, yarış başlasın.", "Share the excitement with friends. Create your room, share your invite link, and let the game begin.")}</p>
      <details className="rounded-xl border border-white/15 bg-black/20 p-4">
        <summary className="cursor-pointer font-bold text-neonCyan">{t("Cevaplarını incele", "Review your answers")}</summary>
        <ol className="space-y-4 mt-4">{questions.map((item, i) => <li key={item.text} className="text-sm border-t border-white/10 pt-3">
          <p className="font-bold">{i + 1}. {item.text}</p>
          <p className={`mt-2 ${answers[i] === item.answer ? 'text-neonGreen' : 'text-neonPink'}`}>{answers[i] === item.answer ? t("Doğru", "Correct") : t("Yanlış", "Incorrect")} {t("· Yanıtın:", "· Your answer:")} {item.options[answers[i]]}</p>
          {answers[i] !== item.answer && <p className="text-neonGreen mt-1">{t("Doğru cevap:", "Correct answer:")} {item.options[item.answer]}</p>}
          <p className="text-zinc-300 mt-2">{item.explanation}</p>
        </li>)}</ol>
      </details>
      <Link to={arenaPath} className="bg-neonGreen text-black font-black rounded-xl p-4 flex items-center justify-between">{t("Kendi arenanı kur", "Create your arena")} <ArrowRight size={20} aria-hidden="true" /></Link>
      <button type="button" className="text-neonCyan text-sm min-h-11 flex items-center gap-2" onClick={() => { focusNextHeading.current = true; setIndex(0); setAnswers([]); setFinished(false); }}><RotateCcw size={16} aria-hidden="true" /> {t("Yeniden dene", "Retry")}</button>
    </div> : <>
      <div className="flex flex-wrap justify-between gap-2 text-xs font-black mb-3"><p id="trial-progress" className="text-neonPink">{t("DENEME · SORU", "TRIAL · QUESTION")} {index + 1} / {questions.length}</p><p className="text-zinc-300">{score} {t("doğru ·", "correct ·")} {answers.length} {t("yanıt", "answers")}</p></div>
      <div role="progressbar" aria-label={t("Yanıtlanan sorular", "Questions answered")} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answers.length} className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-5"><div className="h-full bg-neonCyan" style={{ width: `${answers.length / questions.length * 100}%` }} /></div>
      <h2 id="trial-question" ref={headingRef} tabIndex={-1} aria-describedby="trial-progress" className="text-xl md:text-2xl font-black leading-snug min-h-20">{question.text}</h2>
      <div role="group" aria-labelledby="trial-question" className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 my-5">{question.options.map((option, i) => {
        const revealed = choice !== null;
        return <button key={option} type="button" tabIndex={revealed && choice !== i ? -1 : 0} aria-disabled={revealed} aria-pressed={choice === i} onClick={() => choose(i)} className={`trial-option rounded-xl border-2 p-3 md:p-4 text-left font-bold text-sm ${revealed ? 'cursor-default' : ''} ${revealed && i === question.answer ? 'border-neonGreen bg-neonGreen/15 text-neonGreen' : choice === i ? 'border-neonPink bg-neonPink/15' : 'border-white/15 bg-black/30'}`}>
          <span className="text-xs opacity-60 block mb-1">{String.fromCharCode(65 + i)}{revealed && i === question.answer ? t(" · DOĞRU CEVAP", " · CORRECT ANSWER") : choice === i ? t(" · SEÇİMİN", " · YOUR CHOICE") : ''}</span>{option}
        </button>;
      })}</div>
      <div className="min-h-24">
        <div aria-live="polite" aria-atomic="true">{choice !== null ? <><p className={`font-bold text-sm mb-2 ${choice === question.answer ? 'text-neonGreen' : 'text-neonPink'}`}>{choice === question.answer ? t("Doğru cevap!", "Correct answer!") : t("Bu kez olmadı. Doğru cevap: {answer}.", "Not this time. Correct answer: {answer}.", {answer: question.options[question.answer]})}</p><p className="text-sm text-zinc-200">{question.explanation}</p></> : <p className="text-sm text-zinc-400">{t("Bir cevap seç. Yanıtın seçtiğin anda kilitlenir; süre sınırı yok.", "Choose an answer. It locks when selected; there is no time limit.")}</p>}</div>
        {choice !== null && <button type="button" onClick={next} className="mt-3 min-h-11 text-neonGreen font-black flex gap-2 items-center">{index === questions.length - 1 ? t("Sonucumu gör", "View my result") : t("Sonraki soru", "Next question")} <ArrowRight size={18} aria-hidden="true" /></button>}
      </div>
    </>}
    <aside className="growth-gift" aria-labelledby="trial-gift-title">
      <div><p className="growth-eyebrow">{t("ÜCRETSİZ SABOTAJ PROVASI", "FREE SABOTAGE PRACTICE")}</p><h3 id="trial-gift-title">{t("Rakibin bir kutu gönderdi.", "Your opponent sent a box.")}</h3><p>{t("Açarsan örnek puanın %50 ihtimalle 100 artar veya azalır. Açmamak da bir hamle.", "Open it for a 50% chance of gaining or losing 100 sample points. Leaving it closed is a move too.")}</p></div>
      <div className="growth-gift-action">
        <button type="button" className="growth-gift-box" disabled={giftDelta !== null} aria-label={t("Deneme hediye kutusunu aç", "Open practice gift box")} onClick={() => { const delta = crypto.getRandomValues(new Uint32Array(1))[0] < 2147483648 ? 100 : -100; setGiftDelta(current => current ?? delta); }}><Gift size={38} aria-hidden="true" /><span>{giftDelta === null ? t("Açmaya cesaretin var mı?", "Dare to open it?") : t("Kutu açıldı", "Box opened")}</span></button>
        <div role="status" aria-live="polite" aria-atomic="true" className="growth-gift-receipt">{giftDelta === null ? <span>{t("Örnek puanın:", "Your sample score:")} <strong>300</strong></span> : <><strong>{giftDelta > 0 ? t("+100 · Şans senden yana!", "+100 · Luck is on your side!") : t("−100 · Bu bir tuzaktı!", "−100 · It was a trap!")}</strong><span>{t("Örnek puanın:", "Your sample score:")} {300 + giftDelta}</span></>}</div>
      </div>
      {giftDelta !== null && <button type="button" className="growth-text-button" onClick={() => setGiftDelta(null)}>{t("Yeni kutu dene", "Try another box")}</button>}
      <small>{t("Yalnızca önizleme. Hesabına, deneme sonucuna veya cüzdanına etkisi yok. Gerçek maç paketleri mağazadadır.", "Preview only. No effect on your account, trial result, or wallet. Real match packages are available in the store.")}</small>
    </aside>
    <p className="text-[11px] text-zinc-400 border-t border-white/10 pt-4 mt-5">{t("Bu kısa deneme XP, coin veya sıralama puanı kazandırmaz.", "This short trial does not award XP, coins, or ranking points.")}</p>
  </section>;
}
