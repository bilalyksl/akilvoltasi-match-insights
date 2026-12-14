import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
before(async () => {
  await db.exec(await readFile(new URL('./rules.sql', import.meta.url), 'utf8'))
})
after(async () => { await db.close() })

async function row(sql, params = []) {
  return (await db.query(sql, params)).rows[0]
}

test('display distinguishes dotted I while comparison folds it', async () => {
  assert.deepEqual(await row(`
    SELECT quiz_demo.display_word($1) AS display,
           quiz_demo.compare_word($1) AS comparison`, [' iıi ']),
  { display: 'İIİ', comparison: 'III' })
})

test('single uppercase letters only', async () => {
  for (const [letter, expected] of [['A', true], ['Q', true], ['a', false],
    ['AB', false], ['3', false], [null, false]]) {
    const { playable } = await row('SELECT quiz_demo.playable_letter($1) AS playable', [letter])
    assert.equal(playable, expected)
  }
})

test('hints reserve two characters and never go negative', async () => {
  for (const [word, expected] of [[null, 0], ['X', 0], ['XY', 0], ['XYZ', 1], ['İIİI', 2]]) {
    const { hints } = await row('SELECT quiz_demo.hint_limit($1) AS hints', [word])
    assert.equal(hints, expected)
  }
})

test('word score counts alphabetic characters only', async () => {
  const { points } = await row("SELECT quiz_demo.word_points('AB 9-C!') AS points")
  assert.equal(points, 300)
})

test('only the strongest active multiplier applies, end time excluded', async () => {
  await db.exec(`
    INSERT INTO quiz_demo.events (starts_at, ends_at, multiplier, active) VALUES
      ('2030-01-01T10:00Z', '2030-01-01T12:00Z', 1.5, true),
      ('2030-01-01T11:00Z', '2030-01-01T12:00Z', 2, true),
      ('2030-01-01T09:00Z', '2030-01-01T13:00Z', 4, false)`)
  for (const [hour, wins, expected] of [['09', 1, 150], ['10', 1, 225],
    ['11', 2, 600], ['11', 0, 0], ['12', 1, 150]]) {
    const { xp } = await row('SELECT quiz_demo.win_xp($1, 150, $2) AS xp', [wins, `2030-01-01T${hour}:00Z`])
    assert.equal(xp, expected)
  }
})

test('solo completion pays half once, with integer division', async () => {
  for (const [wasDone, done, member, correct, score, expected] of [
    [false, true, true, 1, 10, 112],
    [true, true, true, 1, 10, 0],
    [false, false, true, 1, 10, 0],
    [false, true, false, 1, 10, 0],
    [false, true, true, 0, 10, 0],
    [false, true, true, 1, 0, 0]
  ]) {
    const { xp } = await row('SELECT quiz_demo.solo_xp_delta($1,$2,$3,$4,$5,225) AS xp',
      [wasDone, done, member, correct, score])
    assert.equal(xp, expected)
  }
})
