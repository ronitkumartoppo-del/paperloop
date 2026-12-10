# Paperloop stones

Paperloop is a personal content engine for YouTube, Pinterest, affiliate posts, blogs and social media.
The idea: one chat box (the gauntlet) picks from a fixed list of approved tools (the stones) and runs them.
New tools are only *suggested* by the app; a person reviews them before they are added.

## Locked and built

| Stone | What it does | Where |
| --- | --- | --- |
| [mozilla/readability](https://github.com/mozilla/readability) | Strips menus, ads and pop-ups from an article page, keeps the text, author and date | `src/lib/carousel/article.functions.ts` |
| [GDELT](https://www.gdeltproject.org/) (free service, no key) | Finds news coverage from the last 7 days for a headline | `src/lib/carousel/news.functions.ts` |
| [excalidraw/excalidraw](https://github.com/excalidraw/excalidraw) 0.18.1 (MIT) | Whiteboard per product (paste images, notes, arrows). Reviewed 2026-12-02: MIT, React 19 OK, maintained; loads only when a board opens. Credit shown under the board | `src/components/paperloop/whiteboard.tsx` |
| Google / YouTube / Amazon autocomplete + Reddit search (free, no key) | Live keyword research: what people actually type and ask | `src/lib/carousel/research.functions.ts` |
| Gemini (Google AI Studio) | Main brain: compares sources, builds the fact check, writes the posts | `src/lib/carousel/gemini.functions.ts` |

## AI engines (keys pasted on the Brief tab)

| Engine | Job | Notes |
| --- | --- | --- |
| Gemini (Google AI Studio) | Reading & planning, the only one for YouTube/video | Free tier: no web search grounding, no images |
| Groq | Posts, captions, keyword sharpening, live web search (gpt-oss browser search) | Fast; small per-minute token cap |
| NVIDIA NIM (build.nvidia.com) | Long writing, images (FLUX.1-schnell) | Free tier labelled prototyping/personal; check commercial use of images |

## Connections (built)

| Platform | How |
| --- | --- |
| Telegram | Bot token from @BotFather, bot added to the channel as admin |
| Bluesky | Handle + app password (never the real password) |
| Discord | Channel webhook link |

Slots waiting: YouTube + blog (Google login), Instagram / Facebook / Threads (Meta), Reddit. Needs approval:
Pinterest, TikTok. Paid: X. Write-only (you paste): WhatsApp, Snapchat.

## Locked, to install on the laptop

| Stone | Why |
| --- | --- |
| [rtk-ai/rtk](https://github.com/rtk-ai/rtk) | Cuts what Claude Code costs on the laptop by shortening noisy command output |
| [xai-org/grok-build](https://github.com/xai-org/grok-build) (`grok`) | Grok on the owner's subscription, no key. Read install.ps1 before running it |
| [openai/codex](https://github.com/openai/codex) (`codex`) | ChatGPT plan: writing + `$imagegen` images |
| [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli) (`gemini`) | Gemini Pro plan: long reading + Google research |

## Reviewed and used (data only, nothing installed or run)

| Repo | Licence | Used for |
| --- | --- | --- |
| [yang0/handraw-style](https://github.com/yang0/handraw-style) | MIT + attribution (credit shown in app) | 86 layout prompts (social cards, infographics, e-commerce) + 36 colour names → image prompts in JSON briefs. Style library skipped: many entries are named after living artists. |
| [Afzal7/json-prompter](https://github.com/Afzal7/json-prompter) | MIT | Idea only: field structure for image/video prompts (subject, style, composition, lighting). |
| harryvgiunta/prompt-to-json, MSG-Mutual-Support-to-Grow/JSON-Prompt-Generator | Apache-2.0 / MIT | Reviewed; nothing needed (Paperloop builds and validates its own JSON). |
| cliprise/awesome-ai-image-generator-prompts | no licence | Not copied. |
| nextlevelbuilder/ui-ux-pro-max-skill | MIT | Reviewed; for websites, not used in Paperloop yet. |

## Selected design repos (review before installing)

| Repo | Use |
| --- | --- |
| [yang0/handraw-style](https://github.com/yang0/handraw-style) | Main pick. Infographic and social-card layouts and colour palettes, to give Paperloop more slide styles |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Landing pages and websites for side projects. Not used for carousels |

## Planned

1. **The brain**: plain-text request → Gemini works out the plan (as JSON) → runs approved stones in order.
2. **YouTube summaries**: Gemini reads a video from its link.
3. **Multi-platform output**: one piece of research → carousel, Pinterest pin, thread, Reddit post, blog draft.
4. **Groq** (free key): Whisper transcripts as a fallback, and a backup model.
5. **yt-dlp** (laptop): captions or audio when a link alone isn't enough.
6. **exiftool** (laptop): writes SEO titles, tags and descriptions into local image files.

## Video factory candidates (Katran merge, researched 2026-12-08; review before installing)

| Stone | Licence | Use | Status |
| --- | --- | --- | --- |
| [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) | Apache-2.0 | HTML → MP4 renderer with captions/TTS, Claude Code skills | Main pick, test on laptop |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | Free for orgs of ≤3 | React video | Backup |
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) + [met4citizen/HeadTTS](https://github.com/met4citizen/HeadTTS) | Apache-2.0 / MIT | Voice + word timestamps for captions | Main pick |
| [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) | MIT | Caption check | Later |
| FFmpeg | LGPL/GPL | Checks (black/silence/loudness), joins | Laptop |
| Codex CLI (OpenAI) | official | Images on the owner's ChatGPT plan (`$imagegen`) | Image worker #1, built in ("ChatGPT auto") |
| Google Antigravity | official | Images (Nano Banana Pro) on the Google login | Image worker #2, job cards in `Jobs/Antigravity/` |
| Cloudflare Workers AI FLUX | free tier | Backup images | Later |
| Instagram Business Discovery, YouTube Data API | official, free | Competitor numbers | Laptop step |
| [xai-org/grok-build](https://github.com/xai-org/grok-build) (`grok` CLI) | Apache-2.0, official xAI | Grok on the owner's subscription (browser sign-in, no API key): `grok -p "…"` headless answers, web search, image/video tools, MCP. Windows binary | Locked 2026-12-09, built in (`src/lib/ai-apps/`). Light use only (xAI points heavy automation to API keys) |
| Gemini CLI (Google) | Apache-2.0, official | Gemini on the owner's Google login (Pro plan limits) | Locked 2026-12-09, built in |
| Nemotron 3 Ultra (NVIDIA key) | open model, free trial endpoint | Long writing / reviewer | Awaiting lock |

## Editing + sound-design skills (found 2026-12-09; to review before installing; skills guide Claude, they don't "train" it)

| Repo | Licence | Why it's on the list |
| --- | --- | --- |
| Shotcut + melt (MLT) | GPL | Editing desk: Claude writes the project file, melt renders it without opening the app; owner tweaks in Shotcut |
| [WyattBlue/auto-editor](https://github.com/WyattBlue/auto-editor) | Unlicense | Cuts silences/dead air automatically; exports Shotcut/Resolve timelines |
| [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills) | MIT | 56 motion-graphics skills (kinetic type, animation) |
| [Pranav-Conova/video-reverse-engineer](https://github.com/Pranav-Conova/video-reverse-engineer) | MIT | Breaks a viral edit into cuts, beats, zooms: feeds the Katran video checklist |
| [6missedcalls/video-editing-skill](https://github.com/6missedcalls/video-editing-skill) | MIT | Trim, jump cuts, caption styles |
| [vargHQ/skills](https://github.com/vargHQ/skills) | MIT | 83 short-video skills (ads, product videos) |
| [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | AGPL-3.0 | Big agent video system (700+ skills); mine it for ideas, probably too heavy to run |
| [zhuyansen/awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills) | list | 180 safety-graded video repos: check here first |
| FFmpeg filters (loudnorm, sidechaincompress, afade) + librosa/aubio beat detection | LGPL / ISC / GPL | Pro sound: -14 LUFS loudness, music ducks under the voice, cuts on the beat |

## 3D video candidates (found 2026-12-10; test LOCKED for the laptop; nothing installed yet)

Pinned to the exact commit read on 2026-12-10. Fork them on GitHub to keep a copy in the owner's account (one click each).

| Repo | Licence | Use | Commit read | Notes |
| --- | --- | --- | --- | --- |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | GPL-3.0 (MIT up to v2.3.4) | Claude drives real Blender: scenes, lights, cameras, simple animation | `7bb4106` | Sends an anonymous usage record by default: run with `DISABLE_TELEMETRY=true`, never tick "telemetry consent" (it would send prompts, screenshots and scene data) |
| [wrong-nebula/sculta](https://github.com/wrong-nebula/sculta) | GPL-3.0 | Clean 3D props (coin, padlock, server rack) as PNG / glb for Blender | `00e8244` | CAD only: no characters, animation or lights. Its setup tells agents to download and run a doc: read every step first |
| [arjun988/blender-skills](https://github.com/arjun988/blender-skills) | MIT | Blender workflows written for Claude Code | `904f095` | Skills guide Claude; read before adding |
| [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills) | MIT | More Blender skills + a small CLI | `6a3a46f` | Has an installer: read it first |
| [digitalsamba/agent-video-toolkit](https://github.com/digitalsamba/agent-video-toolkit) | MIT | Script → voice, music, clips → video | `ced15c0` | 143 MB; compare with HyperFrames before choosing |
| [Leonxlnx/earshot](https://github.com/Leonxlnx/earshot) | MIT (code; sounds it renders are yours) | "Ears" for Claude Code: makes sound effects from 922 designs in code, builds missing ones, listens to a file and reports timing/loudness. CLI, MCP server, Claude Code plugin; CPU only | `7a7f7c5` (2026-11-20) | Base install ~350 MB, listening models ~1.1 GB download. No telemetry found in the code. Install from GitHub only: the PyPI name `earshot` is someone else's |
| [ekcheungAI/foley-skill](https://github.com/ekcheungAI/foley-skill) | MIT | Claude Code skill: finds every moment needing a sound, downloads CC0 sounds from Openverse, places them with ffmpeg, re-checks with earshot until each cue is within 40 ms | `63afb7e` (2026-11-10) | Openverse: ~20 requests/min, 200/day anonymous; CC0 licence not guaranteed, check each source page (it lists them). Tested by its author on macOS only; ~$2 of Claude usage per 5 s clip |
| [Openverse API](https://api.openverse.org) (WordPress Foundation) | free service | Search free sounds and images, filter CC0 | n/a | No key needed for light use |

## Decided against

| Idea | Why not |
| --- | --- |
| Plain-text → JSON repos (json-prompter, prompt-to-json, JSON-Prompt-Generator) | Gemini already returns structured JSON in one call; an extra tool would do the same job twice |
| Automatically finding and running new GitHub repos | Unreviewed code could read local files and keys, and breaks often. The app suggests, a person approves |
| cliprise prompts, tandpfun/wardrobe | Fashion and product photo prompts; only worth revisiting for a fashion or product affiliate channel |
| OpenRouter, Cohere, Mistral, Cloudflare, NVIDIA, Z.ai | Gemini + Groq cover everything planned; the others have small free limits or add nothing |
| n8n, Prefect, LiteLLM | Paperloop's flows, job statuses and engine switching already cover them |
| ScrapeIO agent | Paid credits after 100 |
| Cookie-copying image tools (gemini-webapi-mcp, unofficial ChatGPT endpoints) | Copy login cookies; against the sites' rules, account risk |
| Amazon Ergo | Text-only coding model, paid; no lasting free route |
| progrok, askgrokmcp "free browser mode" | Reuse Grok's sign-in or drive the grok.com page from outside; not xAI-approved, account risk. Official `grok` CLI does it properly |
| Grok MCP servers with API keys (libraz, joemccann, merterbak) | Need a paid xAI API key; the official CLI uses the subscription instead |
| IndicF5 | No licence file; revisit if the licence is clarified |
| CapCut automation | No way to control it; banned in India since 2020; content terms. Manual use only, owner's choice |
| DaVinci Resolve (now) | Too heavy for 8 GB + MX150; outside control mostly paid. Revisit on the new PC (it imports timeline files) |
