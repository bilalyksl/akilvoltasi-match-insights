/** J ve Ğ hariç 27 harf (Ben Bilirim soru havuzu) */
export const BEN_BILIRIM_LETTERS = [
  'A',
  'B',
  'C',
  'Ç',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'İ',
  'K',
  'L',
  'M',
  'N',
  'O',
  'Ö',
  'P',
  'R',
  'S',
  'Ş',
  'T',
  'U',
  'Ü',
  'V',
  'Y',
  'Z',
];

export const BEN_BILIRIM_LETTER_COUNT = BEN_BILIRIM_LETTERS.length;

export const BEN_BILIRIM_TOTAL_LETTER_OPTIONS = [
  5,
  10,
  15,
  20,
  27, // 27 letters (excluding J and Ğ)
];

export const BEN_BILIRIM_DEFAULT_TOTAL_LETTERS = 10;

export const BEN_BILIRIM_DEFAULT_ANSWER_SECONDS = 60;

export const BEN_BILIRIM_QUESTION_TIME_OPTIONS = [30, 45, 60, 90];

export const BEN_BILIRIM_DEFAULT_QUESTION_TIME = 60;

/** Ben Bilirim soru bankası varsayılan zorluk (Orta) */
export const BEN_BILIRIM_DEFAULT_DIFFICULTY = 3;

export const BEN_BILIRIM_BUZZER_ANSWER_SECONDS = 15;

/** Harf Al sonrası kelimede kalması gereken minimum kapalı harf sayısı */
export const BEN_BILIRIM_MIN_HIDDEN_LETTERS = 2;

/** Harf → varsayılan puan (soru bankasında yoksa) */
export const BEN_BILIRIM_DEFAULT_POINTS = {
  A: 100,
  B: 200,
  C: 300,
  Ç: 400,
  D: 500,
  E: 600,
  F: 700,
  G: 800,
  H: 1000,
  I: 1100,
  İ: 1200,
  K: 1300,
  L: 1400,
  M: 1500,
  N: 1600,
  O: 1700,
  Ö: 1800,
  P: 1900,
  R: 2000,
  S: 2100,
  Ş: 2200,
  T: 2300,
  U: 2400,
  Ü: 2500,
  V: 2600,
  Y: 2700,
  Z: 2800,
};
