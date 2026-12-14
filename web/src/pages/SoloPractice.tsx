import { t, useLanguage, getLanguage } from '../lib/i18n';
import { localizeQuestionText, localizeQuestionTerm } from '../lib/questionLocale';
import SoloLearningResult from '../components/SoloLearningResult';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../components/AuthBootstrap';
import NeonLayout from '../components/NeonLayout';
import { supabase } from '../lib/supabaseClient';
import SoloResultShare from '../components/SoloResultShare';
import { generateId } from '../lib/generateId';
import './solo-practice.css';

type Mode = 'classic' | 'speedrun' | 'ben_bilirim' | 'risk_zinciri';
type Run = { content_language?: 'tr' | 'en'; id: string; mode?: Mode; position: number; score: number; correct: number; wrong: number; passed: number; question_started_at: string; finished_at: string | null; category: string; stake?: number | null; xp_earned?: number; superseded?: boolean };
type Question = { id: string; question_text: string; options?: string[]; letter?: string; masked_word?: string; hint_count?: number; points?: number; can_hint?: boolean; candidate?: string; difficulty?: number; difficulty_label?: string };
type Answer = { position: number; choice: number | null; correct_index?: number; correct_text?: string; correct: boolean; expired: boolean; passed?: boolean; points_delta?: number };
type Snapshot = { run: Run | null; total: number; server_now: string; deadline?: string | null; phase?: 'question' | 'select_letter' | 'select_risk' | 'finished'; available_letters?: string[]; stakes?: number[]; risk_options?: { stake: number; label: string; available: boolean; remaining?: number }[]; question: Question | null; last_answer: Answer | null };
type Request = { action: 'read' | 'start' | 'answer' | 'hint' | 'stake' | 'letter'; runId?: string; position?: number; choice?: number | null; category?: string; mode?: Mode; text?: string; risk?: number };
import { localizeSystemMessage } from '../lib/systemMessage';

function soloErrorMessage(code: string) {
  if (code === 'ENGLISH_WORD_POOL_TOO_SMALL') return t('Bu konuda en az 10 farklı İngilizce harf sorusu henüz yok. Karışık soruları deneyebilirsin.', 'This topic does not yet have questions for 10 different English letters. Try Mixed questions.');
  if (code === 'ROUND_UNAVAILABLE') return t('Tur bilgisi alınamadı. Tekrar deneyebilirsin.', 'Round details could not be loaded. Please try again.');
  if (code === 'CONNECTION_FAILED') return t('Bağlantı kurulamadı. Tekrar deneyebilirsin.', 'Could not connect. Please try again.');
  return localizeSystemMessage(code);
}

type Feedback = { answer: Answer; question?: Question };
const getCategories = () => [
  { value: 'genel', label: t("Karışık sorular", "Mixed questions") },
  { value: 'bilim', label: t("Bilim", "Science") },
  { value: 'tarih', label: t("Tarih", "History") },
  { value: 'cografya', label: t("Coğrafya", "Geography") },
  { value: 'spor', label: t("Spor", "Sports") },
  { value: 'populer', label: t("Popüler Kültür", "Pop culture") },
  { value: 'sanat', label: t("Sanat", "Art") },
  { value: 'teknoloji', label: t("Teknoloji", "Technology") },
  { value: 'kalem', label: t("Kalem", "Literature") },
];
const getModes = (): { value: Mode; label: string; detail: string; rules: string }[] => [
  { value: 'classic', label: t("Klasik", "Classic"), detail: t("Düşün, seç, sonraki soruya geç.", "Think, choose and move to the next question."), rules: t("10 soru · Soru başına 30 saniye · Doğru cevap +100 puan.", "10 questions · 30 seconds per question · +100 points per correct answer.") },
  { value: 'speedrun', label: t("Zamana Karşı", "Speedrun"), detail: t("Tek sayaç, kendi hızında cevaplar.", "One timer. Answer at your own pace."), rules: t("Toplam 120 saniye · En fazla 50 soru · Doğru cevap +100 puan. Pas geçmek süreyi yenilemez.", "120 seconds total · Up to 50 questions · +100 points per correct answer. Passing does not reset the timer.") },
  { value: 'ben_bilirim', label: t("Ben Bilirim", "I Know It"), detail: t("Harfini seç, ipucu al, kelimeyi bul.", "Choose a letter, get a hint and find the word."), rules: t("10 harf · Soru başına 60 saniye · Harf almak sorunun puanını 100 azaltır. Tahminini doğrudan yaz.", "10 letters · 60 seconds per question · Each hint reduces the question value by 100 points. Type your guess in the language selected when you start.") },
  { value: 'risk_zinciri', label: t("Risk Zinciri", "Risk Chain"), detail: t("Riskini seç, doğru mu yanlış mı karar ver.", "Choose a stake and decide whether the answer is true or false."), rules: t("10 soru · Önce riskini seç. Doğru kararda risk puanını kazanırsın; yanlış, pas veya süre aşımında kaybedersin. Puanın sıfırın altına düşmez.", "10 questions · Choose your stake first. A correct decision earns your stake; a wrong answer, pass or timeout loses it. Your score cannot fall below zero.") },
];
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export default function SoloPractice() {
  const language = useLanguage();
  const categories = getCategories();
  const modes = getModes();
  const { user } = useAuth();
  const home = user?.is_anonymous ? '/guest' : '/menu';
  const [data, setData] = useState<Snapshot | null>(null);
  const [category, setCategory] = useState('genel');
  const [mode, setMode] = useState<Mode>('classic');
  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [now, setNow] = useState(Date.now());
  const current = useRef<Snapshot | null>(null);
  const lock = useRef(false);
  const alive = useRef(true);
  const offset = useRef(0);
  const retryRequest = useRef<Request>({ action: 'read' });
  const startId = useRef<string | null>(null);
  const timeoutAttempt = useRef('');
  const heading = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef(false);

  const request = useCallback(async (operation: Request) => {
    if (lock.current) return;
    lock.current = true;
    retryRequest.current = operation;
    setBusy(true);
    setError('');
    errorRef.current = false;
    const before = current.current;
    try {
      const { data: result, error: rpcError } = await supabase.rpc('solo_practice_localized', {
        p_action: operation.action, p_run_id: operation.runId ?? null,
        p_position: operation.position ?? null, p_choice: operation.choice ?? null,
        p_category: operation.category ?? 'genel', p_mode: operation.mode ?? 'classic',
        p_text: operation.text ?? null, p_risk: operation.risk ?? null, p_language: getLanguage(),
      });
      if (rpcError?.message?.includes('ENGLISH_WORD_POOL_TOO_SMALL')) throw new Error('ENGLISH_WORD_POOL_TOO_SMALL');
      if (rpcError) throw rpcError;
      if (!result || !('run' in result)) throw new Error('ROUND_UNAVAILABLE');
      if (!alive.current) return;
      const snapshot = result as Snapshot;
      const serverTime = Date.parse(snapshot.server_now);
      offset.current = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
      current.current = snapshot;
      setData(snapshot);
      const changed = before?.run?.id !== snapshot.run?.id || before?.run?.position !== snapshot.run?.position;
      if (snapshot.run && (operation.action === 'start' || before?.run?.id !== snapshot.run.id)) {
        setCategory(snapshot.run.category);
        setMode(snapshot.run.mode ?? 'classic');
      }
      if (changed) setDraft('');
      if (before?.run?.id !== snapshot.run?.id) setFeedback(null);
      setNow(Date.now());
      if (operation.action === 'start') {
        startId.current = null; setChoosing(false); setFeedback(null);
      } else if (snapshot.last_answer && (operation.action === 'answer' || changed)) {
        const matchingQuestion = before?.run?.id === snapshot.run?.id && before?.run?.position === snapshot.last_answer.position ? before.question ?? undefined : undefined;
        setFeedback({ answer: snapshot.last_answer, question: matchingQuestion });
      }
    } catch (cause) {
      if (!alive.current) return;
      errorRef.current = true;
      setError(cause && typeof cause === 'object' && 'message' in cause ? String(cause.message) : 'CONNECTION_FAILED');
    } finally { lock.current = false; if (alive.current) setBusy(false); }
  }, []);

  useEffect(() => {
    alive.current = true;
    void request({ action: 'read' });
    const clock = window.setInterval(() => setNow(Date.now()), 250);
    const poll = window.setInterval(() => {
      if (!document.hidden && !errorRef.current && current.current?.run && !current.current.run.finished_at) void request({ action: 'read' });
    }, 15000);
    const resume = () => { if (!document.hidden && !errorRef.current) void request({ action: 'read' }); };
    document.addEventListener('visibilitychange', resume);
    return () => { alive.current = false; clearInterval(clock); clearInterval(poll); document.removeEventListener('visibilitychange', resume); };
  }, [request]);

  const run = data?.run;
  const activeMode = run?.mode ?? 'classic';
  const active = Boolean(run && !run.finished_at);
  const playing = Boolean(active && data?.question);
  const setup = Boolean(data && (!run || choosing));
  const phase = data?.phase ?? (playing ? 'question' : 'finished');
  const deadline = data?.deadline ? Date.parse(data.deadline) : run ? Date.parse(run.question_started_at) + 30000 : NaN;
  const remaining = playing ? Math.max(0, Math.ceil((deadline - now - offset.current) / 1000)) : 0;
  useEffect(() => {
    if (!playing || !run || remaining > 0 || busy || error || document.hidden) return;
    const key = run.id + ':' + run.position;
    if (timeoutAttempt.current === key) return;
    timeoutAttempt.current = key;
    void request({ action: 'answer', runId: run.id, position: run.position, choice: null });
  }, [playing, run, remaining, busy, error, request]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [Boolean(data), run?.id, run?.position, run?.finished_at, phase, choosing]);

  function clearStartError() { startId.current = null; timeoutAttempt.current = ''; setError(''); errorRef.current = false; }
  function start() {
    if (!startId.current) startId.current = generateId();
    void request({ action: 'start', runId: startId.current, category: mode === 'ben_bilirim' ? 'genel' : category, mode });
  }
  function act(action: Request['action'], extra: Partial<Request> = {}) {
    if (!run || !active || busy || error || (playing && remaining === 0)) return;
    void request({ action, runId: run.id, position: run.position, ...extra });
  }
  const total = data?.total || 10;
  const completed = run ? Math.min(total, run.correct + run.wrong + run.passed) : 0;
  const answered = run ? run.correct + run.wrong : 0;
  const accuracy = answered > 0 && run ? Math.round(run.correct / answered * 100) : null;
  const riskOptions = data?.risk_options ?? (data?.stakes ?? []).map((stake, index) => ({ stake, label: [t("Kolay", "Easy"), t("Orta", "Medium"), t("Zor", "Hard")][index] ?? 'Risk', available: true }));
  const difficultyLabel = data?.question?.difficulty ? (data.question.difficulty <= 2 ? t("Kolay", "Easy") : data.question.difficulty === 3 ? t("Orta", "Medium") : t("Zor", "Hard")) : '';
  const correctOption = feedback?.answer.correct_text ?? feedback?.question?.options?.[feedback.answer.correct_index ?? -1];
  const modeName = modes.find(item => item.value === activeMode)?.label ?? t("Klasik", "Classic");
  const categoryName = activeMode === 'ben_bilirim' ? t("Harf soruları", "Word questions") : categories.find(item => item.value === run?.category)?.label ?? t("Karışık sorular", "Mixed questions");
  const disabled = busy || Boolean(error);
  const answerDisabled = disabled || remaining === 0;
  const modePicker = <fieldset className="solo-practice__categories solo-practice__modes" disabled={busy}>
    <legend>{t("Oyun modunu seç", "Choose a game mode")}</legend><div>{modes.map(item => <button type="button" key={item.value} aria-label={item.label} aria-pressed={mode === item.value} onClick={() => { setMode(item.value); clearStartError(); }}><strong>{item.label}</strong><span>{item.detail}</span></button>)}</div>
    <p>{modes.find(item => item.value === mode)?.rules}</p>
  </fieldset>;
  const categoryPicker = mode !== 'ben_bilirim' ? <fieldset className="solo-practice__categories" disabled={busy}><legend>{run?.finished_at ? t("Yeni turun konusu", "Topic for the new round") : t("Konunu seç", "Choose your topic")}</legend><div>{categories.map(item => <button type="button" key={item.value} aria-pressed={category === item.value} onClick={() => { setCategory(item.value); void supabase.rpc('record_growth_event',{p_event:'topic_select',p_entity:item.value}); clearStartError(); }}>{item.label}</button>)}</div></fieldset> : <p className="solo-practice__hint">{t("Her turda farklı harflerden 10 kelime seçilir. Harf sırasını sen belirlersin.", "Each round has 10 words starting with different letters. Choose the order yourself.")}</p>;
  const delta = feedback?.answer.points_delta ?? (feedback?.answer.correct ? 100 : 0);
  const feedbackPassed = feedback?.answer.passed ?? (!feedback?.answer.correct && feedback?.answer.choice === null);

  return <NeonLayout back={false}><main className="solo-practice">
    <nav className="solo-practice__nav"><Link to={home}>{t("← Ana menü", "← Main menu")}</Link><span>{t("TEK BAŞINA OYNA", "PLAY SOLO")}</span></nav>
    <header className="solo-practice__intro"><p className="solo-practice__eyebrow">{t("RAKİBİN, BİR ÖNCEKİ SEN.", "BEAT YOUR PREVIOUS BEST.")}</p><h1>{active && !choosing ? modeName : t("Dört mod. Sadece sen.", "Four modes. Just you.")}</h1><p>{t("Lobi kurmadan, kimseyi beklemeden bilgini dene.", "Test your knowledge without creating a lobby or waiting for others.")}</p></header>
    <p className="solo-practice__rules">{run && !choosing ? modes.find(item => item.value === activeMode)?.rules + ' ' : ''}{t("Ücretsiz oyun. Üye olarak en az bir doğru cevapla ve pozitif skorla tamamladığın turda lobi galibiyet XP’sinin yarısını kazanırsın. Altın ve gem verilmez.", "Free to play. Members completing a round with at least one correct answer and a positive score earn half the XP of a lobby win. No gold or gems are awarded.")}</p>
    {error && <div role="alert" className="solo-practice__error"><p>{soloErrorMessage(error)}</p><button disabled={busy} onClick={() => void request(retryRequest.current)}>{t("Tekrar dene", "Try again")}</button> <button disabled={busy} onClick={() => { timeoutAttempt.current = ''; void request({ action: 'read' }); }}>{t("Güncel turu yükle", "Load current round")}</button></div>}
    {!data && !error && <p role="status">{t("Oyunun hazırlanıyor…", "Preparing your game…")}</p>}
    {setup && <section className="solo-practice__setup"><h2 ref={heading} tabIndex={-1}>{active ? t("Başka bir mod dene.", "Try another mode.") : t("Bir tur kendin için oyna.", "Play a round for yourself.")}</h2><p className="solo-practice__hint">{active ? t("Yeni turu başlatınca mevcut turun kapanır. Çalışan sayaç, seçim yaparken devam eder.", "Starting a new round closes your current round. The running timer continues while you choose.") : t("Modunu ve konunu seç; oyun doğrudan burada başlasın.", "Choose a mode and topic to start playing here.")}</p>{modePicker}{categoryPicker}<div className="solo-practice__actions"><button className="solo-practice__primary" disabled={disabled} onClick={start}>{busy ? t("Tur hazırlanıyor…", "Preparing the round…") : t("Oyuna başla", "Start playing")}</button>{run && <button onClick={() => setChoosing(false)}>{t("Vazgeç ve tura dön", "Cancel and return to the round")}</button>}</div></section>}
    {run && !choosing && <>
      <section className="solo-practice__scoreboard" aria-label={t("Oyun durumu", "Game status")}><div><span>{t("OYUN PUANI", "GAME SCORE")}</span><strong>{run.score}{(activeMode === 'classic' || activeMode === 'speedrun') && <small> / {total * 100}</small>}</strong></div><div><span>{t('TAMAMLANAN','COMPLETED')}</span><strong>{completed}<small> / {total} {t('soru','questions')}</small></strong></div>{playing && <div className={remaining <= 8 ? 'solo-practice__clock solo-practice__clock--urgent' : 'solo-practice__clock'} aria-label={t('Kalan süre {seconds} saniye','Time remaining: {seconds} seconds',{seconds:remaining})}><strong>{remaining}</strong><span>{activeMode === 'speedrun' ? t("TOPLAM SÜRE", "TOTAL TIME") : t("SANİYE", "SECONDS")}</span></div>}</section>
      <progress className="solo-practice__progress" max={total} value={completed} aria-label={t("Tamamlanan sorular", "Completed questions")} />
      {feedback && <div role="status" className={'solo-practice__feedback ' + (feedback.answer.correct ? 'solo-practice__feedback--correct' : '')}><strong>{feedback.answer.expired ? t("Süre doldu.", "Time is up.") : feedback.answer.correct ? t("Doğru cevap! +", "Correct answer! +") + delta + ' ' + t("puan", "points") : feedbackPassed ? t("Soru pas geçildi.", "Question passed.") : t("Bu kez olmadı.", "Not this time.")}</strong>{delta < 0 && <span> {delta} {t('puan.','points.')}</span>}{!feedback.answer.correct && correctOption && <span> {feedback.answer.position + 1}{t(". sorunun doğru cevabı:", "— correct answer:")} {activeMode === 'classic' || activeMode === 'speedrun' ? (letters[feedback.answer.correct_index ?? -1] ?? '') + ' · ' : ''}{activeMode === 'ben_bilirim' ? correctOption : localizeQuestionTerm(correctOption, language)}.</span>}{playing && <small>{activeMode === 'speedrun' ? t("Toplam süren devam ediyor.", "Your overall timer is still running.") : t("Yeni sorunun süresi başladı.", "The next question timer has started.")}</small>}</div>}
      {active && phase === 'select_letter' && <section className="solo-practice__question"><h2 ref={heading} tabIndex={-1}>{t("Hangi harfle devam edelim?", "Which letter is next?")}</h2><p className="solo-practice__hint">{t("Harfini seçince sorunun 60 saniyelik süresi başlar.", "Choosing a letter starts the 60-second question timer.")}</p><div className="solo-practice__letters">{data?.available_letters?.map(letter => <button key={letter} disabled={disabled} aria-label={t('{letter} harfini seç', 'Select letter {letter}', {letter})} onClick={() => act('letter', { text: letter })}>{letter}</button>)}</div></section>}
      {active && phase === 'select_risk' && <section className="solo-practice__question"><h2 ref={heading} tabIndex={-1}>{t("Ne kadar risk alırsın?", "How much will you stake?")}</h2><p className="solo-practice__hint">{t("10 puan: kolay · 30 puan: orta · 50 puan: zor. Sorun, riskini seçince bu zorluktan gelir ve süren başlar.", "10 points: easy · 30 points: medium · 50 points: hard. Your stake determines the question difficulty and starts the timer.")}</p><div className="solo-practice__stakes">{riskOptions.map(option => <button key={option.stake} disabled={disabled || !option.available} aria-label={t('{points} puan risk al', 'Stake {points} points', {points: option.stake})} onClick={() => act('stake', { risk: option.stake })}><strong>{option.stake}</strong><span>{({ Kolay: t('Kolay', 'Easy'), Orta: t('Orta', 'Medium'), Zor: t('Zor', 'Hard') } as Record<string, string>)[option.label] ?? option.label}</span><small>{option.available ? t("PUAN", "POINTS") : t("Soru kalmadı", "No questions left")}</small></button>)}</div></section>}
      {playing && data?.question && <section className="solo-practice__question" aria-busy={busy}>
        <div className="solo-practice__question-meta"><span>{categoryName}{data.question.letter ? ' · ' + t('{letter} harfi', 'Letter {letter}', {letter:data.question.letter}) : ''}</span><span>{t("Soru", "Question")} {run.position + 1} / {total}</span></div>
        <h2 ref={heading} tabIndex={-1}>{activeMode === 'ben_bilirim' ? data.question.question_text : localizeQuestionText(data.question.question_text, language)}</h2>
        {activeMode === 'ben_bilirim' ? <>
          <p className="solo-practice__hint">{run.content_language === 'en' ? t('Soru ve cevap dili: İngilizce', 'Question and answer language: English') : t('Soru ve cevap dili: Türkçe', 'Question and answer language: Turkish')}</p>
          <p className="solo-practice__word" aria-label={t("Kelime ipucu", "Word hint")}>{data.question.masked_word}</p>
          <div className="solo-practice__word-tools"><span>{t("Bu soru:", "This question:")} <strong>{data.question.points} {t("puan", "points")}</strong></span><button disabled={answerDisabled || !data.question.can_hint} onClick={() => act('hint', { risk: data.question?.hint_count ?? 0 })}>{t("Harf al", "Reveal a letter")}</button></div>
          <form className="solo-practice__guess" onSubmit={event => { event.preventDefault(); if (draft.trim()) act('answer', { text: draft.trim() }); }}><label htmlFor="solo-guess">{t('Tahminin', 'Your guess')}</label><div><input id="solo-guess" value={draft} onChange={event => setDraft(event.target.value)} disabled={answerDisabled} autoComplete="off" spellCheck={false} maxLength={200} placeholder={run.content_language === 'en' ? t('İngilizce kelimeyi yaz…', 'Type the English word…') : t('Türkçe kelimeyi yaz…', 'Type the Turkish word…')} /><button className="solo-practice__primary" disabled={answerDisabled || !draft.trim()}>{t("Tahmini gönder", "Submit guess")}</button></div></form>
        </> : activeMode === 'risk_zinciri' ? <>
          <p className="solo-practice__hint">{t("Seçtiğin risk:", "Your stake:")} <strong>{run.stake} {t("puan", "points")}</strong>{difficultyLabel ? ' · ' + difficultyLabel : ''}</p><p className="solo-practice__candidate">{t("Önerilen yanıt:", "Suggested answer:")} <strong>{localizeQuestionTerm(data.question.candidate, language, data.question.question_text)}</strong></p>
          <div className="solo-practice__options">{[{ label: t("Doğru", "True"), value: 1 }, { label: t("Yanlış", "False"), value: 0 }].map(item => <button key={item.value} disabled={answerDisabled} onClick={() => act('answer', { choice: item.value })}>{item.label}</button>)}</div>
        </> : <div className="solo-practice__options">{data.question.options?.map((option, index) => <button key={run.position + ':' + index} disabled={answerDisabled} onClick={() => act('answer', { choice: index })}><span>{letters[index]}</span><span>{localizeQuestionTerm(option, language, data.question?.question_text)}</span></button>)}</div>}
        <div className="solo-practice__question-footer"><p>{busy ? t("Hamlen kaydediliyor…", "Saving your move…") : remaining === 0 ? t("Süre doldu; sonuç hazırlanıyor…", "Time is up; preparing the result…") : t("Yanıtın hemen kaydedilir.", "Your answer is saved immediately.")}</p><button disabled={answerDisabled} onClick={() => act('answer', { choice: null })}>{activeMode === 'risk_zinciri' ? t('Pas geç (−{points} puan) →', 'Pass (−{points} points) →', {points: Math.min(run.score, run.stake ?? 0)}) : t("Bu soruyu pas geç →", "Pass this question →")}</button></div>
      </section>}
      {active && <div className="solo-practice__switch"><p>{t("Turun otomatik kaydedilir. Aynı hesapla kaldığın yerden devam edebilirsin; çalışan süre durmaz.", "Your round is saved automatically. Resume with the same account; an active timer keeps running.")}</p><button disabled={busy} onClick={() => { setChoosing(true); clearStartError(); }}>{t("Mod değiştir", "Change mode")}</button></div>}
      {run.finished_at && <div className="solo-practice__feedback" role="status"><strong>{(run.xp_earned ?? 0) > 0 ? t('+{xp} XP hesabına eklendi.', '+{xp} XP added to your account.', {xp: run.xp_earned}) : t("Bu turda XP kazanılmadı.", "No XP earned this round.")}</strong><span>{user?.is_anonymous ? t("XP kazanmak için üye hesabınla oyna.", "Play with a member account to earn XP.") : t("XP, oyun puanından ayrıdır ve tur başına bir kez verilir.", "XP is separate from your game score and is awarded once per round.")}</span></div>}
      {run.finished_at && <section className="solo-practice__result"><p className="solo-practice__eyebrow">{t("TUR TAMAMLANDI ·", "ROUND COMPLETE ·")} {modeName}</p><h2 ref={heading} tabIndex={-1}>{run.superseded ? t("Bu tur kapatıldı.", "This round was closed.") : run.correct === total ? t("Kusursuz bir tur!", "A perfect round!") : run.correct >= total / 2 ? t("Bilgini sahaya taşı.", "Put your knowledge to the test.") : t("Her tur, yeni bir başlangıç.", "Every round is a fresh start.")}</h2><p>{run.superseded ? t("Başka bir sekmede yeni tur başlamış olabilir. Güncel turu görmek için sayfayı yenileyebilirsin.", "A new round may have started in another tab. Refresh to see the current round.") : t("Sonucun kaydedildi. Aynı modda yeniden oyna veya farklı bir mod dene.", "Result saved. Play again in this mode or try another.")}</p><p className="solo-practice__accuracy">{categoryName} · {t('{count} soruda', 'In {count} questions', {count:completed})} {run.correct} {t("doğru ·", "correct ·")} {accuracy === null ? t("Henüz cevap yok", "No answers yet") : t('%{accuracy} cevap isabeti', '{accuracy}% accuracy', {accuracy})}</p><dl><div><dt>{t("Doğru", "Correct")}</dt><dd>{run.correct}</dd></div><div><dt>{t("Yanlış", "Incorrect")}</dt><dd>{run.wrong}</dd></div><div><dt>{t("Pas / süre doldu", "Passed / timed out")}</dt><dd>{run.passed}</dd></div>{activeMode === 'speedrun' && <div><dt>{t("Ulaşılamayan", "Not reached")}</dt><dd>{Math.max(0, total - completed)}</dd></div>}</dl><p className="solo-practice__hint">{t("İsabet yalnızca doğru ve yanlış cevaplardan hesaplanır; paslar ve ulaşılamayan sorular dahil değildir.", "Accuracy counts correct and incorrect answers only; passed and unreached questions are excluded.")}</p>{modePicker}{categoryPicker}<div className="solo-practice__actions"><button className="solo-practice__primary" disabled={disabled} onClick={start}>{busy ? t("Tur hazırlanıyor…", "Preparing the round…") : t("Yeni tur oyna", "Play another round")}</button><Link to={home}>{t("Arkadaşlarınla yarış →", "Challenge friends →")}</Link></div><SoloResultShare key={run.id} score={run.score} correct={run.correct} total={completed} category={modeName + ' · ' + categoryName} guest={Boolean(user?.is_anonymous)} /></section>}
      {active && !playing && phase !== 'select_letter' && phase !== 'select_risk' && !error && <div role="alert" className="solo-practice__error"><p>{t("Soru şu anda görüntülenemiyor.", "The question cannot be displayed right now.")}</p><button disabled={busy} onClick={() => void request({ action: 'read' })}>{t("Soruyu yeniden yükle", "Reload question")}</button></div>}
    </>}
    {run?.finished_at&&<SoloLearningResult key={run.id} runId={run.id}/>}
  </main></NeonLayout>;
}
