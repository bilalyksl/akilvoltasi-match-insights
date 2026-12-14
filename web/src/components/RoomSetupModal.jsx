import { t, useLanguage } from '../lib/i18n';
import { useState } from "react";
import { X, Clock, Users, Lock, Unlock } from 'lucide-react';
import { GAME_MODE } from '../services/gameService';
import {
  CATEGORY_OPTIONS,
  QUESTION_TIME_OPTIONS,
  QUESTION_COUNT_OPTIONS,
  TOTAL_GAME_TIME_OPTIONS
} from '../constants/gameOptions';
import {
  BEN_BILIRIM_QUESTION_TIME_OPTIONS,
  BEN_BILIRIM_TOTAL_LETTER_OPTIONS,
  BEN_BILIRIM_DEFAULT_TOTAL_LETTERS,
  BEN_BILIRIM_DEFAULT_QUESTION_TIME,
} from '../constants/benBilirim';

export default function RoomSetupModal({ gameMode, onClose, onCreateRoom, busy = false, coins = 0 }) {
  useLanguage();
  const [formData, setFormData] = useState({
    totalQuestions: 10,
    questionTimeSeconds: gameMode === GAME_MODE.SPEEDRUN ? 60 : gameMode === GAME_MODE.BEN_BILIRIM ? BEN_BILIRIM_DEFAULT_QUESTION_TIME : 15,
    entryFee: 0,
    aiEnabled: false,
    riskTurnBased: false,
    category: 'genel',
    difficulty: 1,
    isPublic: false,
    totalLetters: BEN_BILIRIM_DEFAULT_TOTAL_LETTERS,
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    // Ensure all numeric values are properly cast to integers
    const payload = {
      game_mode: gameMode,
      entryFee: Number(formData.entryFee),
      aiEnabled: formData.aiEnabled,
      riskTurnBased: formData.riskTurnBased,
      totalQuestions: parseInt(formData.totalQuestions, 10),
      questionTimeSeconds: parseInt(formData.questionTimeSeconds, 10),
      category: formData.category,
      difficulty: parseInt(formData.difficulty, 10),
      isPublic: Boolean(formData.isPublic),
      totalLetters: parseInt(formData.totalLetters, 10),
    };

    if (busy) return;
    onCreateRoom(payload);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isBenBilirim = gameMode === GAME_MODE.BEN_BILIRIM;
  const isSpeedrun = gameMode === GAME_MODE.SPEEDRUN;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label={t("Oda ayarları", "Room settings")} className="bg-slate-900 rounded-2xl border border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center">
          <h2 className="text-xl font-bold">
            {gameMode === GAME_MODE.RISK ? t("Risk Zinciri Oda Kur", "Create Risk Chain Room") : isBenBilirim ? t("Ben Bilirim Oda Kur", "Create Word Arena Room") : isSpeedrun ? t("Zamana Karşı Oda Kur", "Create Speedrun Room") : t("Klasik Oda Kur", "Create Classic Room")}
          </h2>
          <button aria-label={t("Kapat", "Close")} disabled={busy} onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {isBenBilirim && <p className="text-sm text-slate-300">{t('Ortak soru ve cevap dilini oda kurulduktan sonra lobide Türkçe veya İngilizce olarak seçebilirsin. Bu seçim herkes için geçerlidir; kişisel arayüz dilini değiştirmez.', 'After creating the room, choose Turkish or English as the shared question and answer language in the lobby. This applies to everyone, without changing personal interface languages.')}</p>}
          {/* Soru Sayısı (Ben Bilirim için gizli, harf sayısına göre otomatik) */}
          {!isBenBilirim && (
            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                <Users size={16} className="text-indigo-400" /> {t("Soru Sayısı", "Question Count")} </label>
              <select
                value={formData.totalQuestions}
                onChange={(e) => handleChange('totalQuestions', parseInt(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
              >
                {QUESTION_COUNT_OPTIONS.map(count => (
                  <option key={count} value={count}>{count} {t("Soru", "Question")}</option>
                ))}
              </select>
            </div>
          )}

          {/* Süre (Klasik ve Speedrun için) */}
          {!isBenBilirim && gameMode !== GAME_MODE.RISK && (
            <div>
              <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                <Clock size={16} className="text-indigo-400" />
                {isSpeedrun ? t("Toplam Oyun Süresi (Saniye)", "Total Game Time (Seconds)") : t("Soru Başına Süre (Saniye)", "Time per Question (Seconds)")}
              </label>
              <select
                value={formData.questionTimeSeconds}
                onChange={(e) => handleChange('questionTimeSeconds', parseInt(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
              >
                {isSpeedrun ? (
                  TOTAL_GAME_TIME_OPTIONS.map(seconds => (
                    <option key={seconds} value={seconds}>{Math.floor(seconds / 60)} {t("Dakika", "Minutes")}</option>
                  ))
                ) : (
                  QUESTION_TIME_OPTIONS.map(seconds => (
                    <option key={seconds} value={seconds}>{seconds} {t("Saniye", "Seconds")}</option>
                  ))
                )}
              </select>
            </div>
          )}

          {gameMode === GAME_MODE.RISK && <fieldset className="rounded-2xl border border-neonYellow p-4 space-y-3"><legend className="text-neonYellow font-bold">{t("Oynanış biçimi", "Play style")}</legend><label className="block"><input type="radio" name="risk-flow" checked={!formData.riskTurnBased} onChange={() => handleChange('riskTurnBased',false)} /> {t("Herkes aynı anda", "Everyone at once")}</label><label className="block"><input type="radio" name="risk-flow" checked={formData.riskTurnBased} onChange={() => handleChange('riskTurnBased',true)} /> {t("Sırayla çöz · Canlı izle", "Take turns · Watch live")}</label><p className="text-xs text-slate-400">{t("Her soruda bir oyuncu riskini seçip yanıtlar. Diğerleri aynı ekranı ve hamleleri canlı izler; sıra koltuk sırasıyla ilerler.", "One player chooses a risk and answers each question. Others watch live; turns follow seat order.")}</p></fieldset>}
          {/* Kategori */}
          <div>
            <label className="block text-sm font-semibold mb-2">{t("Kategori", "Category")}</label>
            <select
              value={formData.category}
              onChange={(e) => handleChange('category', e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
            >
              {CATEGORY_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          {/* Zorluk (Klasik ve Speedrun için) */}
          {!isBenBilirim && (
            <div>
              <label className="block text-sm font-semibold mb-2">{t("Zorluk Seviyesi", "Difficulty")}</label>
              <select
                value={formData.difficulty}
                onChange={(e) => handleChange('difficulty', parseInt(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
              >
                <option value={1}>{t("Kolay", "Easy")}</option>
                <option value={2}>{t("Orta", "Medium")}</option>
                <option value={3}>{t("Zor", "Hard")}</option>
              </select>
            </div>
          )}

          {/* Ben Bilirim Özel Seçenekleri */}
          {isBenBilirim && (
            <>
              <div>
                <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                  <Clock size={16} className="text-indigo-400" /> {t("Soru Başına Süre (Saniye)", "Time per Question (Seconds)")} </label>
                <select
                  value={formData.questionTimeSeconds}
                  onChange={(e) => handleChange('questionTimeSeconds', parseInt(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
                >
                  {BEN_BILIRIM_QUESTION_TIME_OPTIONS.map(seconds => (
                    <option key={seconds} value={seconds}>{seconds} {t("Saniye", "Seconds")}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                  <Users size={16} className="text-indigo-400" /> {t("Harf Sayısı (Soru Sayısı)", "Letter Count (Question Count)")} </label>
                <select
                  value={formData.totalLetters}
                  onChange={(e) => handleChange('totalLetters', parseInt(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
                >
                  {BEN_BILIRIM_TOTAL_LETTER_OPTIONS.map(count => (
                    <option key={count} value={count}>{count} {t("Harf / Soru", "Letters / Questions")}</option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">{t("Ben Bilirim modunda harf sayısı soru sayısına eşittir", "In Word Arena, the letter count equals the question count")}</p>
              </div>
            </>
          )}

          <div className="space-y-3 rounded-xl border border-neonYellow/40 p-4">
            <label className="flex items-center gap-2 font-bold text-neonYellow">
              <input type="checkbox" checked={formData.entryFee > 0} onChange={e => handleChange('entryFee', e.target.checked ? 100 : 0)} /> {t("Büyük Rest / Bahisli Maç", "High Stakes / Wager Match")} </label>
            {formData.entryFee > 0 && <label className="block text-sm">{t("Giriş ücreti (Coin)", "Entry fee (Coins)")} <input aria-label={t("Giriş ücreti", "Entry fee")} type="number" min="10" max="10000" step="10" value={formData.entryFee} onChange={e => handleChange('entryFee', Number(e.target.value))} className="mt-2 w-full rounded-lg bg-black p-3" />
            </label>}
            <p className="text-xs text-slate-300">{t("Kasanın %90’ı kazanana, %10’u sistemden silinir. Eşitlikte ödül paylaşılır. Beklerken ayrılırsanız giriş ücreti iade edilir.", "90% of the pool goes to the winner and 10% is removed. Ties share the prize. Leaving while waiting refunds your entry fee.")}</p>
          </div>
          <label className="block rounded-xl border border-neonPink/40 p-4 text-sm">
            <input type="checkbox" checked={formData.aiEnabled} onChange={e => handleChange('aiEnabled', e.target.checked)} className="mr-2" /> {t("Özel Yapay Zeka Soruları (Maliyet: 1000 Coin)", "Custom AI Questions (Cost: 1000 Coins)")} </label>
          <p className="text-sm text-neonYellow">{t("Toplam:", "Total:")} {formData.entryFee + (formData.aiEnabled ? 1000 : 0)} {t("Coin · Bakiye:", "Coins · Balance:")} {coins}</p>
          {/* Gizlilik */}
          <div>
            <label className="block text-sm font-semibold mb-2">{t("Oda Gizliliği", "Room Privacy")}</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleChange('isPublic', true)}
                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                  formData.isPublic
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                    : 'border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <Unlock size={24} />
                <span className="text-sm font-semibold">{t("Herkese Açık", "Public")}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChange('isPublic', false)}
                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                  !formData.isPublic
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                    : 'border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                <Lock size={24} />
                <span className="text-sm font-semibold">{t("Sadece Kodla", "Code Only")}</span>
              </button>
            </div>
          </div>

          <button
            disabled={busy || formData.entryFee + (formData.aiEnabled ? 1000 : 0) > coins}
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl transition-colors"
          >
            {busy ? t("Oda hazırlanıyor…", "Preparing room…") : t("Oda Kur", "Create room")}
          </button>
        </form>
      </div>
    </div>
  );
}
