import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchInsights } from 'akilvoltasi-match-insights'

function row(category, correct, wrong, finished_at = '2026-10-02T14:00:00Z') {
  return Object.freeze({
    category, correct_count: correct, wrong_count: wrong,
    finished_at, won: false, xp_earned: 0
  })
}

test('no attempts and zero accuracy have different meanings', () => {
  assert.deepEqual(matchInsights([]), {
    ordered: [], wins: 0, xp: 0, accuracy: null, strongest: null
  })
  const result = matchInsights([row('History', 0, 5)])
  assert.equal(result.accuracy, 0)
  assert.deepEqual(result.strongest, { category: 'History', accuracy: 0, answered: 5 })
})

test('four perfect answers do not displace an eligible category', () => {
  const result = matchInsights([row('Music', 4, 0), row('Art', 3, 2)])
  assert.equal(result.strongest.category, 'Art')
  assert.equal(result.accuracy, 78)
})

test('rank raw accuracy before rounding to a display percentage', () => {
  const result = matchInsights([row('A', 80, 20), row('B', 41, 10)])
  assert.deepEqual(result.strongest, { category: 'B', answered: 51, accuracy: 80 })
})

test('break ties by answer count, then by name', () => {
  const rows = [row('Art', 3, 2), row('Music', 6, 4), row('History', 6, 4)]
  assert.equal(matchInsights(rows).strongest.category, 'History')
  assert.equal(matchInsights(rows.reverse()).strongest.category, 'History')
})

test('sort by instant, preserving tied rows and frozen inputs', () => {
  const first = row('A', 1, 1, '2026-10-02T16:00:00+03:00')
  const second = row('B', 2, 1, '2026-10-02T14:00:00Z')
  const third = row('C', 0, 1, '2026-10-02T13:00:00Z')
  const rows = Object.freeze([first, second, third])
  assert.deepEqual(matchInsights(rows).ordered, [second, first, third])
})

test('arbitrary category names stay separate', () => {
  const rows = [row('__proto__', 5, 0), row('constructor', 1, 5)]
  assert.equal(matchInsights(rows).strongest.category, '__proto__')
})
