// Team meeting before every build: short group chat, live samples, running notes. Pure logic (tested).

export type MemberId = "strategist" | "buyer" | "designer" | "writer" | "builder" | "critic";
export const MEMBERS: { id: MemberId; name: string; job: string }[] = [
  { id: "strategist", name: "Strategist", job: "is it worth making, who it is for, the angle that stands out" },
  { id: "buyer", name: "Buyer", job: "speaks as the customer: would I pay, what annoys me in similar products" },
  { id: "designer", name: "Designer", job: "look, layout, sizes, colours; reads the whiteboard" },
  { id: "writer", name: "Writer", job: "title, words inside the product, listing copy" },
  { id: "builder", name: "Builder", job: "how to make it, which maker; makes a quick sample when something is agreed" },
  { id: "critic", name: "Critic", job: "checks plans and samples against the platform's rules; blunt, specific" },
];

/** What can make each kind of product right now. Not ready = Claude Code builds it on the laptop. */
export const MAKERS: { id: string; label: string; makes: string; ready: boolean }[] = [
  { id: "text", label: "Paperloop writer", makes: "guides, prompt packs, scripts, checklists, email courses, listings", ready: true },
  { id: "image", label: "NVIDIA images + Paperloop drawing", makes: "wall art, covers, social templates, mockups", ready: true },
  { id: "pdf", label: "pdf-lib (review first)", makes: "printables, planners, journals, KDP interiors and covers", ready: false },
  { id: "sheet", label: "ExcelJS (review first)", makes: "trackers, budget sheets, calculators", ready: false },
  { id: "epub", label: "EPUB maker (review first)", makes: "Kindle / Apple ebooks", ready: false },
  { id: "slides", label: "pptxgenjs (review first)", makes: "slide decks, presentation templates", ready: false },
  { id: "notion", label: "Notion connection", makes: "Notion templates", ready: false },
  { id: "claude", label: "Claude Code (laptop)", makes: "anything else: web apps, extensions, games, code, audio/video packs", ready: true },
];

export type Sample = { kind: "text" | "image" | "handoff"; title: string; content: string };
export type ChatMsg = { who: MemberId | "owner" | "notes"; text: string; at: number; sample?: Sample; check?: "pass" | "fix" | "fail" };
export type Notes = { decided: string[]; open: string[]; instructions: string[]; todo: string[] };
export const EMPTY_NOTES: Notes = { decided: [], open: [], instructions: [], todo: [] };
export const NOTE_HEADS: { id: keyof Notes; label: string }[] = [
  { id: "decided", label: "Decided" },
  { id: "open", label: "Still open" },
  { id: "instructions", label: "Your instructions" },
  { id: "todo", label: "To do" },
];

export const WORD_LIMIT = 25;

export function trimWords(text: string, n = WORD_LIMIT): string {
  const w = String(text ?? "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  return w.length <= n ? w.join(" ") : `${w.slice(0, n).join(" ")}…`;
}

/** Owner's plain "go" (start building). */
export function isGo(text: string): boolean {
  return /^\s*(go|go ahead|build it|do it|start building|lock it|ok go|yes,? go|let'?s build)\b[\s.!]*$/i.test(text);
}

const isMember = (x: unknown): x is MemberId => MEMBERS.some((m) => m.id === x);
const strList = (x: unknown, max = 30): string[] =>
  Array.isArray(x) ? x.map((s) => String(s ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, max) : [];

export function mergeNotes(old: Notes, upd: Partial<Notes> | null | undefined): Notes {
  if (!upd) return old;
  const out = { ...old };
  for (const { id } of NOTE_HEADS) {
    if (!Array.isArray(upd[id])) continue;
    const add = strList(upd[id]);
    // "Replace" semantics: the notetaker sends the full current list for each heading (an empty list clears it).
    out[id] = [...new Set(add.map((s) => s.slice(0, 200)))].slice(0, 30);
  }
  // Something decided is no longer open.
  const done = new Set(out.decided.map((s) => s.toLowerCase()));
  out.open = out.open.filter((s) => !done.has(s.toLowerCase()));
  return out;
}

export type ProductInfo = { name: string; type: string; notes: string; outline?: string };

function transcript(chat: ChatMsg[], last = 30): string {
  return chat
    .slice(-last)
    .map((m) => `${m.who === "owner" ? "OWNER" : m.who === "notes" ? "NOTE" : MEMBERS.find((x) => x.id === m.who)?.name ?? m.who}: ${m.text}${m.sample ? ` [sample: ${m.sample.title}]` : ""}`)
    .join("\n");
}

function notesText(n: Notes): string {
  return NOTE_HEADS.map((h) => `${h.label}: ${n[h.id].length ? n[h.id].join("; ") : "(none)"}`).join("\n");
}

/** One team round: several short messages, updated notes, maybe a live sample. */
export function teamPrompt(p: ProductInfo, chat: ChatMsg[], notes: Notes, opts: { go?: boolean; hasBoard?: boolean } = {}) {
  const system = [
    "You run a small product team's group chat for a solo creator (the OWNER). Digital products of ANY kind.",
    "Members:",
    ...MEMBERS.map((m) => `- ${m.name} (${m.id}): ${m.job}`),
    `Rules: real-people group chat. Each message at most ${WORD_LIMIT} words, plain words, no jargon, no filler, no praise.`,
    "2-5 messages per round, only members with something useful to add. Use @Name to address someone. React to the OWNER first if they spoke; their words are final.",
    "Never invent facts like sales numbers; say 'check on the marketplace' instead.",
    "Makers available (ready = can build now):",
    ...MAKERS.map((m) => `- ${m.id}: ${m.makes} — ${m.ready ? "ready" : "not ready yet"}`),
    "When the team agrees on a piece, the Builder makes a quick SAMPLE in the same round:",
    "- kind 'text': the actual words (a page, a section, the listing, a prompt) — real content, not a description.",
    "- kind 'image': an image prompt with size (picture has no text; Paperloop adds words).",
    "- kind 'handoff': when the needed maker is not ready, a short exact spec for Claude Code to build on the laptop. Never pretend a file exists.",
    "Also act as the silent Notetaker: return the FULL current lists for decided / open / instructions (owner's own instructions, their words) / todo.",
    opts.go
      ? "The OWNER said go. Builder confirms what gets built first and writes the handoff spec (kind 'handoff') covering the whole build plan."
      : "",
    opts.hasBoard ? "" : "There is no whiteboard picture this round.",
    'Reply JSON only: {"messages":[{"who":"strategist|buyer|designer|writer|builder|critic","text":"..."}],"sample":null|{"kind":"text|image|handoff","title":"...","content":"..."},"notes":{"decided":[],"open":[],"instructions":[],"todo":[]}}',
  ]
    .filter(Boolean)
    .join("\n");
  const user = [
    `PRODUCT: ${p.name} (${p.type})`,
    p.notes ? `WHAT WE KNOW:\n${p.notes.slice(-2500)}` : "",
    p.outline ? `OUTLINE SO FAR:\n${p.outline.slice(0, 2000)}` : "",
    `NOTES SO FAR:\n${notesText(notes)}`,
    chat.length ? `CHAT SO FAR:\n${transcript(chat)}` : "CHAT SO FAR: (meeting just started — Strategist opens, others follow)",
  ]
    .filter(Boolean)
    .join("\n\n");
  return { system, user };
}

/** The Critic tests a sample right away (runs on a different engine, sees the board if any). */
export function criticPrompt(p: ProductInfo, sample: Sample, notes: Notes) {
  const system = [
    "You are the Critic in a product team chat. Test the SAMPLE right now against: the product type's platform rules",
    "(e.g. KDP trim/margins/bleed, Etsy file limits, Pinterest 2:3, readability, spelling, trademark words), the decided notes,",
    `and whether a buyer would pay. Message max ${WORD_LIMIT} words, specific, with ✅/❌ marks.`,
    "If a small fix is enough, return the fixed content. If it needs a real change, say what and leave fixed empty.",
    'Reply JSON only: {"verdict":"pass|fix|fail","text":"...","fixed":""}',
  ].join("\n");
  const user = `PRODUCT: ${p.name} (${p.type})\nDECIDED: ${notes.decided.join("; ") || "(none)"}\n\nSAMPLE (${sample.kind}): ${sample.title}\n${sample.content.slice(0, 6000)}`;
  return { system, user };
}

export function parseTeam(raw: unknown): { messages: { who: MemberId; text: string }[]; sample: Sample | null; notes: Partial<Notes> | null } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const messages = (Array.isArray(o.messages) ? o.messages : [])
    .map((m) => (m && typeof m === "object" ? (m as Record<string, unknown>) : {}))
    .map((m) => ({ who: String(m.who ?? "").toLowerCase(), text: trimWords(String(m.text ?? "")) }))
    .filter((m): m is { who: MemberId; text: string } => isMember(m.who) && m.text.length > 0)
    .slice(0, 6);
  let sample: Sample | null = null;
  if (o.sample && typeof o.sample === "object") {
    const s = o.sample as Record<string, unknown>;
    const kind = ["text", "image", "handoff"].includes(String(s.kind)) ? (String(s.kind) as Sample["kind"]) : "text";
    const content = String(s.content ?? "").trim();
    if (content) sample = { kind, title: String(s.title ?? "Sample").slice(0, 120), content: content.slice(0, 20000) };
  }
  const notes = o.notes && typeof o.notes === "object" ? (o.notes as Partial<Notes>) : null;
  return { messages, sample, notes };
}

export function parseCritic(raw: unknown): { verdict: "pass" | "fix" | "fail"; text: string; fixed: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const v = String(o.verdict ?? "").toLowerCase();
  return {
    verdict: v === "pass" || v === "fail" ? v : "fix",
    text: trimWords(String(o.text ?? "Checked.")),
    fixed: String(o.fixed ?? "").trim().slice(0, 20000),
  };
}

/** meeting-notes.md for the product's laptop folder. */
export function notesMarkdown(p: ProductInfo, notes: Notes, chat: ChatMsg[], when = new Date()): string {
  const lines = [`# Meeting: ${p.name}`, "", `${p.type} · ${when.toISOString().slice(0, 16).replace("T", " ")}`, ""];
  for (const h of NOTE_HEADS) {
    lines.push(`## ${h.label}`, ...(notes[h.id].length ? notes[h.id].map((x) => `- ${x}`) : ["- (none)"]), "");
  }
  const samples = chat.filter((m) => m.sample);
  if (samples.length) {
    lines.push("## Samples made in the meeting");
    for (const m of samples) lines.push("", `### ${m.sample!.title} (${m.sample!.kind})`, "", m.sample!.content);
    lines.push("");
  }
  lines.push("## Chat", "", transcript(chat, 400));
  return lines.join("\n");
}

/** build-plan.md: what Claude Code (or a maker) should build, from the owner's decisions. */
export function handoffMarkdown(p: ProductInfo, notes: Notes, chat: ChatMsg[]): string {
  const specs = chat.filter((m) => m.sample?.kind === "handoff").map((m) => m.sample!.content);
  return [
    `# Build plan: ${p.name}`,
    "",
    `Type: ${p.type}. Written by the Paperloop team meeting; the owner said go.`,
    "Build only what is below. Save output files next to this plan. Never delete or overwrite existing files.",
    "",
    "## Owner's instructions (final)",
    ...(notes.instructions.length ? notes.instructions.map((x) => `- ${x}`) : ["- (none)"]),
    "",
    "## Decided",
    ...(notes.decided.length ? notes.decided.map((x) => `- ${x}`) : ["- (none)"]),
    "",
    "## To do",
    ...(notes.todo.length ? notes.todo.map((x) => `- [ ] ${x}`) : ["- [ ] (none)"]),
    "",
    "## Spec",
    specs.length ? specs.join("\n\n---\n\n") : "(no spec written; follow the lists above)",
    p.outline ? `\n## Outline\n\n${p.outline}` : "",
  ].join("\n");
}
