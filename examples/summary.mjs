import { matchInsights } from '../index.js'

const matches = [
  { category: 'Bilim', correct_count: 4, wrong_count: 1,
    won: true, xp_earned: 100, finished_at: '2026-09-10T12:00:00Z' },
  { category: 'Tarih', correct_count: 1, wrong_count: 1,
    won: false, xp_earned: 0, finished_at: '2026-09-11T12:00:00Z' }
]

console.log(matchInsights(matches))
