# Local quiz rules

These small SQL examples isolate word handling and XP calculations from AkılVoltası. They run in a fresh in-memory PostgreSQL database with fictional inputs. All objects belong to the `quiz_demo` schema.

With Node.js 24 and `@electric-sql/pglite` installed in the parent project, run this command from this directory.

```sh
node --test rules.test.mjs
```

The examples separate display and comparison of Turkish letters, calculate hint limits, and count alphabetic characters for word scoring. The database locale determines which characters match `[:alpha:]`. The XP tests pass in a fixed timestamp and example rate to show what happens when event windows overlap.

The solo function calculates the change for one update to the same run. The caller supplies the previous completion state. These examples contain no persistent player balances or match storage and provide no multiplayer backend.
