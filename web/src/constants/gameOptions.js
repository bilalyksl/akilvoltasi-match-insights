import { t } from '../lib/i18n';
export const QUESTION_TIME_OPTIONS = [10, 15, 20, 30];

export const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20, 27];

export const TOTAL_GAME_TIME_OPTIONS = [60, 90, 120, 180, 240];

export const GAME_MODE = {
  CLASSIC: 'classic',
  RISK: 'risk_zinciri',
  SPEEDRUN: 'speedrun',
  BEN_BILIRIM: 'ben_bilirim',
};

export const GAME_MODE_OPTIONS = [
  { value: GAME_MODE.RISK, get label() { return t("Risk Zinciri", "Risk Chain"); }, get description() { return t("Önce risk seç · Doğru/yanlış karar ver", "Choose your risk · Decide true or false"); } },
  {
    value: GAME_MODE.CLASSIC,
    get label() { return t("Klasik Mod", "Classic Mode"); },
    get description() { return t("Soru başına süre · Host ilerletir", "Timed questions · Host advances"); },
  },
  {
    value: GAME_MODE.SPEEDRUN,
    get label() { return t("Zamana Karşı", "Against the Clock"); },
    get description() { return t("Toplam süre · Herkes kendi hızında", "Shared time limit · Play at your own pace"); },
  },
  {
    value: GAME_MODE.BEN_BILIRIM,
    get label() { return t("Ben Bilirim", "I Know It"); },
    get description() { return t("Harf tablosu · Buzzer · Kelime tahmini", "Letter board · Buzzer · Guess the word"); },
  },
];

export const CATEGORY_OPTIONS = [
  { value: 'genel', get label() { return t("Genel Kültür", "General Knowledge"); } },
  { value: 'bilim', get label() { return t("Bilim", "Science"); } },
  { value: 'tarih', get label() { return t("Tarih", "History"); } },
  { value: 'spor', get label() { return t("Spor", "Sports"); } },
  { value: 'populer', get label() { return t("Popüler Kültür", "Pop Culture"); } },
  { value: 'kalem', get label() { return t("Kalem", "Pens & Pencils"); } },
];

export const LOBBY_CODE_LENGTH = 6;

export const SPECTATOR_GRID_SIZE = 4;

/** Kategori slug — veritabanı ile birebir (küçük harf) */
export function normalizeCategory(category) {
  return String(category ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR');
}

export function getCategoryLabel(category) {
  const slug = normalizeCategory(category);
  return CATEGORY_OPTIONS.find((o) => o.value === slug)?.label ?? category;
}
