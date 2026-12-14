# AkılVoltası Match Insights

[Play AkılVoltası](https://akilvoltasi.vercel.app/) · [Web client and playable demo](web/) · [Türkçe](README.tr.md) · [Example](examples/summary.mjs) · [TypeScript](examples/typed.mts)

Calculate a player's quiz accuracy, win count, total XP and strongest category from completed matches. The module runs locally in a browser or Node.js and has no runtime dependencies.

This is a standalone extraction of the match-history calculation from AkılVoltası, a Turkish multiplayer quiz game. It includes synthetic examples and tests. The [web folder](web/) contains a standalone playable demo and client source. Player data and production services remain private.

## Run locally

With Node.js 24 or later, clone the repository and run these commands from its root.

```sh
npm test
npm run example
```

## Use in your project

```sh
npm install github:bilalyksl/akilvoltasi-match-insights
```

```js
import { matchInsights } from 'akilvoltasi-match-insights'

const { accuracy, strongest } = matchInsights([
  { category: 'Science', correct_count: 4, wrong_count: 1,
    won: true, xp_earned: 100, finished_at: '2026-09-10T12:00:00Z' },
  { category: 'History', correct_count: 1, wrong_count: 1,
    won: false, xp_earned: 0, finished_at: '2026-09-11T12:00:00Z' }
])

console.log(accuracy)  // 71
console.log(strongest) // { category: 'Science', accuracy: 80, answered: 5 }
```

Five correct answers out of seven give 71% overall. The two History answers count toward the total. Only Science has the five answers needed to qualify for strongest category.

## Data and results

Pass completed matches for one player. Use ISO timestamps with a time zone, consistent category names, nonnegative integer answer counts, boolean wins and numeric XP. Validate incoming data before calling the function. Each row counts once, including duplicates.

| Field | Meaning |
| --- | --- |
| `ordered` | New array, latest match first. Original row objects and extra fields are preserved. |
| `wins` | Count of rows with `won` set to true. |
| `xp` | Sum of recorded XP. |
| `accuracy` | Rounded whole percentage across all answers. Returns `null` for no answers and 0 for all wrong. |
| `strongest` | Category, accuracy and answer count, or `null` if no category qualifies. |

Categories combine all game modes. The highest unrounded fraction wins. Ties favor more answers and then the category name in the runtime's default locale. Use the same locale when comparing tied results across environments.

## Contributing

To report a calculation error, provide a minimal example using fictional rows, the expected output and the observed output. Include a regression test with changes to ranking or aggregation.

[MIT license](LICENSE)
