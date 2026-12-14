import explanations from './learningExplanations.json' with { type: 'json' };
import { localizeQuestion } from './questionLocale.js';

export function localizeLearningQuestion(question, language) {
  if (!question || language !== 'en') return question;
  return { ...localizeQuestion(question, language), explanation: explanations[question.explanation] ?? question.explanation };
}
