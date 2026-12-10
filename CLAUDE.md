# Paperloop: context for Claude

Read this first, then `STONES.md` (tool decisions) and `DECISIONS.md` (dated log). Keep both updated and committed.

## What this is

A **personal** content engine for the owner's side hustles: YouTube channel, Pinterest, affiliate marketing on
social media, blogs. Not a product for other people (no multi-user, billing or public sign-up work).

Goal: type a plain request in one chat box → the app works out a plan → runs approved tools ("stones") →
hands back finished posts for each platform (Instagram carousel, Pinterest pin, X thread, Reddit post, blog draft,
YouTube description).

## How the owner works

- Office PC: only cloud Claude Code sessions (no local files, no laptop tools).
- Evening laptop: local Claude Code. Laptop-only work: rtk install, yt-dlp, exiftool, reading local image folders
  to rewrite file names / tags / metadata for SEO.
- Prefers plain language, no jargon, simple examples. Decides one step at a time ("lock" = approved).
- Wants the approved-stones model: the app may *suggest* new repos; it never installs or runs unreviewed code.

## The rule book (all channels, owner-locked)

`docs/rulebook.md` is the owner's universal rule book: house rules, truth rules, story craft (film/TV masters),
the wisecracking anti-hero narrator persona (Deadpool's style, never the character), visuals (evidence, no filler),
sound (mood-matched), QC, handing work to other AIs, and channel cards (BLACKOUT GDP, CRAZYLEGAL4FUN, future ones).
Read it before writing scripts or asking any AI for assets. In code: `src/lib/carousel/rulebook.ts` (`CHANNELS`,
`writerRules`, `assetRules`, `rulebookLines`; tested) feeds it to the writer (Options `channel`, Ask "Channel rules"),
the video-package planner (Factory/Studio), and the "Rule book" panel in YouTube → Tools (copy writer / asset rules).
Keep the doc and `rulebook.ts` in step.

## Code map (only the parts that matter)

- `src/components/paperloop/desk.tsx`: main UI (tabs Studio, Dashboard (Home), Ask, Brief, Slides, Queue, Loop, Connect).
- Workspaces: `src/lib/carousel/workspaces.ts` (12 workspaces incl. Bluesky, Snapchat, Tumblr (`blueskyCheck`, `snapCheck`, `tumblrCheck`), output → workspace map, work log type + report,
  YouTube title score, Pinterest seasons + UTM, Amazon tag links, KDP 7-box keywords, X thread splitter, Reddit
  check, product stages + go/no-go scorecard; tested). UI: `workspace.tsx` (frame: Overview · Create · Tools ·
  Calendar · Library · Report; rooms Ideas / Planner / Library), `workspace-tools.tsx` (per-platform tools, poster
  maker, Products lifecycle board, Amazon KDP / Associates / Merch), `ws-ui.tsx`. AI tools go through
  `src/lib/carousel/tools.functions.ts` (`runTool`, named prompts). Everything made in Ask is filed to the work log
  (`desk.work`, 400 max) under its workspace. Reports = work done only (owner: no sales analytics). Account links
  stay on the Home dashboard, not in workspaces.
- Studio (default tab, owner-picked designs 3/6/10): `src/lib/carousel/studio.ts` (`parseRequest` sentence → request,
  `planFrom` → steps + who does each, `applyEdit` chat changes, `packagesFields` → Factory packages, `stepsFor` 9 plain
  steps, `homeNumbers`; tested) and `src/components/paperloop/studio.tsx` (Home · Talk · Steps, mic, phone preview).
- Team + table chats (owner-locked): `src/lib/team/team.ts` (8 members, 17 tables, `pickSpeakers`, `ownerLesson`, prompts,
  blind try-out judge, study parsing, team settings, phone commands; tested), `team.server.ts` (append-only chat docs in
  `Paperloop/Tables/<Table>/`, notebooks, `askMember` = member's AI app then keys, `tableTurn`, `runTryout`, `approveApp`,
  `study`, `dailyStudy`), `telegram.server.ts` (phone bot, pairing, long polling; `PAPERLOOP_TELEGRAM_API` for tests),
  `team.functions.ts`. UI: `table-chat.tsx` (workspace section "Team chat" + fold-out in rooms), `team-room.tsx` (Team
  room), `phone-card.tsx` (Connect tab).
- Self-improvement + voting + task loop: `improve.ts` (skills, feedback, scoreboard, Improver prompt, proposal checks,
  `parseRating`) + `improve.server.ts` (versions, `rate`, `improve` with keep-or-undo test, approve/reject/restore,
  `weeklyImprove`); `vote.ts` (rounds, blind ballots, tally, owner's final vote, lessons, board) + `vote.server.ts`
  (`startRound`, `ownerVote`, hands app/skill decisions on); `loop.ts` + `loop.server.ts` (task loop, "task:" prefix).
  Tests: `selfimprove.test.ts`. UI: `voting-room.tsx` (tab "vote"), `skills-panel.tsx` (Team room), 👍/👎 in `table-chat.tsx`.
- `src/components/paperloop/home.tsx`: Home dashboard (default tab): setup checklist, recent work, engines today,
  flows, Loop results, accounts. Reads browser data only until laptop folders exist.
- `src/components/paperloop/connections.tsx`: Connect tab + "Send to…" buttons on posts.
- `src/lib/connect/registry.ts`: every platform as a slot (status, setup steps, fields). New platform = new row.
- `src/lib/connect/connectors.server.ts`: platforms that can post today: Telegram, Bluesky, Discord.
- `src/lib/connect/vault.server.ts`: logins saved in `~/.paperloop/connections.json` (mode 600, or
  `$PAPERLOOP_HOME`). Several accounts per platform, each with a nickname. Secrets never sent to the browser.
- `src/components/paperloop/ask.tsx`: Ask tab. Recipes + 4 option cards (Sources → Fact check → Write → Outputs)
  with a cost hint; runs the steps directly from the dropdowns (no AI planning call). Shows posts, scripts and the
  video breakdown report.
- `src/lib/carousel/brain.ts`: pure logic: options, built-in recipes, cost hint, cleaning AI output (tested).
- `src/lib/carousel/keywords.ts`: keyword engine from `docs/keyword-research.md`: expand a seed by every angle,
  intent/type/score/cluster, best keywords per platform (variations lead with different keywords), KGR, forum links,
  `PLATFORM_SEO_RULES` sent to the writer. `applySharpen` merges the optional AI sharpen call.
- `src/lib/carousel/research.ts` + `research.functions.ts`: free live research (Google / YouTube / Amazon suggestions,
  Reddit questions; quick or deep a–z), slow polite fetches, per-source report; merged into keywords via `addLive`.
  Shown as "Live research" in the keyword card. Paid sources are listed as optional later slots. Laptop only (cloud
  blocks these sites). `selftest.functions.ts` + `system-card.tsx`: Home "Health & backup" (self-test, backup without
  keys, restore).
- Team meeting (product stage 4 "Meeting", between Decide and Build): `src/lib/carousel/meeting.ts` (members, makers list,
  prompts, notes merge, notes/build-plan markdown; tested), `meeting.functions.ts` (`meetingTurn`: one team round on the
  write engine, then the Critic tests any sample on the reading engine and may fix it; Gemini sees the board picture),
  `src/components/paperloop/meeting.tsx` (chat + live Notetaker + samples; owner says "go" in plain words → notes,
  build-plan.md and board saved, then "Go to Build"). Any product kind: ready makers build it, otherwise the Builder writes a
  spec for Claude Code (build-plan.md). Whiteboard: `whiteboard.tsx` (Excalidraw, lazy, saves a new version each time).
- Rooms: "On the table" (was Ideas inbox: ideas discussed now, `IdeasRoom`) and "Planning board" (future ideas,
  `planning-board.tsx` + `src/lib/carousel/planboard.ts`, tested): cork board, sticky notes with pins, drag, red strings
  (`planLinks`), Someday corner, "Suggest when" (seasonal 45-day lead → same week as string-tied ideas → quietest of next
  8 weeks), accepted dates become scheduled work items in Planner/Calendar; → On the table / → Product / → Ask.
  Store: `plans`, `planLinks`. "Save copy to laptop" → Paperloop/Planning board/.
- Laptop folder: `src/lib/files/` (`paths.ts` pure + tested: safe names, time-stamped names, never overwrite;
  `folder.server.ts` writes only inside `$PAPERLOOP_FILES` or `~/Documents/Paperloop`; `files.functions.ts`: saveBoard,
  loadBoard, saveProductText). Layout: `Products/<name>/{board,meetings,build}/`.
- Katran merge (owner's brief: `docs/katran-brief.md`, research findings + merge plan inside): rooms "Competitors"
  (`competitors.tsx` + `src/lib/carousel/competitors.ts`, tested: accounts, pasted numbers → dated looks, outlier /
  engagement / views-per-hour, IST posting pattern + twice-daily check times, comment sorting; AI tool `commentRead`)
  and "Factory" (`factory.tsx` + `src/lib/carousel/package.ts`, tested: video production package, 8 lock checks, Lock
  = frozen version, job statuses RESEARCHED→…→ANALYSED, failed check goes back one step, tomorrow's batch, job sheet JSON
  for the laptop; AI tool `videoPackage`). Store: `competitors`, `cVideos`, `packages`. Sub-agents in `.claude/agents/`
  (researcher, analyst, writer, fact-checker, producer, qc-inspector).
- AI subscriptions as workers (no keys, laptop): `src/lib/ai-apps/apps.ts` (apps, who-does-what routes, `chooseApp`,
  safe commands, output cleaning, Codex image prompt, Antigravity job cards; tested), `run.server.ts` (finds `grok` /
  `codex` / `gemini`, runs them with the question on stdin or in a file, own folder per run under `Paperloop/AI apps/`,
  keys stripped, time limit), `apps.functions.ts`. UI: `ai-apps-panel.tsx` on the Connect tab. `runTool` runs on the apps
  first when the store's `toolsVia` is "apps" (`appsPayload`, `canRunTools`, `trackTool`). Claude Code skill:
  `.claude/skills/ai-apps/`.
- Music credit (owner-locked): `src/lib/carousel/music.ts` (NCS credit block, `withMusicCredit`, tested). Panel "Music credit (NCS)"
  in YouTube → Tools; store `music` (songs for the next video); `runJob` adds the credit to every YouTube description.
- `src/lib/carousel/brief.ts`: JSON creative brief per post per version + sized image prompt (handraw layouts/colours).
- `src/lib/carousel/seo.ts`: per-platform SEO score card. `src/lib/carousel/templates.ts`: default templates.
- `src/lib/prompts/handraw.ts`: 86 layouts + 36 colours adapted from yang0/handraw-style (MIT + attribution: keep the
  credit visible; it is shown in the JSON briefs drawer).
- `src/lib/carousel/workflow.ts`: the editable flowchart (boxes: built-in Keywords/Sources/Write/SEO, Rule, Custom
  AI step, Review & fix, Gate, Pause), editing helpers, warnings, 3 built-in flows. Tested.
- `src/lib/carousel/run.ts`: runs one job by walking the flow (rules apply below themselves; AI/Review/Gate-fix use
  `transformContent`; Pause asks the UI). `src/components/paperloop/pipeline.ts` just re-exports it.
- `src/components/paperloop/flow-editor.tsx`: card 05 Flow (⊕ add, on/off, move, remove, save / save as / delete).
- `src/components/paperloop/keyword-card.tsx`: card 00 (find / sharpen / per-platform picks / KGR + forum checks).
- `src/lib/carousel/brain.functions.ts`: optional "set cards from my sentence", YouTube summary, video breakdown,
  writing posts + video scripts (YouTube, Shorts/Reels, ad) following tone/style/length/language/affiliate.
- `src/lib/carousel/engines.ts`: three engines, each job (role) has its own: write → Groq, longWrite → NVIDIA NIM,
  keywords → Groq, understand → Gemini (editable). `generate()` tries the job's engine, then the others; video +
  Gemini search stay on Gemini. Also `nimImage` (FLUX.1-schnell, sizes in multiples of 64) and `groqWebSearch`
  (gpt-oss browser_search). Tested with fake services; real NVIDIA/Groq formats unverified until the owner's keys.
- Subscription hand-off for images (no API): `src/lib/files/handoff.ts` (sites, prompt, newest-download pick; tested),
  `inbox.functions.ts` (`checkDownloads` reads ~/Downloads, `saveImageFile` → Paperloop/Images/<platform>/). Buttons
  "Make in ChatGPT / Grok / Gemini" + "Pick file" on every image card in `images-panel.tsx`. Daily counter per app
  (store `handoffUse`, `handoffLimit` default 25; buttons show 3/25 and stop at the cap). Research hand-off: keyword card
  "Ask your AI apps" (copies `researchPrompt`, opens the app, paste answer → `parseResearchAnswer` → keywords via
  `addLive`, questions → On the table, trends listed).
- `src/lib/carousel/media.functions.ts`: makeImage (NVIDIA) + webNews (Groq live search, used when GDELT fails).
- `src/components/paperloop/engines-panel.tsx`: Groq + NVIDIA keys/models, "Who does what" table, 5-number meter.
- `src/components/paperloop/images-panel.tsx` + `compose-image.ts`: per-brief image cards. AI picture has NO text;
  Paperloop draws the headline at the exact platform size. "Draw design (free)" works without a key.
- `src/lib/carousel/gemini.functions.ts`: carousel writing + key test (uses engines.ts). Keys are pasted in the UI,
  kept in localStorage, sent to the server per request.
- `src/lib/carousel/article.functions.ts`: Readability article reader (blocks private addresses).
- `src/lib/carousel/news.functions.ts`: GDELT news search → up to 6 articles from different sites.
- `src/lib/carousel/prompt.ts`: carousel prompt; sources → facts list (agreed / single / conflict).
- `src/lib/carousel/{compose,draw,store,types,insights}.ts`: no-key drafter, canvas drawing, saved state.
- Everything else (auth, app-data, multiplayer, `__grok` PWA, scripts) is unused app-builder template code.

## Design system: 10 themes (picker in the sidebar and phone header; saved in the store as `theme`)

- List + switch helper: `src/lib/carousel/themes.ts` (`THEMES`, `applyTheme` fades colours on switch).
  Picker: `src/components/paperloop/theme-picker.tsx`.
- `src/styles.css`: Riso is the base (`:root` tokens, paper + ink, `.regmark`, `.press-key`, `.slot` + `.tape`).
  Every other theme shares one "modern" layer (`html:not([data-theme="riso"])`) driven by variables:
  `--radius-card`, `--card-bg/-border/-shadow/-blur`, `--display-*`, `--press-shadow`, `--side-*` (sidebar),
  `--page-art` (background), tile colours `--studio-yellow/-blue/-mint/-violet/-navy`, `--tile-blue-fg`.
  Themes: studio (navy + coral, default), peach (owner's 2nd reference, warm, system font), glass (frosted),
  midnight (black + lime), swiss (black/white/red, square), retro (70s, offset shadows, stripes), future (cyan HUD,
  cut corners, Orbitron), neon (synthwave glow, Audiowide), cyberpunk (acid yellow, glitch, hazard stripes, Chakra
  Petch), riso. Token names are historical: `cobalt` = the accent; tile text uses `--color-on-cobalt`.
- New theme = one CSS block of variables + one row in `THEMES`. Check contrast on the KPI tiles.
- Appearance panel (`appearance.tsx`, button in sidebar + phone header): theme + 28 colour combos from
  `src/lib/carousel/looks.ts` (`COMBOS`, `paletteVars`, `applyLook`; tested) that sit on top of ANY theme by setting inline
  CSS variables on <html> (accent, tiles, readable text colours `--tile-*-fg`, `--cobalt-ink` for small text on light
  themes). Options: gradient buttons (`--accent-grad`, `html[data-grad="on"]`), background wash (`--page-art`), Shuffle,
  "My colours" (two colour pickers). Saved in the store as `look`. `palettes.ts` is a different thing: slide-image colours.
- Home (`home.tsx`) works in every theme: KPI tiles, Activity chart (store `history`), setup donut, top performers,
  calendar, engine bars, recent work, flows, accounts card. Charts use recharts.
- Slide images keep Fraunces/Outfit (canvas export). Reduced motion respected.

## Commands

- `npm install`, `npm run dev` (port 8080), `npx tsc --noEmit`, `npm test`.
- Tests: `node --experimental-strip-types --test src/lib/carousel/*.test.ts src/lib/connect/*.test.ts`.
  Files imported by tests use relative imports with `.ts` endings (Node cannot resolve `@/`).
- Lint has two old issues (`gemini.functions.ts` useless escape, unused `slide` in desk.tsx); not ours to chase.

## Build plan (locked by owner, in order)

1. ✅ Groq backup + automatic switch + usage meter.
1b. ✅ Default templates per output; "All posts"/"All video"; keyword plate, per-platform keywords, versions,
   JSON briefs with image prompts, SEO check (cloud fallback for research: offline angles + optional AI sharpen).
1c. ✅ Three keys with jobs: NVIDIA NIM engine (text + FLUX images), Groq live-news fallback, images per brief.
1d. ✅ Editable flowchart (option A: vertical; option B React Flow canvas view later on the same data).
   Also delivers the locked Reviewer pass (Review & fix box, runs on the Reading & planning engine).
1e. ✅ Workspaces (frame + tools for all 9) + shared rooms. Still to come: KDP/products PDF builder (pdf-lib review),
   live marketplace research (laptop browser), slide editor.
2. (Started: boards, meeting notes and build plans already save there.) Save finished products to folders on the laptop (`~/Documents/Paperloop/...`, see DECISIONS.md). Never delete or
   overwrite; write only inside the base folder.
3. ✅ Home dashboard (cloud part). Still to add on the laptop: library from folders, batch progress.
4. Batch tab: homework sheet (Excel / CSV) → many jobs, paced for free limits, zip + results sheet.
5. KDP book as a 5th option plate (owner supplies images): interior PDF + cover PDF + preflight. Stone: pdf-lib
   (review first). Check sizes against KDP's official calculator.
5b. Laptop research browser (Playwright): live Google/YouTube/Pinterest/Amazon autocomplete + Reddit mining feeding
   `mergeCandidates`; image SEO writing into files with exiftool.
6. Claude Code as the brain: expose Paperloop's stones as tools Claude Code can call on the laptop (no API key).
6b. LOCKED, not built yet (Antigravity lessons): Interview-me cards before printing; Reviewer pass on a different
   engine with auto-fix (+ "Reviewer" row in Who does what); Batch runs jobs in parallel across the 3 engines with a
   live checklist; scheduled recipes + Telegram phone remote (laptop); mic button on the topic box.
7. Later: slide editor, handraw-style designs, Google/Meta analytics, posting schedule, node canvas.

## What the cloud can't do (waits for the owner's laptop)

Cloud sessions (owner's office PC) cannot:
- Reach most websites: news search (GDELT), article reading, semrush.com, Google search pages, Etsy and Amazon pages,
  Telegram / Bluesky / Discord posting. (The Gemini API is reachable.)
- Make real calls to NVIDIA and Groq. Gemini works from the cloud.
- Touch the owner's files: folder saving, reading image folders, writing tags into images.
- Run laptop tools: yt-dlp, exiftool, the research browser, Claude in Chrome.

So in the cloud: build + test with stand-ins; real checks happen on the laptop. Say clearly which is which.

## Known limits

- Cloud sessions block most of the internet: GDELT, news sites, Telegram, Bluesky and Discord can't be tested
  there, but the Gemini API is reachable, so a real key works in the cloud.
- Connections are saved on whichever computer runs Paperloop. In a cloud session they vanish with it; use the laptop.
- Fact check labels come from Gemini comparing articles: safer, not a guarantee.
- No slide editor yet. Data lives in browser localStorage only (30 projects max).
