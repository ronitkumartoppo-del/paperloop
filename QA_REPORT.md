# QA report (cloud audit, 2026-12-10)

Scope: everything that can run in a cloud session. Real AI apps, Telegram, posting sites, news sites, laptop folders
and Windows are blocked here and listed as BLOCKED. Details: `TEST_MATRIX.md`, `BUG_REPORT.md`,
`SECURITY_REPORT.md`, `PERFORMANCE_REPORT.md`.

## Results

| Check | Result |
|---|---|
| Type check | 0 errors |
| Unit tests | 189 / 189 pass |
| Server tests (stand-in AI apps, fake Telegram) | edge 25/25, team ALL OK, vote ALL PASS |
| Production build | pass |
| Screens | 28 desktop + 18 phone, 0 errors, 0 sideways scroll |
| Journeys | Studio, Workspaces, Planning board, Competitors + Factory, Themes, Looks, Image hand-off, Flow editor, Gate, Health & backup, Meeting, Voting: all pass |
| Keyboard, zoom 200% | pass |
| Bugs found | 11 + 1 observation |
| Bugs fixed | 9 |
| Open | white-on-coral contrast (owner's look), unused-code npm advisories |

Five journey scripts first failed because they were written when Ask was the opening screen; Studio is now. They were
pointed at the right tab and rerun. Those were script problems, not app bugs.

## What changed in the app
- Phone in the browser now needs the secret link from Connect → "Phone in the browser". This laptop never needs it.
- The grok.com extension script is off unless `VITE_GROK_EXTENSIONS=1`.
- Owner votes are locked so a double tap counts once.
- Article reader blocks one more kind of local address.
- Two input labels, grey text contrast in Studio and Peach.
- `npm test` = Paperloop tests; `npm run test:server` = server tests with stand-ins; `npm run test:template` = old template tests.

## Commits
Local only (the audit rules say no push): "Safer saving…" (pushed earlier), "Lock Paperloop to this laptop…",
"Fix double owner vote…", plus these reports.
