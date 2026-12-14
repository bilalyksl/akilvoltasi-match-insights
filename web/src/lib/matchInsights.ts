import type { MatchRecord } from '../types/engagement';
export function matchInsights(matches: MatchRecord[]) {
  const ordered = [...matches].sort((a, b) => Date.parse(b.finished_at) - Date.parse(a.finished_at));
  const correct = ordered.reduce((sum, match) => sum + match.correct_count, 0);
  const answered = correct + ordered.reduce((sum, match) => sum + match.wrong_count, 0);
  const wins = ordered.filter(match => match.won).length;
  const categories = new Map<string, { correct: number; answered: number }>();
  for (const match of ordered) {
    const category = categories.get(match.category) ?? { correct: 0, answered: 0 };
    category.correct += match.correct_count;
    category.answered += match.correct_count + match.wrong_count;
    categories.set(match.category, category);
  }
  const strongest = [...categories.entries()].filter(([, value]) => value.answered >= 5)
    .sort((a, b) => b[1].correct / b[1].answered - a[1].correct / a[1].answered || b[1].answered - a[1].answered || a[0].localeCompare(b[0]))[0];
  return { ordered, wins, accuracy: answered ? Math.round(correct / answered * 100) : null,
    xp: ordered.reduce((sum, match) => sum + match.xp_earned, 0),
    strongest: strongest ? { category: strongest[0], accuracy: Math.round(strongest[1].correct / strongest[1].answered * 100), answered: strongest[1].answered } : null };
}
