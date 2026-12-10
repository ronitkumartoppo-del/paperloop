# Test matrix (cloud audit, 2026-12-10)

Every row was run in the cloud session. "Stand-in" means a fake AI app, fake Telegram or fake AI service answered
instead of the real one (the cloud blocks the real ones). BLOCKED rows wait for the owner's laptop.

## Build and code checks

| Feature | Test performed | Expected result | Actual result | Status |
|---|---|---|---|---|
| Type safety | `npx tsc --noEmit` | 0 errors | 0 errors | PASS |
| Unit tests | `npm test` (Paperloop's own tests) | all pass | 189 / 189 pass | PASS |
| Unit tests (before fix) | `npm test` as it was | all pass | 197 run, 16 failed (old template tests looking for removed files) | FAIL → fixed (BUG-05) |
| Server tests | `npm run test:server` (edge, team, vote with stand-in AI apps + fake Telegram) | all pass | edge 25/25, team ALL OK, vote ALL PASS | PASS |
| Lint | `npx eslint .` | no errors in Paperloop code | 1 error left, in unused template file `src/lib/app-data/client.server.ts`; 7 warnings | PASS (Paperloop) |
| Production build | `vite build` | builds | exit 0, about 9 s, 158 chunks, 9.7 MB static | PASS |
| Dependencies | `npm audit` | no critical/high in used code | 15 left (1 critical, 9 high): template login library + drawing-board chain | FAIL (open, BUG-11) |

## Saving and data safety (tests/edge-int.ts)

| Feature | Test performed | Expected result | Actual result | Status |
|---|---|---|---|---|
| Folder saving | Names like `../../x`, `/etc/x` | stay inside Paperloop folder | stayed inside | PASS |
| Folder saving | Save same name twice | second file gets new name | new name | PASS |
| Folder saving | 20 saves of one name at the same moment | 20 files | 20 files | PASS |
| Chat files | Append through a symlink | refused | refused | PASS |
| Chat files | 30 appends racing on a new file | header written once | once | PASS |
| Chat files | Day name `../../x` | ignored | ignored | PASS |
| Team chat | Empty message | refused | refused | PASS |
| Team chat | 100 KB message | cut to 8000 chars | cut | PASS |
| Team chat | Emoji, Hindi, Arabic, `<script>` text | saved as typed | saved | PASS |
| Team chat | Two messages at one table at once | answered in order | in order | PASS |
| Chat files | Damaged line in a .jsonl file | skipped, rest read | skipped | PASS |
| Team settings | Damaged team.json | copy kept aside, app goes on | kept aside | PASS |
| Team settings | 50 updates at once | all 50 land, file mode 600 | all land, 600 | PASS |
| Logins vault | 20 saves at once | all land, file mode 600 | all land, 600 | PASS |
| Logins vault | Damaged file | copy kept aside | kept aside | PASS |
| Logins vault | Public list | no secrets | no secrets | PASS |
| Ratings / skills | Bad rating, bad restore, bad approve | refused | refused | PASS |
| Voting | Two rounds started at once | second refused | refused | PASS |
| Voting | Owner votes twice at the same moment | only one counts | both counted, last won | FAIL → fixed (BUG-01), retest PASS |
| Voting | Bad label | refused | refused | PASS |
| AI apps | No AI app installed | friendly message, no crash | friendly message | PASS |

## Security

| Feature | Test performed | Expected result | Actual result | Status |
|---|---|---|---|---|
| Server functions | Call from another website (cross-site) | 403 | 403 | PASS |
| Server functions | Preflight from evil origin | no CORS allow | none | PASS |
| Dev server | Fake Host header (DNS rebinding) | 403 | 403 | PASS |
| Wi-Fi access | Another device on the Wi-Fi opens the app / calls a function | refused | 200 (worked) before fix | FAIL → fixed (BUG-02) |
| Wi-Fi access (after fix) | This laptop | 200 | 200 | PASS |
| Wi-Fi access (after fix) | Other device, no key / wrong key | 401 locked page | 401 | PASS |
| Wi-Fi access (after fix) | Other device with phone link | 302, HttpOnly cookie, key removed from address | as expected | PASS |
| Wi-Fi access (after fix) | Cookie + evil origin | 403 | 403 | PASS |
| Wi-Fi access (after fix) | "New link" | old phone locked out | 401 | PASS |
| Wi-Fi access (after fix) | Key file permissions | 600 | 600 | PASS |
| Article reader | 20 private / local addresses | all blocked | 19 blocked, `::ffff:7f00:1` got through | FAIL → fixed (BUG-04), retest PASS |
| Pages | Third-party scripts | none | grok.com script on every page | FAIL → fixed (BUG-03), retest: only Google Fonts |
| Code | `innerHTML`, `eval`, `new Function`, unsafe `_blank` | none | none | PASS |
| Repo + history | Search for key patterns (Google, Groq, NVIDIA, OpenAI, Telegram, Slack, GitHub) | none | none | PASS |
| Backup | Backup file contains keys? | no | no | PASS |

## Screens (Playwright, Chromium)

| Feature | Test performed | Expected result | Actual result | Status |
|---|---|---|---|---|
| All screens, desktop | Open 28 screens (8 sections, 12 workspaces, 8 rooms) | no errors, no sideways scroll | 0 errors, 0 overflow | PASS |
| All screens, phone (iPhone 13 emulation) | Open 18 screens | same | 0 errors, 0 overflow | PASS |
| Labels | Buttons, images, inputs without a name | none | 2 unnamed inputs on Ask | FAIL → fixed (BUG-07), retest PASS |
| Keyboard | Tab through the app | visible focus on every stop | 59 stops, all with focus ring; Enter works | PASS |
| Zoom | 200% zoom | no sideways scroll | 0 overflow | PASS |
| Contrast | Grey text on page (studio, peach) | 4.5 : 1 | 4.24 and 2.88 | FAIL → fixed (BUG-08): 5.3 and 5.4 |
| Contrast | White on coral buttons / tiles | 4.5 : 1 | 3.10 | FAIL (open, BUG-10) |
| Studio journey | Sentence → plan → steps → draft (stand-in AI), desktop + phone | steps complete, no errors | completed, 0 errors | PASS |
| Workspaces journey | Create in YouTube, title lab, library | 9 library rows | 9 rows, 0 errors | PASS |
| Planning board | Notes, strings, suggested dates | 5 scheduled | 5 scheduled, 0 errors | PASS |
| Competitors + Factory | Paste numbers, comments, AI reading, package, save job sheet | saved to Paperloop/Factory/ | saved, 0 errors | PASS |
| Themes | Switch all 10 themes | no errors | 0 errors | PASS |
| Colour combos | Pick combos + my colours | applied, saved | applied, 0 errors | PASS |
| Image hand-off | "Make in ChatGPT", pick download, save | saved at 1000x1500 in Images/Pinterest pin | saved, 0 errors (chatgpt.com itself blocked in cloud) | PASS |
| Flow editor | Gate/Rule flow run, save, reload | flow kept | kept, 0 errors | PASS |
| Gate box | Run with Gate | runs | runs | PASS |
| Health & backup | Self-test (stand-in), backup, restore | keys not in backup, restore keeps local key | as expected | PASS |
| Team meeting | Meeting chat + notes | no errors | 0 errors | PASS |
| Voting room | Desktop + phone | no errors | 0 errors | PASS |
| Phone chat panel (Team room) | Telegram pairing UI | shows chat | needs fake Telegram server running beside the app; not re-run (logic covered by team-int) | BLOCKED |
| Memory | 5 rounds × 28 screens | no runaway growth | 11 → 18.8 MB, ~0.5 MB per round | PASS (watch) |

## Waiting for the laptop

| Feature | Test performed | Expected result | Actual result | Status |
|---|---|---|---|---|
| Real Grok / Codex / Gemini apps | — | — | not installed in cloud | BLOCKED |
| Real Telegram bot | — | — | telegram.org blocked | BLOCKED |
| Bluesky / Discord posting | — | — | blocked | BLOCKED |
| News (GDELT), article reading, live research | — | — | blocked | BLOCKED |
| NVIDIA / Groq real calls | — | — | blocked, no keys | BLOCKED |
| Windows behaviour (folders, `.cmd` apps, stopping apps) | — | — | Linux cloud only | BLOCKED |
| Safari, Firefox, real phones, screen reader | — | — | only Chromium here | BLOCKED |
