

export const BEN_BILIRIM_ROUND_REVEAL_EVENT = 'round_reveal';

/**
 * @param {unknown} raw
 * @returns {{ questionId: string; outcome: string; winnerName: string | null; answer: string } | null}
 */
export function parseBenBilirimRoundReveal(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const questionId = raw.question_id ?? raw.questionId;
  const outcome = raw.outcome;
  const winnerName = raw.winner_name ?? raw.winnerName ?? null;
  const answer = raw.answer;
  if (!questionId || !answer || !outcome) return null;
  return {
    questionId: String(questionId),
    outcome: String(outcome),
    winnerName: winnerName != null ? String(winnerName) : null,
    answer: String(answer),
  };
}

export function getBenBilirimRoundRevealKey(reveal) {
  const parsed = parseBenBilirimRoundReveal(reveal);
  if (!parsed) return null;
  return `${parsed.questionId}:${parsed.outcome}:${parsed.winnerName ?? ''}:${parsed.answer}`;
}
