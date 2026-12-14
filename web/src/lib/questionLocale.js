import currentPrompts from './currentQuestionPrompts.json' with { type: 'json' };
import legacyPrompts from './legacyQuestionPrompts.json' with { type: 'json' };
import terms from './questionTerms.json' with { type: 'json' };

// Display-only vocabulary. Never include answer keys, correct indices or a mapping
// from a word-game question to its hidden answer in this client bundle.
const vocabulary = new Map(Object.entries(terms).map(([tr,en]) => [tr.toLocaleLowerCase('tr-TR'),en]));
export function localizeQuestionTerm(text, language = 'tr', questionText = '') {
  if (typeof text !== 'string' || language !== 'en') return text;
  if (text.toLocaleLowerCase('tr-TR') === 'söğüt') return /ağaç|tree|ahşap|wood/i.test(questionText) ? 'Willow' : text;
  if (/yönetmeni|yazarı|bestelemiştir|ressamın|geliştiricileri|directed|Who wrote|Who composed|Who painted/.test(questionText)) return text;
  return vocabulary.get(text.toLocaleLowerCase('tr-TR')) ?? text;
}
export function localizeQuestionText(text, language = 'tr') {
  if (typeof text !== 'string' || language !== 'en') return text;
  if (currentPrompts[text]) return currentPrompts[text];
  if (legacyPrompts[text]) return legacyPrompts[text];
  let match;
  if ((match = /^“(.+)” adlı (?:romanının|öyküsünün) yazarı kimdir\?$/.exec(text))) return `Who wrote “${match[1]}”?`;
  if ((match = /^“(.+)” tarafından geliştirilen video oyunu hangisidir\?$/.exec(text))) return `Which video game was developed by “${match[1]}”?`;
  if ((match = /^“(.+)” filminin yönetmeni kimdir\?$/.exec(text))) return `Who directed the film “${match[1]}”?`;
  if ((match = /^“(.+)” adlı eserin yazarı kimdir\?$/.exec(text))) return `Who wrote “${match[1]}”?`;
  if ((match = /^“(.+)” adlı eserin müziğini kim bestelemiştir\?$/.exec(text))) return `Who composed the music for “${match[1]}”?`;
  if ((match = /^“(.+)” adlı tablo hangi ressamın eseridir\?$/.exec(text))) return `Who painted “${match[1]}”?`;
  if ((match = /^(.+) için bilinen doğum yeri neresidir\?$/.exec(text))) return `Where was ${match[1]} born?`;
  if ((match = /^(.+) devletinin başkenti hangi şehirdir\?$/.exec(text))) return `What is the capital of ${localizeQuestionTerm(match[1], language)}?`;
  if ((match = /^Kimyasal simgesi (.+) olan elementin adı nedir\?$/.exec(text))) return `Which chemical element has the symbol ${match[1]}?`;
  if ((match = /^(.+) hangi Nobel ödülünü kazanmıştır\?$/.exec(text))) return `Which Nobel Prize did ${match[1]} win?`;
  if ((match = /^“(.+)” maddesinin kimyasal formülü nedir\?$/.exec(text))) return `What is the chemical formula of “${localizeQuestionTerm(match[1], language)}”?`;
  if ((match = /^(.+) nerede doğmuştur\?$/.exec(text))) return `Where was ${match[1]} born?`;
  if ((match = /^“(.+)” tasarımında imzası bulunan mimarlardan biri kimdir\?$/.exec(text))) return `Which architect contributed to the design of “${match[1]}”?`;
  if ((match = /^“(.+)” hangi ülkede yer alır\?$/.exec(text))) return `In which country is “${match[1]}” located?`;
  if ((match = /^(.+), hangi çalışma alanıyla tanınır\?$/.exec(text))) return `In which field is ${match[1]} known?`;
  if ((match = /^(.+), hangi spor dalıyla tanınır\?$/.exec(text))) return `Which sport is ${match[1]} known for?`;
  if ((match = /^“(.+)” adlı video oyununun geliştiricileri arasında hangisi yer alır\?$/.exec(text))) return `Which company developed the video game “${match[1]}”?`;
  if ((match = /^“(.+)” adlı yazılımın geliştiricileri arasında hangisi yer alır\?$/.exec(text))) return `Who is among the developers of the software “${match[1]}”?`;
  if ((match = /^“(.+)” hangi savaş veya askerî harekâtın parçasıdır\?$/.exec(text))) return `Which war or military campaign included “${match[1]}”?`;
  return text;
}
export function localizeQuestion(question, language = 'tr') {
  if (!question || language !== 'en') return question;
  const wordQuestion = !!question.letter || (Array.isArray(question.options) && question.options.length === 1);
  return { ...question,
    question_text: localizeQuestionText(question.question_text, language),
    ...(typeof question.text === 'string' ? {text: localizeQuestionText(question.text, language)} : {}),
    // The server grades Turkish spelling/letters. Preserve the canonical word,
    // and never manufacture options for a redacted server response.
    ...(Array.isArray(question.options) && !wordQuestion ? {options: question.options.map(option => localizeQuestionTerm(option, language, question.question_text ?? question.text))} : {}),
    ...(typeof question.candidate === 'string' ? {candidate: localizeQuestionTerm(question.candidate, language, question.question_text ?? question.text)} : {}),
  };
}
export function hasEnglishQuestion(text) {
  return typeof text === 'string' && localizeQuestionText(text, 'en') !== text;
}
