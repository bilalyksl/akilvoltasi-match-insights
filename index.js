// Keep the same category threshold as the AkılVoltası match history view.
const MIN_ANSWERS = 5

function percent(correct, answered) {
  return answered === 0 ? null : Math.round(correct / answered * 100)
}

function byStrength(a, b) {
  return b.correct / b.answered - a.correct / a.answered ||
    b.answered - a.answered ||
    a.category.localeCompare(b.category)
}

/** Summarize a single player's normalized quiz history. */
export function matchInsights(matches) {
  const ordered = [...matches].sort((a, b) =>
    Date.parse(b.finished_at) - Date.parse(a.finished_at)
  )
  const categories = new Map()
  let correct = 0
  let answered = 0
  let wins = 0
  let xp = 0

  for (const row of ordered) {
    const attempts = row.correct_count + row.wrong_count
    correct += row.correct_count
    answered += attempts
    xp += row.xp_earned
    if (row.won) wins++

    const group = categories.get(row.category) ??
      { category: row.category, correct: 0, answered: 0 }
    group.correct += row.correct_count
    group.answered += attempts
    categories.set(row.category, group)
  }

  // Rank by the unrounded fraction. Rounding first can create a false tie.
  const best = [...categories.values()]
    .filter(group => group.answered >= MIN_ANSWERS)
    .sort(byStrength)[0]

  return {
    ordered, wins, accuracy: percent(correct, answered), xp,
    strongest: best ? {
      category: best.category,
      accuracy: percent(best.correct, best.answered),
      answered: best.answered
    } : null
  }
}
