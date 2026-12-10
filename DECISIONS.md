# Decisions log

Newest at the bottom. One line per decision, with the reason.

## 2026-11-30

- Audit done. Biggest gaps: no news collection, no slide editor, sources thrown away, private notes leaking into posts.
- **Locked mozilla/readability** to clean article pages. Built: paste a link → article text → Gemini writes from it.
- Fact-checking repos (Loki, factool, OpenFactCheck, ClaimeAI, IncarnaMind) **not now**: heavy Python, many AI
  calls per post. ClaimeAI (TypeScript) is the one to revisit.
- **Locked GDELT** (free news search, no key). Built: "Find coverage" → up to 6 articles from different sites →
  Gemini builds a facts list (agreed / one source / conflict) and writes slides only from it.
- Token-saving tools: **rtk locked for the laptop** (tonight). Others skipped: they save Claude Code cost, not
  Paperloop's.
- Scope set: personal tool for YouTube, Pinterest, affiliate, blogs. Laptop later: local image folders → SEO
  metadata.
- APIs: **Gemini (main) + Groq (Whisper transcripts, backup)**. Others skipped.
- Plain-text → JSON repos **rejected**: Gemini returns JSON itself.
- "Find and run the best repo automatically" **rejected**: unsafe. Approved list of stones instead; the app suggests,
  the owner approves.
- Design repos selected: **handraw-style** (main, slide styles) and **ui-ux-pro-max-skill** (websites only).
  Not installed yet; review first.
- Built **the brain**: Ask tab, one chat box → plan → runs stones (links, news search, YouTube summary) → carousel
  plus posts for Pinterest, X, Reddit, blog, YouTube.
- UI direction discussed (not locked): Apple-style liquid glass + Unreal/Blender-style node graph. Every stone and
  every platform (Insta, Pinterest, Reddit, X, Blog, YouTube) is a node; the Ask box can draw the graph, the owner
  can rewire it. Candidate node library: **React Flow / xyflow** (MIT). Keep text panels more solid for readability.
- Analytics "all in one" discussed (not locked). Order: YouTube + blog (Google, free) → Instagram (needs
  Business/Creator account + Facebook Page + Meta app) → Pinterest (app approval). Reddit: votes/comments only.
  X: analytics need a paid plan (~$200/mo), skip or log by hand. Account tokens must live on the server or laptop,
  never in browser storage.
- Liquid glass: reference only, later.
- Platforms reviewed. Can post + some analytics: Telegram (easiest, free bot; later a phone remote control),
  Facebook Page + Threads (same Meta setup as Instagram), Bluesky, LinkedIn (posting only), Discord, Tumblr.
  Needs approval: TikTok, Pinterest. No API for creators: WhatsApp (business-only, paid per message), Snapchat,
  Medium → Paperloop writes the text, owner pastes it.
- Pinterest fallback: (1) trial access may already cover own account; (2) **CSV export from Pinterest Analytics →
  import into Paperloop's template** (allowed, no approval; same for YouTube Studio, X, Meta Business Suite);
  (3) robot reading the logged-in dashboard **rejected**: breaks rules, risks the account.
- Direction: laptop-first. One **Connections** page; each platform is a slot with a status (connected / import CSV /
  write-only / needs setup). Tokens stay on the laptop. All analytics land in one dashboard. Proposed first build:
  Connections page + CSV import (Pinterest first). Awaiting owner go.
- CSV import for X and Pinterest **parked** by the owner.
- Accounts on different Gmails / logins: **every platform allows several accounts, each with a nickname**. Google
  shows its "choose an account" screen per connection; Meta tip: one Business account covers several pages.
- Built **Connections**: a Connect tab listing every platform as a slot with status and setup steps; working today:
  **Telegram, Bluesky (long posts become a thread), Discord** (no approval needed). Logins are checked before saving
  and stored in a private file on the laptop. Each Ask post gets "Send to <nickname>" buttons (asks to confirm).
- Owner idea (discussing, not locked): every step becomes a **node with dropdown options** instead of the AI
  guessing the plan: Sources (type, number of articles 0–6, days back, YouTube link), Fact check (strict / normal /
  off), Write (tone, style, length, language, affiliate), Platforms (tick boxes, send to account). Saves tokens;
  biggest saving is fewer articles / no sources. Plus **AIPRM-style recipes**: ready-made and owner-saved presets
  ("News explainer", "Affiliate roundup", "Video → posts"), later ranked by Loop analytics. Free-text box stays and
  fills the dropdowns. Proposed order: option cards + recipes first, real node canvas (React Flow) + liquid glass
  later.
- **Locked and built: option cards + recipes.** Ask tab now has 4 numbered cards with dropdowns: Sources (auto /
  news / none, 0–6 articles, 1–30 days), Fact check (strict / normal / off), Write (tone, style, length, language,
  affiliate), Outputs (tick boxes). Runs straight from the cards: no AI planning call. "Set the cards from my
  sentence" is optional. 7 built-in recipes + save your own. A cost hint shows calls and low / medium / high.
- **Video additions built:** YouTube video script, Shorts / Reels script, video ad script (3 hooks to test,
  disclosure), and a **video breakdown report** (hook + seconds + type, timed structure, tone, style, pacing,
  keywords with approximate counts, calls to action, techniques, what to reuse, weak spots). Works from the link,
  no download needed.
- Video download: laptop only via yt-dlp, and only own videos or ones the creator allows (YouTube rules).
- **Redesign: "Riso print shop".** Owner ran a "Purple Cow" redesign prompt with auto-picked style. Chosen
  because Paperloop is a press (paper in, posts out). Warm paper + ink + one fluoro orange accent; Instrument Serif +
  IBM Plex Mono/Sans; signature moment: the PRINT key that presses down and a print log that feeds out of a printer
  slot as perforated receipt tape and tears off when done. Logic untouched. Owner may swap the aesthetic by mood
  later (liquid glass still on the list).
- Owner idea (discussing, not locked): **batch mode / "homework sheet"**. Upload Excel / Google Sheets / CSV, one
  row per job (type, topic, links, recipe, tone, language, affiliate, how many). Downloadable template. New Batch tab
  previews jobs + estimated calls and time, runs the list with pacing for Gemini free-tier limits, retries failures,
  delivers one zip (folder per job + results sheet with done / failed). Proposed order: (1) batch for existing
  outputs, (2) KDP low-content pages drawn at print size (journals, planners, trackers), (3) posting schedule,
  (4) AI images for covers / art (needs an image model; may cost). Open question: what "KDP images" means to the owner.
- KDP clarified: **owner makes the images**; Paperloop assembles them into a KDP-ready book: interior PDF (trim size,
  bleed / no bleed, margins, order, page numbers, title page) + full-wrap cover PDF (back + spine + front, spine from
  page count and paper type) + preflight checks (resolution, 24-page minimum, spine text). Proposed stone: **pdf-lib**
  (MIT), review first. Verify all sizes against KDP's official calculator before building.
- AI keys: **Gemini + Groq share the work**; auto-switch on limit, batch can alternate. Groq = text only (no YouTube
  watching / breakdowns). Usage meter per key. Several Gemini keys across Google accounts to dodge limits **advised
  against** (likely breaks Google terms).
- Dashboard: none yet. Proposed **Home** tab: today, batch progress, engine usage, library, accounts, quick actions.
- Proposed order: (1) Groq backup + switch + meter, (2) save results to a library, (3) Home dashboard, (4) Batch tab,
  (5) Book tab (KDP). Awaiting owner lock.
- **Finished products saved to folders on the laptop.** Base folder default `~/Documents/Paperloop` (changeable),
  auto-created subfolders by type / platform / date + topic (Carousels, Posts/<platform>, Scripts/<kind>,
  Video breakdowns, Books (KDP), Batches/<sheet>, Inbox). Library + dashboard read from these folders. Rules: write
  only inside the base folder; KDP image folders the owner picks are read-only; never delete or overwrite (add
  " (2)"); "Open folder" buttons. Cloud sessions keep the zip download. Replaces "save results to a library" as step 2.
- **Locked: the 5-step build order**, plus: KDP book becomes an option plate (not a tab); Claude Code as the brain via
  Paperloop tools on the laptop (supported; subscription can't be used as a hidden API inside the web app).
- **Built step 1:** Groq key + model, "goes first" switch, automatic switch on limit/failure (video + web search stay on
  Gemini), engine named in the print log, daily usage meter. Tested with simulated limits.
- **Default templates for every output** (`src/lib/carousel/templates.ts`): 3-6 per type (e.g. blog: How-to, Listicle,
  Product roundup, X vs Y, Ultimate guide); first one is the default; a dropdown appears next to each ticked output.
- "Everything" recipe **rejected by owner** (it would add video scripts nobody asked for). You get exactly the
  platforms you name; "all / all of it / all platforms" = every POST type only; video scripts only when named.
  Outputs card has "All posts" and "All video" buttons. "insta" alone = carousel; "insta reel" = Shorts/Reels script.
- KDP does not have to be a node; it will come with its own templates (later, needs pdf-lib review + KDP sizes).
- Owner: choosing **which platforms** a job is for must be explicit (say it in the sentence, or pick it). Both already
  work; proposed next: make card 04 **platform-first** (Instagram, X, Pinterest, Reddit, Blog, YouTube, TikTok,
  Facebook, Threads, LinkedIn), each with what to make there (e.g. Instagram: carousel / reel script / caption;
  YouTube: title+description / long script / Shorts script) and its default template. Awaiting owner lock.
- **Keyword targeting (owner research saved in `docs/keyword-research.md`)** proposed as features, awaiting lock:
  (1) Keyword plate 00: seed → modifier matrix (free, offline) → AI tags intent / type / cluster → primary + 3-8
  secondary → template auto-matched to intent → KGR helper (allintitle link + score; no Google scraping);
  (2) every writer targets the keyword with per-platform rules (blog title/slug/meta/first 100 words/H2/AEO FAQ;
  scripts say it in first 15 s + title/description/tags/chapters; Pinterest keyword-first + alt);
  (3) SEO check score card per post; (4) matrix builder → Batch; (5) image SEO: AI writes filename, alt, title,
  caption, description, tags (cloud), laptop writes them into files with exiftool into Paperloop/Images (originals
  untouched). Limits: no free search-volume source (owner can type numbers; GSC later); live autocomplete
  (Google/YouTube/Pinterest/Amazon) and Reddit mining are laptop features via unofficial/free endpoints, slow pace.
- Keyword plate must produce **per-platform keyword sets** from one seed (e.g. "oven 2026"): Pinterest long search
  phrases in title/description/alt; Instagram keyword-first caption + 3-5 relevant hashtags; X topic words + 1-2
  hashtags; blog primary/secondary/H2/FAQ; YouTube spoken in first 15 s + title/tags/chapters.
- Research automation: **no custom extension needed.** (a) Paperloop robot browser via Playwright on the laptop for
  public research (autocomplete, SERP/competitor reading, Reddit, Pinterest search), slow pace, no Google heavy
  scraping; (b) **Claude in Chrome** (Anthropic's extension, install only) for logged-in research with the owner
  watching; (c) own "Send to Paperloop" extension = optional later. Never auto-login or auto-post via the browser.
- **Owner's target pipeline (topic → posts):** (1) RESEARCH: robot browser checks every angle on every platform
  (Google/YouTube/Pinterest/Amazon autocomplete, modifier matrix, Reddit questions, what ranks) → hundreds of
  keywords [laptop; cloud fallback = offline modifiers + AI]; (2) FILTER: dedupe, intent/type/cluster, score
  (long-tail, intent, weak SERP, niche fit) → best keywords per platform; (3) BRIEF: JSON creative brief per post
  (platform, primary/secondary keywords, hook, angle, template, tone, image prompt, alt, hashtags, variation n of N),
  viewable/editable before creating; (4) CREATE posts with real variety (each variation targets a different keyword
  of the cluster, different hook/template) + images: Paperloop-drawn designs (carousel, pin, quote card, thumbnail
  text) and paste-ready image prompts; built-in image AI later; (5) CHECK: SEO score, fact check, disclosure → save /
  send. Note: the "JSON prompt builder" here is an internal step, not the rejected third-party JSON converter repos.
- **Locked and built: keyword targeting.** Card 00 Keywords (free expansion by every research angle incl. pain points,
  formats, seasons/life events; optional 1-call AI sharpen; per-platform picks; KGR + allintitle + Reddit/Quora links),
  jobs always target keywords (automatic from the topic if the card is skipped), "Versions of each" 1-3 (each leads
  with a different keyword), editable JSON briefs with image prompts (layout + colour + exact platform size), SEO score
  card per post. Owner's 7 advanced methods mapped: pain-point ✅, format ✅, freshness ✅, AEO ✅, forum mining (links
  now, robot browser on laptop), matrix (Batch step), GSC stripping (with Google login).
- Prompt repos cloned for review (outside the project) and used as data with credit; see STONES.md.
- Owner's provider comparison (to verify at sign-up; limits change): Gemini free has **no Search grounding on Gemini 3+**
  and **no image generation**; **NVIDIA NIM** free = FLUX image generation + strong text/coding models, ~40 RPM, no
  daily cap, labelled prototyping/personal use (check commercial use of generated images); Groq gpt-oss has a built-in
  browser search; OpenRouter free 50/day (skip). Proposed (awaiting lock): add **NIM as a third engine** (images from
  the JSON briefs' prompts + text backup for long batches) and **Groq browser search as live-news fallback**; label the
  old "Gemini web search" toggle as unavailable on free keys (news already comes from GDELT + Readability).
  Remotion / video-by-code noted as a separate later idea.
- Owner: **3 keys, each with its own job (no OpenRouter).** Gemini = understanding (YouTube, breakdowns, long articles,
  multi-source fact check); Groq = fast writing (posts, threads, captions, short scripts, keyword sharpen) + live-news
  fallback search; NVIDIA NIM = images from JSON briefs + long writing (blog, YouTube scripts) + all-night batches.
  Each backs up the others for writing; video jobs wait for Gemini; images fall back to Paperloop's own designs.
  Editable "Who does what" table + 3-key usage meter on the Brief tab. One key alone still works. Awaiting lock.
- **Locked and built: three keys, each with its own job.** NVIDIA NIM added (text + FLUX images). "Who does what"
  table (defaults: posts → Groq, long writing → NVIDIA, keywords → Groq, reading/planning → Gemini; images NVIDIA,
  videos Gemini). Images: the AI picture is made WITHOUT text and Paperloop draws the headline (models misspell), at
  the exact platform size, with an SEO filename + alt text; "Draw design (free)" when no NVIDIA key. Groq browser
  search is the live-news fallback when GDELT finds nothing. Gemini web-search toggle labelled "paid keys only".
  Real NVIDIA/Groq calls follow their documented formats but are untested until the owner's keys.

## 2026-12-01

- Learned from Google Antigravity's update video (owner's summary, not watched): proposed for Paperloop (awaiting lock):
  (1) **Interview-me cards** (/grill-me idea): 3-5 free multiple-choice questions before printing (audience, goal,
  product/brand, call to action) → better first drafts, fewer regenerations; (2) **Reviewer pass** (independent
  fact-checker idea): a different engine checks sources, SEO rules, disclosure, platform limits and FIXES issues;
  adds a "Reviewer" row to Who does what (orchestrator idea); (3) **Batch runs jobs in parallel across the 3 engines**
  with a live checklist per job (swarm idea); (4) **Scheduled recipes + Telegram as phone remote** on the laptop
  (automations idea); (5) **mic button** on the topic box (voice idea, browser speech, free).
  Kept as rules: never add a "Turbo"-style post-without-asking mode; scheduled posting only with explicit opt-in.
  Mapped to existing plans: browser control → step 5b; MCP Apps → step 6; Chrome extension → optional; local files →
  step 2. Skipped: Gmail, side chats.
- Owner **locked (do not build yet)** the Antigravity lessons above; queued in CLAUDE.md as step 6b.
- Learned from Chase AI's "10 design repos" video (owner's summary): proposed for Paperloop (awaiting lock):
  (1) **Design jury** (/jury idea): free checks (phone readability, contrast, headline length, hierarchy, margins) +
  optional Gemini vision score 1-10; under 8 → auto-redesign with another layout/colour; (2) **Brand kit** (DESIGN.md
  idea, owner's OWN brand only, one per channel) applied to all slides, pins, thumbnails; (3) **Study a design**
  (Site Clone idea, learning not copying): reference pin/carousel → layout/hierarchy/colour breakdown → reusable
  template; (4) **Carousel → Reel** (Animate idea): animated vertical video from any carousel; needs ffmpeg on the
  laptop or a browser ffmpeg (new stone, review first). Impeccable / Taste Skill / Hallmark = Claude Code skills for
  the owner's blog / landing-page sites later (review first), not Paperloop features. Skipped: React Bits, 3D repos,
  cloning real sites (copyright). Lesson: tools need taste + references → brand kit + study + jury together.

## 2026-12-02

- Owner wants an **editable workflow (flowchart)**: the job flows through boxes; owner can insert boxes anywhere.
  Box types proposed: Rule (plain-English rule for every later step), Custom AI step (owner instruction reshaping
  content), Gate (if/then: e.g. SEO < 70 → rewrite, max 2 tries; no sources → stop), Pause for me (approval), Split by
  platform, and the existing built-in steps made movable (Keywords, Sources, Fact check, Write, Review, Images, SEO
  check, Save, Send). Drag to reorder, switch off, save named flows (replace recipes; Batch runs them). Safety boxes
  that can't be removed: affiliate disclosure, fact-check labels, ask-before-posting. Suggested build: (A) vertical
  flowchart with ⊕ between boxes first (phone-friendly, same engine), (B) React Flow canvas view later. Awaiting lock.
- **Locked option C, built part A: editable flowchart.** Card 05 Flow on the Ask tab: boxes top to bottom with ⊕
  between each; box types Rule, Custom AI step, Review & fix, Gate (SEO below N → fix up to 3 tries / stop / carry on;
  no sources → stop / carry on), Pause for me (Continue / Stop on the print tape); built-in steps movable and
  switchable (Write can't be removed). Built-in flows: Standard, Careful (review + SEO gate), Approve keywords first.
  Saved flows persist. Rewrites keep the same shape, can't drop a post, and keep safety rules (disclosure, fact
  labels, no invented facts). The Review & fix box delivers the locked "Reviewer pass" from 6b. Canvas view (B) later.
- **Built: Home dashboard** (default tab): greeting + counts, New job + quick links, "Ready to print?" setup checklist
  (3 keys, saved flow, account, first job, Loop results) with Fix links, Recent work, Engines today + who does what,
  Your flows (Use → loads the flow), What's working (Loop totals + advice), Accounts. Free "Draw design" images
  redesigned as typographic posters (label, centred headline, support line, footer with handle + platform CTA).
- Owner found the Riso dashboard too plain ("build something like this": Dribbble-style SaaS dashboards). Built the
  **Studio theme (now default)**: dark sidebar, soft canvas, white rounded cards, coral accent, Plus Jakarta Sans; and a
  real **dashboard Home**: 4 coloured KPI tiles, 14-day Activity chart (AI calls / jobs / images, new `history` in the
  store), setup donut, Top performers by saves, month calendar of posted/draft work, engine bars, recent work with
  search, flows, accounts promo card. Riso kept as a switchable theme.
- **Built: 10 switchable themes** for the owner's moods: Studio (1st reference), Peach (2nd reference, Apple-smooth),
  Glass, Midnight, Swiss, Retro, Future, Neon, Cyberpunk (original take on the genre, no game branding), Riso. Smooth
  colour fade when switching; swatch picker in the sidebar + compact picker in the phone header. Previews in
  preview/themes (all-themes.png).
- Proposed (owner discussing, not locked): **platform workspaces**. Home stays the command centre; each platform gets
  a workspace with Overview · Create (Ask pre-set: outputs, templates, flow, rules) · Calendar · Library · Analytics ·
  Settings (accounts, brand kit, defaults) + its own special tools: YouTube (title ideas scored, thumbnail maker,
  description/chapters/tags, long + Shorts script, competitor breakdown, upload checklist), Pinterest (5 designs per
  keyword, board planner, seasonal planner ~45 days ahead, link + UTM), Instagram (slide editor, Reels script + cover,
  9-grid preview, hashtag sets, DM script), X (thread builder, post bank, replies, counter), Facebook (page, group,
  Reels), Reddit (subreddit rules checker, self-promo warning), Blog (SEO editor, FAQ, internal links, affiliate table,
  WordPress/Markdown export), KDP (book builder, Amazon keywords/categories, title builder, description, preflight).
  "Repurpose" moves work between workspaces. Shared rooms: Ideas inbox, Planner, Library, Research, Brand kits.
  Suggested order: workspace frame + YouTube, Pinterest, Instagram → Blog, KDP → X, Facebook, Reddit → shared rooms.
- **Amazon is the parent workspace; KDP lives inside it** with Associates (affiliate roundups, link tracking) and Merch
  (print on demand, optional). One Amazon keyword search feeds all three.
- Proposed (awaiting lock): **Products workspace** for digital products (printables, planners, Notion/Canva templates,
  ebooks, prompt packs, spreadsheets, mini-courses, stock/presets) with the full lifecycle: Idea (from keywords, best
  posts, Reddit pain points) → Research (demand, competitor listings + prices, review complaints) → Decide (go/no-go
  scorecard 1-10: demand, competition, effort, price, fit) → Build (outline, content, PDF via the KDP engine, mockups,
  cover) → Review (checklist, AI reviewer, trademark/copyright WARNING not legal advice) → Test (fake-door pins/posts
  with waitlist, price test, title/thumbnail test, beta testers + feedback form) → Launch (Gumroad/Etsy/Payhip listing
  copy, product images, launch posts via Repurpose) → Learn (sales, conversion). Gumroad has an open API (a Gumroad
  connector is attached to Claude here); Etsy API needs approval; Payhip mostly manual. Tests show interest, not
  guaranteed sales.
- **Locked and built: workspaces.** Frame for YouTube, Pinterest, Instagram, X, Facebook, Reddit, Blog, Amazon (KDP /
  Associates / Merch) and Products: Overview · Create (pre-set outputs/templates, work filed here) · Tools · Calendar ·
  Library (search, filter, status, plan date, copy, export .md/.txt, delete) · Report (work done only: made, this
  week, scheduled, posted, avg SEO, per-day chart, by kind). Tools: YouTube title lab (10 AI titles scored),
  thumbnail maker, upload checklist; Pinterest 5 pins per keyword (free), season planner (45-day lead), board planner,
  UTM link builder; Instagram grid preview, hashtag sets, Reels and carousel covers; X thread splitter + post image;
  Facebook thread tool + group post check + image; Reddit removal check; Blog featured image + .md export; Amazon KDP
  listing + 7 backend keyword boxes, Associates tag links + roundup preset, Merch listing; Products 8-stage board with
  AI ideas, research (labelled estimate), go/no-go scorecard, outline, review checklist, test plan (fake-door posts
  → Pinterest library), listing. Shared rooms: Ideas inbox ("Make it →" opens Create with the idea), Planner (all
  workspaces), Library (everything + report). Owner: no sales analytics; reports show work done; account links stay on
  the main dashboard. Not yet: PDF builder (pdf-lib review), live marketplace research (laptop browser).
- Owner: Paperloop must be able to **build any digital product**, and before building there is a **team meeting**.
  Proposed (awaiting lock): new "Meeting" stage between Decide and Build on the Products board: AI team (Strategist,
  Buyer, Designer, Writer, Builder, Critic), ideally on different engines; round 1 views, round 2 responses; output
  = editable **Build Plan** (format, contents, page list, design, tool, effort, risks, price) the owner approves;
  minutes saved to notes. Builders per type: PDF printables / planners / journals / workbooks / KDP interiors and
  hyperlinked digital planners (pdf-lib), EPUB (EPUB tool), Excel/Sheets with formulas (e.g. ExcelJS), Notion
  templates (Notion connection), Canva templates (Canva connection), prompt packs, mini-courses (pptxgenjs + PDF),
  template packs (canvas + zip, possible now), wall art (needs an upscaler), presets/websites/apps (Claude Code on the
  laptop). Each new file type = one reviewed stone.
- Explained to owner: research = AI memory, not live (fix: laptop research browser, paste competitor links, Claude in
  Chrome; Etsy/Amazon block bots, light personal use only); work log lives in browser storage (cap, per browser and
  computer, wiped with site data; fix: folder saving + proposed Backup/Restore buttons, keys excluded); 55 checks test
  logic with fake AI, not real providers, websites or taste (proposed Self-test button on Home).
- Research via **tools first, browser last** (owner agrees tools beat self-browsing). Couldn't open the Semrush
  article from the cloud (host blocked); typical tools reviewed: Exploding Topics, Semrush/Ahrefs, Glimpse,
  AnswerThePublic, Treendly (useful but data access paid), Pinterest Trends + TikTok Creative Center (free sites, no
  public API → upload export/screenshot), YouTube suggestions + Data API, Reddit, Google Keyword Planner (free/approval).
  Proposed: "Research connections" slots: free APIs first, paid keys optional, exports/screenshots third, laptop
  browser last. Re-check the article's exact list on the laptop.
- Proposed (awaiting lock): **whiteboard** (paste images, sticky notes, arrows, per product/project) using
  **Excalidraw** (MIT, embeddable; stone to review; tldraw needs a paid licence, Figma can't be embedded for free);
  the team can see pasted images (Gemini vision). **Meeting as group chat**: max ~25 words per message, members reply
  to each other and to the owner with @mentions and react to board items, owner can jump in any time, different
  engines per member where possible, "Wrap up" → Build Plan for approval.

## 2026-12-02 (later): research connections

- Locked order for research: free tools first, paid keys optional, exports/screenshots third, laptop browser last.
- Built the free layer: Google, YouTube and Amazon autocomplete plus Reddit questions (no key, no browser). Searches go
  one at a time with a short pause and a plain "personal use" label. Results join the keyword list as "live" picks
  (scored a little higher than offline guesses); Reddit questions can be sent to Ideas with one click.
- Paid tools (Exploding Topics, Glimpse, Semrush / Ahrefs, AnswerThePublic) are listed as optional slots only.
- Tested with fake answers in the cloud; real results need the laptop (cloud blocks these sites).
- `npm test` also runs old template script tests that already failed before this work (16); our suite is 58/58.

## 2026-12-02 (evening): whiteboard + team meeting (locked and built)

- Boards live on the laptop: `~/Documents/Paperloop/Products/<product>/board/`, a new time-stamped file per save
  (never overwrite). Meeting notes → `meetings/`, build plan → `build/`.
- No plan form to approve: the owner talks in plain words; "go" starts the build.
- Meeting = short group chat (Strategist, Buyer, Designer, Writer, Builder, Critic; max 25 words), with live building
  (Builder posts real samples), live testing (Critic checks each sample on a different engine and fixes small things) and a
  live Notetaker (Decided / Still open / Your instructions / To do).
- ANY digital product, not only KDP: ready makers (text, images) build now; PDF, sheet, ebook, slides makers come after
  their reviews; anything without a maker gets a spec for Claude Code (build-plan.md) to build on the laptop. Never fake files.
- Next: pdf-lib review, then ExcelJS, EPUB, pptxgenjs; Claude Code link (plan item 6) picks up build-plan.md files.

## 2026-12-02 (late): Appearance colour combos

- Owner asked for 20+ colour combos and gradients usable in any theme (like Cyberpunk's acid yellow). Built 28 combos
  (own picks, inspired by common palette-site styles; no copied assets) + "My colours" + Shuffle, with gradient buttons
  and a soft background wash as switches. Themes keep fonts/shapes; combos change colours only.
- Readability is automatic: text colour on buttons/tiles is chosen per combo (tested for every combo, plain and gradient),
  and pale accents are darkened for small text on light themes.

## 2026-12-07: images with the owner's subscriptions (no API)

- Owner has ChatGPT / Grok / Gemini subscriptions, no image API. Locked option 1: Paperloop writes the prompt (no text in the
  picture, right shape), "Make in ChatGPT / Grok / Gemini" copies it and opens the site; the owner downloads the picture;
  Paperloop watches ~/Downloads (read-only, `$PAPERLOOP_DOWNLOADS`), crops it to the platform size, draws the headline and
  saves to Paperloop/Images/<platform>/ (never overwrite). "Pick file" works anywhere. No browser robots (against those
  sites' rules). Option 3 (free Gemini key image model) is the backup, not built yet.

## 2026-12-07: Planning board + "On the table"

- Ideas inbox renamed "On the table" (present: what we discuss now). New room "Planning board" (future): investigation-
  board look (cork, sticky notes, red pins, red strings pin to pin, START date stamps). Dates are suggested by simple rules
  (no AI call, free), the owner accepts/changes/skips. Accepted → Planner + Calendar.
- Locked, not built yet: optional "Let Claude click it" mode on the laptop (Claude in Chrome makes images in the owner's
  logged-in ChatGPT/Grok/Gemini, small batches while watching; off by default; those sites' rules discourage automation).

## 2026-12-07 (later): subscriptions for research + daily caps; "Let Claude click it" plan

- Daily cap 25 per app (ChatGPT / Grok / Gemini), counted in Paperloop; the app with most room left is highlighted.
- Research via the owner's AI apps: question out (fixed KEYWORDS / QUESTIONS / TRENDS format), answer pasted back in.
- "Let Claude click it" (laptop, to build there): no Paperloop extension; Claude in Chrome works in one Chrome window with
  Paperloop + ChatGPT + Gemini + Grok tabs. Honest pacing only (wait for each result, fixed pause, stop at the cap or any
  check page). Declined: making it imitate a human to get past the sites' bot checks.

## 2026-12-09: Katran features merged into Paperloop (cloud part)

- Owner's "Personal Katran" brief is now the source of truth for the video factory: `docs/katran-brief.md`
  (with research findings and the merge plan). Owner: "use it in Paperloop and merge Katran features", "do what you can"
  while the laptop is away.
- Built (cloud, tested with stand-ins): Competitors room (numbers pasted for now; outlier, engagement, views/hour,
  IST check times; comments sorted + AI reading that quotes real comments only) and Factory room (production package,
  Lock only when the 8 checks pass, frozen versions, job statuses, failed check goes back one step, tomorrow's batch,
  job sheet for the laptop). Six sub-agents written in `.claude/agents/` for the laptop.
- Images: official routes only. Codex CLI (ChatGPT plan) first, Antigravity second, FLUX backups; Grok stays a manual
  hand-off. No bots on the Gemini site, no cookie-copying tools.
- Video: HyperFrames main, Remotion backup; voice Kokoro/HeadTTS. All to be tested on the laptop before locking.
- Still waiting on the owner: niche + the 10 accounts, English/Hindi voice, first platform, Nemotron 3 Ultra lock.


## 2026-12-09: video making setup locked

- Locked by owner: HyperFrames makes the videos (Remotion for charts/data), Shotcut is the editing desk (Claude writes
  the project file, melt renders it; owner tweaks when wanted), FFmpeg for sound mix (music ducks under voice,
  -14 LUFS, SFX on cuts) and checks, beat detection for cuts. Editing/sound skills listed in STONES.md are reviewed
  before use. CapCut stays manual-only (no control, banned in India since 2020); DaVinci Resolve waits for the new PC.
- Next (discussing): a full "Video Studio" inside Paperloop covering every step from idea to results.

## 2026-12-09: AI subscriptions share the load (locked + built)

- Owner: "not the key, but ChatGPT, Antigravity, Gemini Pro, Grok". Locked: Paperloop and Claude Code talk to the owner's
  subscriptions through their **official** command-line tools on the laptop: Grok Build (`grok`, browser sign-in,
  no key), Codex (`codex`, ChatGPT sign-in), Gemini CLI (`gemini`, Google sign-in). Antigravity has no command line, so
  it gets job cards in `Paperloop/Jobs/Antigravity/` and Paperloop picks results up from `done/`.
- Built: `src/lib/ai-apps/` (pure helpers + tests, runner, server functions), Connect tab "Your AI apps" panel (check,
  install lines, test, who-does-what table, trends check), "Run AI tools on my apps first" switch (workspace tools,
  comment reading, video packages; keys are the backup), keyword card "Ask automatically", image cards "ChatGPT auto
  (Codex)" + "Antigravity job". Claude Code skill `.claude/skills/ai-apps/` for delegating directly.
- Safety: question on stdin or in a file (never in a shell line), each run in its own new folder under
  `Paperloop/AI apps/`, API keys stripped so the subscription is used, read-only for questions, no `--yolo`, time limits,
  shared daily cap (25 per app) with the copy-paste hand-off. Light use only; no overnight bulk runs.
- Rejected: progrok and askgrokmcp's browser mode (reuse Grok's login / drive grok.com from outside), Grok MCP servers
  that need paid keys.
- Tested in the cloud with stand-in programs only. Real check on the laptop: install, sign in, Test each, trends, one
  Codex image (is `$imagegen` on the plan?), one Antigravity job, which Grok plans can sign in, real daily limits.


## 2026-12-09: Studio (designs 3, 6, 10) locked + built

- Owner picked 3 of the 10 previews (`preview/studio/`): 3 step list + phone preview, 6 chat builds the plan,
  10 command-center home. Built as one new **Studio** tab, now the landing screen; old Home is renamed "Dashboard".
- Studio has three views: Home (type an idea, your videos with progress bars, tomorrow's batch, AI apps today,
  ready to post), Talk (type or mic; the plan builds itself with no AI call; change who does each step; Start makes
  Factory packages), Steps (9 plain steps, the owner only acts on yellow ones, live phone preview).
- Pure logic in `src/lib/carousel/studio.ts` (tested). Works on phone (checked at iPhone 13 size); Loop and Queue
  moved from the phone dock into Spaces to make room.
- Phone use: open Paperloop on the laptop's Wi-Fi address (`http://<laptop-ip>:8080`), add to home screen. (2026-12-10: now needs the secret link from Connect → Phone in the browser.)
  Away from home: Tailscale (stone, review first) or the locked Telegram phone remote. Each browser keeps its own
  data until laptop folders + sync exist.

## 2026-12-09: Team chat at every table + phone chat (locked + built)

- One team of 8 specialists (Researcher, Writer, SEO, Designer, Analyst, Fact-checker, Producer, Critic), the same at
  every table. Each table (General, 9 workspaces, On the table, Planning board, Competitors, Factory) has its OWN chat.
- AI apps are just tools. Try-out: every installed app does the member's test job, another app judges blind (A/B/C),
  the owner OKs or picks another; from then on that member uses it. Logged in the member's notebook.
- Learning: each member keeps a notebook (append-only). Owner feedback ("never…", "I don't like…") is written in
  automatically; Study / daily study adds lessons with source links. Tools found are only suggested ("Want it" =
  Claude Code reviews on the laptop); nothing installs itself. Open web only: no dark web (owner asked; declined for
  safety, nothing useful there), nothing pirated, no getting past logins.
- Chats saved as documents on the laptop, never overwritten: `Paperloop/Tables/<Table>/chat <day>.md` (+ `data/*.jsonl`
  to reload). Notebooks, try-outs, "New tools found.md" in `Tables/Team/`. Settings in `~/.paperloop/team.json`.
- Phone: own Telegram bot (token from @BotFather, saved in `~/.paperloop/telegram-bot.json`, mode 600). Paired to one
  account with a 6-digit code (10 min, 5 tries); everyone else and group chats ignored. Long polling from the laptop
  (no public address). Phone messages land in the same table chat files. Commands: /tables /table /team /tryout
  /approve /study /help.
- Tested with stand-in AI apps and a stand-in Telegram (cloud can't reach Telegram). Real test on the laptop.

## 2026-12-09: Bluesky + Snapchat added (locked + built)

- New workspaces and team tables: Bluesky (international affiliate offers, 300-character check, disclosure check;
  posting already works via Connect) and Snapchat (Spotlight/Stories for India, 1080×1920 cover maker, Spotlight check,
  paid-partnership label reminder; no official auto-posting, owner uploads from the phone).
- Earning notes (from research, re-check before relying on them): Bluesky allows affiliate links, pays nothing itself
  yet. Snapchat pays creators incl. India (Spotlight, Story ads) once eligible; Indian views pay less than US.

## 2026-12-09: Tumblr added (locked + built)

- Workspace + team table. Tumblr's guidelines ban blogs made mainly for affiliate marketing, deceptive links and mass
  automated posting, so `tumblrCheck` keeps link posts to about 1 in 5, disclosed, never link-only; tags required.
- Posting: Connect slot added ("later"): official Tumblr API, one post per owner tap. Needs a Tumblr app registered on
  the laptop; not built yet (cloud can't reach Tumblr to test).

## 2026-12-09: Self-improvement, keep-or-undo test, Voting table, task loop (locked + built)

- Pattern from Anthropic/Warp: each member has a SKILL (principles with the why; changes only with the owner's OK; every
  version kept in `Tables/Team/Skills/<Name> skill vN.md`, undo = old version saved as a new one) and a NOTEBOOK (memory).
  Study lessons are marked "to check" and only reach a skill through the Improver + OK.
- 👍/👎 (+ optional reason) on every member message, in the app and by replying on the phone. Stored in
  `Tables/Team/data/feedback.jsonl`; latest rating per message counts. Scoreboard = 👍 rate per week.
- Improver (button, /improve, or weekly when switched on): needs 3+ ratings since the last skill change, runs on a
  different app from the member's, proposes ONE small edit (sanity checks refuse big/empty/title-less edits).
- Keep-or-undo (owner's pick from self-improving-agent-skills): the proposal is run old vs new on the same job and voted
  blind by the team. Team clearly prefers the old skill → change dropped and remembered as rejected; the owner isn't
  bothered. Otherwise it waits on the Voting table and in the Team room.
- Voting table (new room): rounds "Who's best at it" (members compete; nobody scores their own), "Which AI app" (one
  member on EVERY installed app; winner waits for the owner's OK as its app), "Old vs new skill", "Skill check".
  Answers blind A/B/C, members vote alone, the owner votes last with a reason; names revealed after. Reasons go into
  notebooks. Scoreboard: wins, average score, "votes like you". Files: `Tables/Voting/` (append-only data + a .md per round).
  Phone: /vote, /vote apps writer, /vote quiz seo, /pick B because…
- Task loop: start a message with "task:" (or /task on the phone). Lead member works on its app → Critic checks on a
  different app (pass = 8/10+) → feedback back to the same app; max 3 rounds; failed twice → round 3 on another app;
  then to the owner. Every round saved in the table chat and rateable.
- Repos looked at (not installed): warpdotdev/oz-for-oss, EvoSkill, awesome-llm-apps self-improving-agent-skills,
  pskoett/self-improving-agent. Paperloop's own version fits the owner's setup (apps, no keys, owner approval).
- Tested with stand-in AI apps and a stand-in Telegram. Real test on the laptop.

## 2026-12-10: QA audit (cloud part)

- Device lock (`src/start.ts`, `src/lib/connect/lan.ts`): the laptop itself always gets in; any other device on the
  Wi-Fi needs the secret link from Connect → "Phone in the browser" once (cookie, 1 year, HttpOnly). "New link" locks
  out every device. Key in `~/.paperloop/lan-key.json` (mode 600). Server calls also keep TanStack's CSRF check
  (other websites refused) and Vite's host check (DNS rebinding refused). Replaces "open http://<laptop-ip>:8080".
- `npm test` = Paperloop's own tests; the leftover app-builder template tests moved to `npm run test:template`
  (they expect template files that Paperloop removed). Safe dependency updates applied (`npm audit fix`, no --force).
- Full findings: QA_REPORT.md, TEST_MATRIX.md, BUG_REPORT.md, SECURITY_REPORT.md, PERFORMANCE_REPORT.md.


## 2026-12-10: NCS music credit (locked)
- Owner uses NCS (ncs.io) for YouTube background music. Paperloop adds the NCS credit block to every YouTube description
  it writes (songs set in YouTube → Tools → Music credit). The song's own ncs.io page wording wins if different.
- Downloading songs into the YouTube folder waits for the laptop (cloud can't reach ncs.io or the laptop folders).

## 2026-12-10: Blackout GDP rule book (locked)
- `docs/blackout-gdp-rules.md`: assets on the laptop in Drive's folder layout, Drive = trackers only; unproven numbers
  said as approximate with a small side note (e.g. Adobe boxed price ~ $2,600); evidence only, no filler stock clips;
  story first (Reddit-story / sleep-history / slideshow style) with mood-matched sound. Read before commanding any AI.

## 2026-12-10: Universal rule book (locked, replaces the Blackout-only one)
- `docs/rulebook.md` merges Production Bible v2 + Script Skill v2 (both from Drive) + all asset/sound/visual locks +
  story craft from film and TV masters + the narrator persona: fourth-wall-breaking, sarcastic, situational anti-hero in
  Deadpool's style (never his name/lines), hitter lines, never at victims or bodies, never inside evidence.
- Paperloop feeds it: `rulebook.ts`, channel pick in Ask and YouTube → Tools → Rule book, video-package planner.
- Repos read for inspiration (not installed): robin3317/hessa-script (MIT), mrvsubstack/youtube-skills (MIT): hook map
  (restate by 0:10, loop by 0:18), no greeting, no staged rhythm, re-hook each section.

## 2026-12-10: Clean motion + sound craft, creators to study, 3D repos pinned
- Rule book Parts 5/6 gain the "expensive" short-form look (eased keyframes, kinetic text on the spoken word, UI cards,
  parallax on stills, motivated cuts, Shorts safe area) and pro sound (layers, whoosh/riser/hit, key-matched risers,
  J/L cuts, clean voice, ducking, -14 LUFS). Part 10 lists the owner's 40 creators to study: technique only, never copy.
  Fed to writers via `rulebook.ts`. Owner confirmed all creators are real; handles found by search added to Part 10.
- 3D repos (blender-mcp, sculta, two blender-skills, agent-video-toolkit) pinned in STONES.md at the commits read.
  The cloud session can't fork into the owner's GitHub (access is Paperloop only): owner forks with one click.
  blender-mcp sends an anonymous usage record by default: always run with DISABLE_TELEMETRY=true.

## 2026-12-10: 3D test (locked, laptop)
- Next laptop evening: read each setup step first, then install Blender (free) + blender-mcp with DISABLE_TELEMETRY=true
  (never tick telemetry consent), Sculta for props. Make one 10-second BLACKOUT GDP shot (e.g. padlock closing on a
  price tag) to see the real time cost before committing to 3D.
- Forks: GitHub's web page showed "Something went wrong" for every repo on 2026-12-10 (GitHub-side error; the repos
  still answer to git). Owner retries the Fork button later.

## 2026-12-10: Techniques from 42 creators (Gemini study)
- Gemini read the transcripts of 208 of their most popular videos (8 without speech not watched) and built a
  300-technique library; kept 292 in `docs/research/creator-techniques.json` (+ `.md` index). Owner rule: techniques
  only, so channel judging was stripped. T068 removed (gets around CapCut's paywall); 7 growth habits kept apart as
  unproven (re-uploads, unlisted indexing, DM funnels, playlist tricks). Raw batches stay in Drive (YOUTUBE / 00 Creator
  breakdowns).
- Rule book Part 10 = 22 technique rules + every creator's handle; `rulebook.ts` feeds the short form to writers.
- Limit: transcript-based, so shot lengths and cut rates were not measured; spoken settings are the creators' own.
