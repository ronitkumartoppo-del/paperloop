// The editable flowchart: a job flows through boxes in order. The owner can add, move, switch off and save boxes.
// Pure data + helpers (tested). The runner that walks the boxes lives in run.ts.

export type BuiltinId = "keywords" | "sources" | "write" | "seo";

export type Box =
  | { id: string; kind: "builtin"; step: BuiltinId; enabled: boolean }
  | { id: string; kind: "rule"; text: string; enabled: boolean }
  | { id: string; kind: "ai"; instruction: string; enabled: boolean }
  | { id: string; kind: "review"; enabled: boolean }
  | { id: string; kind: "gate"; check: "seoBelow" | "noSources"; threshold: number; action: "fix" | "stop" | "continue"; maxTries: number; enabled: boolean }
  | { id: string; kind: "pause"; message: string; enabled: boolean };

export type BoxKind = Box["kind"];
export type Workflow = { id: string; name: string; boxes: Box[]; builtIn?: boolean };

export const BUILTIN_INFO: Record<BuiltinId, { title: string; note: string }> = {
  keywords: { title: "Keywords", note: "Best keywords per platform (card 00)" },
  sources: { title: "Sources", note: "Videos, articles, news (card 01) + fact check (card 02)" },
  write: { title: "Write", note: "Carousel, posts and scripts for every ticked output (cards 03-04)" },
  seo: { title: "SEO check", note: "Score each post against its keywords" },
};

export const BOX_TYPES: { kind: Exclude<BoxKind, "builtin">; title: string; note: string }[] = [
  { kind: "rule", title: "Rule", note: "A plain-English rule every later step must follow" },
  { kind: "ai", title: "Custom AI step", note: "Your instruction reshapes what was written" },
  { kind: "review", title: "Review & fix", note: "A different engine checks facts, SEO, disclosure, limits, and fixes" },
  { kind: "gate", title: "Gate (if / then)", note: "Check something and decide what happens" },
  { kind: "pause", title: "Pause for me", note: "Stop and wait for your OK" },
];

let counter = 0;
export function newId(prefix = "box"): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

export function newBox(kind: Exclude<BoxKind, "builtin">): Box {
  const id = newId(kind);
  switch (kind) {
    case "rule":
      return { id, kind, text: "", enabled: true };
    case "ai":
      return { id, kind, instruction: "", enabled: true };
    case "review":
      return { id, kind, enabled: true };
    case "gate":
      return { id, kind, check: "seoBelow", threshold: 70, action: "fix", maxTries: 2, enabled: true };
    case "pause":
      return { id, kind, message: "Check before continuing", enabled: true };
  }
}

const b = (step: BuiltinId): Box => ({ id: `builtin-${step}`, kind: "builtin", step, enabled: true });

export const DEFAULT_FLOW: Workflow = {
  id: "standard",
  name: "Standard",
  builtIn: true,
  boxes: [b("keywords"), b("sources"), b("write"), b("seo")],
};

export const BUILT_IN_FLOWS: Workflow[] = [
  DEFAULT_FLOW,
  {
    id: "careful",
    name: "Careful (review + SEO gate)",
    builtIn: true,
    boxes: [
      b("keywords"),
      b("sources"),
      { id: "careful-gate-sources", kind: "gate", check: "noSources", threshold: 0, action: "continue", maxTries: 0, enabled: true },
      b("write"),
      { id: "careful-review", kind: "review", enabled: true },
      b("seo"),
      { id: "careful-gate-seo", kind: "gate", check: "seoBelow", threshold: 75, action: "fix", maxTries: 2, enabled: true },
    ],
  },
  {
    id: "approve",
    name: "Approve keywords first",
    builtIn: true,
    boxes: [
      b("keywords"),
      { id: "approve-pause", kind: "pause", message: "Check the keywords and briefs before writing", enabled: true },
      b("sources"),
      b("write"),
      b("seo"),
    ],
  },
];

// --- Editing helpers (immutable) ----------------------------------------------

export function insertBox(flow: Workflow, index: number, box: Box): Workflow {
  const boxes = [...flow.boxes];
  boxes.splice(Math.max(0, Math.min(index, boxes.length)), 0, box);
  return { ...flow, boxes };
}

export function moveBox(flow: Workflow, id: string, delta: number): Workflow {
  const i = flow.boxes.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= flow.boxes.length) return flow;
  const boxes = [...flow.boxes];
  [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  return { ...flow, boxes };
}

/** Built-in "Write" can't be removed (only moved); everything else can. */
export function removeBox(flow: Workflow, id: string): Workflow {
  const box = flow.boxes.find((x) => x.id === id);
  if (!box || (box.kind === "builtin" && box.step === "write")) return flow;
  return { ...flow, boxes: flow.boxes.filter((x) => x.id !== id) };
}

export function updateBox(flow: Workflow, id: string, patch: Partial<Box>): Workflow {
  return { ...flow, boxes: flow.boxes.map((x) => (x.id === id ? ({ ...x, ...patch, id: x.id, kind: x.kind } as Box) : x)) };
}

/** Rules in force at a given point: every enabled rule box above it. */
export function rulesBefore(flow: Workflow, index: number): string[] {
  return flow.boxes
    .slice(0, index)
    .filter((x): x is Extract<Box, { kind: "rule" }> => x.kind === "rule" && x.enabled && x.text.trim() !== "")
    .map((x) => x.text.trim());
}

/** Friendly warnings shown in the editor; the flow still runs. */
export function flowWarnings(flow: Workflow): string[] {
  const on = flow.boxes.filter((x) => x.enabled);
  const pos = (step: BuiltinId) => on.findIndex((x) => x.kind === "builtin" && x.step === step);
  const w: string[] = [];
  const write = pos("write");
  if (write < 0) w.push("Write is switched off: nothing will be written.");
  if (pos("sources") > write && write >= 0) w.push("Sources come after Write, so the writing won't use them.");
  if (pos("keywords") > write && write >= 0) w.push("Keywords come after Write; keywords are still picked from the topic automatically.");
  on.forEach((x, i) => {
    if ((x.kind === "ai" || x.kind === "review") && i < write) w.push(`"${boxTitle(x)}" is above Write, so there's nothing to change yet.`);
    if (x.kind === "gate" && x.check === "seoBelow" && (pos("seo") < 0 || i < pos("seo"))) w.push("The SEO gate needs an SEO check above it.");
    if (x.kind === "rule" && !x.text.trim()) w.push("A rule box is empty.");
    if (x.kind === "ai" && !x.instruction.trim()) w.push("A custom AI step has no instruction.");
  });
  return [...new Set(w)];
}

export function boxTitle(x: Box): string {
  if (x.kind === "builtin") return BUILTIN_INFO[x.step].title;
  return BOX_TYPES.find((t) => t.kind === x.kind)?.title ?? x.kind;
}

// --- Cleaning saved / imported flows -------------------------------------------

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

export function cleanBox(raw: unknown): Box | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = str(o.id, 60) || newId();
  const enabled = o.enabled !== false;
  switch (o.kind) {
    case "builtin":
      return ["keywords", "sources", "write", "seo"].includes(o.step as string) ? { id, kind: "builtin", step: o.step as BuiltinId, enabled } : null;
    case "rule":
      return { id, kind: "rule", text: str(o.text, 300), enabled };
    case "ai":
      return { id, kind: "ai", instruction: str(o.instruction, 500), enabled };
    case "review":
      return { id, kind: "review", enabled };
    case "gate": {
      const check = o.check === "noSources" ? "noSources" : "seoBelow";
      const action = o.action === "stop" || o.action === "continue" ? o.action : "fix";
      const threshold = typeof o.threshold === "number" ? Math.min(100, Math.max(0, Math.round(o.threshold))) : 70;
      const maxTries = typeof o.maxTries === "number" ? Math.min(3, Math.max(0, Math.round(o.maxTries))) : 2;
      return { id, kind: "gate", check, threshold, action, maxTries, enabled };
    }
    case "pause":
      return { id, kind: "pause", message: str(o.message, 200) || "Check before continuing", enabled };
    default:
      return null;
  }
}

export function cleanWorkflow(raw: unknown): Workflow | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const boxes = (Array.isArray(o.boxes) ? o.boxes : []).map(cleanBox).filter((x): x is Box => x !== null).slice(0, 30);
  // Always keep exactly one Write box.
  const writes = boxes.filter((x) => x.kind === "builtin" && x.step === "write");
  const fixed = writes.length === 0 ? [...boxes, b("write")] : boxes.filter((x, i) => !(x.kind === "builtin" && x.step === "write" && boxes.indexOf(writes[0]) !== i));
  // Unique ids.
  const seen = new Set<string>();
  const uniq = fixed.map((x) => (seen.has(x.id) ? { ...x, id: newId() } : (seen.add(x.id), x)));
  return { id: str(o.id, 60) || newId("flow"), name: str(o.name, 40) || "My flow", boxes: uniq };
}
