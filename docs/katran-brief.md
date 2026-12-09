# Katran brief (owner's source of truth, saved 2026-12-09)

The owner's full "Personal Katran" brief, condensed without dropping requirements. Katran
(katran.solodac.com) is the reference product. Paperloop is where it gets built (no second app).

## Goal

A personal AI content factory: **research today, prepare everything today, make tomorrow**, and learn from our own
results. Target: **20+ quality-checked short videos per production day**, each **under 60 seconds**, mostly faceless,
for Shorts, Reels, Facebook, TikTok and Pinterest. That is a target to prove by testing, not a promise.
Zero extra spending: existing subscriptions, free API tiers, open-source tools.

## Working rules (from the owner)

- Investigate before saying no. Check real repos (code, licence, upkeep, cost), prefer reuse, prefer free.
- Never assume a free API is unlimited, or that a consumer subscription includes API use.
- Separate facts, assumptions and open questions. Plain language. One problem at a time.
- Don't change the today/tomorrow workflow without discussing why.

## Day 1 (research + full preparation)

Competitors, trends, comments, pain points, fact checks, topics, angles, scripts, three hooks, storyboard,
visual instructions, assets or image prompts, voice text + pronunciation, captions, music/SFX, template, size/length.
Every video gets a complete **production package**.

## Day 2 (execution only)

Voice → assets → template → captions from the real audio → music/SFX → render MP4 → automatic checks → save.
The execution side never researches or rewrites. Missing asset or instruction → flag that one job, don't improvise.
Research and execution queues run side by side.

## Competitors

- Start with **10 accounts** (the owner picks the niche and the accounts). Check **twice a day**, at times fitted to
  each creator's own posting habit. All schedules in **IST**; keep the platform's original timestamps.
- Per account: handle, URL, name, platform, niche, followers, posting frequency and times, typical length and results,
  style, history, video links.
- Instagram numbers wanted: views, likes, comments, shares/sends, saves, date/time, length, caption, hashtags, audio, URL.
  Reposts not needed. Saves and shares can show on the Reel itself (owner's screenshot: 57,400 likes, 283 comments,
  1,599 reposts, 2,046 shares, 2,975 saves). Record what is genuinely visible and allowed; unknown stays unknown.
- Facebook, YouTube (Data API; own channel: Analytics API), TikTok (Creative Center), X, Pinterest: record what each
  shows. Flexible data: metric, value, platform, source URL, time seen, time published, how seen (page/API/manual).
- Respect each platform's rules: logged-in browsing is not permission for unattended bulk scraping. No cookie or
  token tricks, no private endpoints.

## Scoring

- **Outlier** = video views ÷ the creator's median views. **Engagement** (Instagram) = (likes + comments + shares + saves)
  ÷ views × 100; other platforms use what they show; missing values are never zero. **Speed** = view change ÷ hours
  between looks.
- Patterns by weekday, hour, topic, length, style, outlier, and comparable age.
- Video checklist (20 points): hook, curiosity gap, pain point, story, progression, relevance, pace, variety, scene
  changes, zooms/transitions, voice, music/SFX, captions, text animation, density, retention, payoff, CTA, length,
  presentation. Keep performance evidence separate from AI opinion.

## Comments

Find praise, questions, complaints, arguments, emotions, personal stories, pain points, misconceptions, requests.
Mostly-positive "this is useful" comments are a strong signal. Keep the original comments next to any AI conclusion.

## Trends (beyond Instagram)

Google Trends, TikTok Creative Center, Pinterest Trends, Reddit, X, Bluesky (Jetstream), GDELT, YouTube Data API.
Favour topics that show up independently on several sources (cross-posts count once).

## Originality

Study what worked; never copy. Many angles per topic (emotional, educational, controversial-if-true, story,
curiosity, problem/solution, facts, myth-busting, scenarios, pain points). Experiment, then double down on what works.

## Production package (lock conditions)

Identity, evidence, creative plan (3 hooks + final), script, CTA, originality, time-coded narration, storyboard,
visuals, asset links/paths/licences, image prompts, motion, transitions, music, SFX, captions, template.
Ready only when: research done, facts checked, script approved, storyboard complete, assets or their instructions
ready, voice + captions ready, template set, execution requirements written. Versions, never overwrite.

## Production, voice, assets, QC

- Editing styles: fast cuts, kinetic type, documentary, explainer, 3D motion, cinematic faceless, infographic, news,
  text-led emotional, animated charts. Reusable templates, never a new system per video.
- Voice → align → word timings → captions. Never guess caption timing when audio can give it.
- Asset library (Pixabay, Pexels, Openverse…) with source, licence, URL, path, keywords, size, length, limits, use
  history; no duplicate downloads.
- Checks: under 60 s, aspect + size, no missing media, no black frames, no broken audio/clipping/unwanted silence,
  captions right and inside safe areas, sync, ending, saved in the right folder. Creative checks too. Contact sheets.
  The checker is not the maker. A failed video goes back one step, not to the start.

## Agents, jobs, scheduling

- Agents only with a clear job, input, output, owned files, error handling and done-criteria. Parallel only for
  independent work. Measure time, tokens, calls, failures, quality.
- Job statuses: RESEARCHED → APPROVED → SCRIPT_READY → PACKAGE_LOCKED → ASSETS_READY → VOICE_READY → RENDERING →
  RENDERED → QC_FAILED / QC_PASSED → PUBLISHED → ANALYSED. Resume from the last finished step.
- Six-hour benchmark (execution only): videos received/started/completed/passed, times per step, failures, manual
  fixes, API use, CPU/RAM/GPU/disk.
- Own results (own Instagram, Facebook Page, YouTube): every allowed metric, compared at similar ages; a "what didn't
  work" list. Competitor and own data kept apart.
- One topic → many formats (Short, Reel, alternative hook, pin, carousel, thread, description…), no empty duplicates.

---

# Research findings (2026-12-08/09)

| Area | Finding | Use |
| --- | --- | --- |
| Images (ChatGPT plan) | Codex CLI, signed in with ChatGPT (Go includes Codex), makes images with `$imagegen` (gpt-image-2), counted in Codex limits; image turns use limits 3–5× faster; no published Go cap | Image worker #1 (laptop). Reference: ethanplusai/generate-image-skill (MIT) |
| Images (Google) | Antigravity agents can use Nano Banana Pro with the Google login. Gemini website blocks bots; the Gemini CLI image extension needs an API key | Worker #2 (test quota). Never drive the Gemini site with a bot |
| Images (free) | NVIDIA FLUX (have key); Cloudflare Workers AI FLUX: 10,000 free "neurons"/day | Backups |
| Grok | Image/video API is paid per use; SuperGrok doesn't include it | Manual hand-off only (video clips) |
| Cookie tools | e.g. gemini-webapi-mcp copies login cookies | Rejected (account risk, against rules) |
| Video | HyperFrames (HeyGen, Apache-2.0, ~97k★, Claude Code skills, captions/TTS/transitions) | Main renderer |
| | Remotion: free for orgs of 3 or fewer; nexu-io/html-video (Apache) | Backups |
| | zhuyansen/awesome-claude-video-skills: 180 repos, safety-graded | Look here before building |
| Voice | Kokoro (Apache); HeadTTS (MIT) runs Kokoro in Node **with word timestamps** | Voice + caption timing |
| | Piper: old repo archived, new one GPL; IndicF5: no licence file | Second choice / blocked until licence is clear |
| | whisper.cpp (MIT) | Caption check only |
| Instagram | Business Discovery API (free, needs own Professional account): competitors' views, likes, comments, shares; **not saves** | Main Instagram source + owner reads saves |
| Scheduling | Telegram Serverless is invite-only with unpublished limits; Telegram Bot API is free | Bot API for alerts; Cloudflare cron for light checks; laptop for heavy work |
| Brains | NVIDIA Nemotron 3 Ultra: free trial endpoint on the NVIDIA key (`nvidia/nemotron-3-ultra-550b-a55b`) | Long writing + reviewer (pending owner's lock) |
| | Amazon Ergo: text-only coding model, paid on Bedrock, no lasting free route | Skipped |
| Learn from (MIT) | mzu-2410z/yt-automation (Groq + Kokoro + FFmpeg), jnMetaCode/openshorts, itsPremkumar/Automated-Video-Generator, codelasak/openoutlier, lefttree/reddit-pain-points | Ideas only; don't install |
| Skip | n8n, Prefect, LiteLLM (Paperloop already does it), ScrapeIO (paid credits), Subtitle Edit (manual app), yumcut (archived, no clear licence) | — |

# Merge plan (owner: "use it in Paperloop and merge Katran features")

1. ✅ Cloud: this brief, 6 agent files (`.claude/agents/`), **Competitors** room, **Factory** room (package + lock +
   statuses + job sheet).
2. Laptop: Codex test image, HyperFrames + Kokoro test video, timed.
3. Producer + QC agents: 3 videos, then 20 (six-hour benchmark).
4. Live data: YouTube Data API, then Instagram Business Discovery.
5. Asset library; own-results learning loop; Telegram alerts; scheduled twice-daily checks.
