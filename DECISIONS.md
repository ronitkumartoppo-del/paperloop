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
