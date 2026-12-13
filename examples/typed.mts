import { matchInsights, type QuizMatch } from 'akilvoltasi-match-insights'

const history = [{
  roundId: 'round-1',
  category: 'Science',
  correct_count: 4,
  wrong_count: 1,
  xp_earned: 100,
  won: true,
  finished_at: '2026-10-02T14:00:00Z'
}] as const satisfies readonly (QuizMatch & { roundId: string })[]

const summary = matchInsights(history)
const latestId: string | undefined = summary.ordered[0]?.roundId
console.log(latestId, summary.strongest?.category)
