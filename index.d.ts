/** A single completed quiz for one player. Extra fields are preserved. */
export interface QuizMatch {
  /** ISO 8601 timestamp including a time zone. */
  finished_at: string
  category: string
  correct_count: number
  wrong_count: number
  won: boolean
  xp_earned: number
}

export interface MatchSummary<T extends QuizMatch = QuizMatch> {
  /** Newest first. Shares row references with the input. */
  ordered: T[]
  wins: number
  /** Whole percentage or null when no answers were recorded. */
  accuracy: number | null
  xp: number
  /** Only categories with at least five answers are eligible. */
  strongest: { category: string, accuracy: number, answered: number } | null
}

export function matchInsights<T extends QuizMatch>(matches: readonly T[]): MatchSummary<T>
