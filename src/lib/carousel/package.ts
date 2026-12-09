// Production package (Katran brief Part 9 + 15): everything tomorrow's video needs, prepared today.
// A package can only be LOCKED when nothing is missing. Locked = frozen copy kept as a version;
// changing it later makes a new draft version, never overwrites the locked one.
// Pure + tested.

export const JOB_STATUSES = [
  "researched",
  "approved",
  "script_ready",
  "package_locked",
  "assets_ready",
  "voice_ready",
  "rendering",
  "rendered",
  "qc_failed",
  "qc_passed",
  "published",
  "analysed",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const STATUS_LABEL: Record<JobStatus, string> = {
  researched: "Researched",
  approved: "Topic approved",
  script_ready: "Script ready",
  package_locked: "Package locked",
  assets_ready: "Assets ready",
  voice_ready: "Voice ready",
  rendering: "Rendering",
  rendered: "Rendered",
  qc_failed: "Check failed",
  qc_passed: "Check passed",
  published: "Published",
  analysed: "Results read",
};

/** Columns on the Factory board. */
export const BOARD_COLUMNS: { id: string; label: string; statuses: JobStatus[] }[] = [
  { id: "research", label: "Research", statuses: ["researched", "approved"] },
  { id: "script", label: "Script", statuses: ["script_ready"] },
  { id: "locked", label: "Locked for tomorrow", statuses: ["package_locked"] },
  { id: "making", label: "Making (laptop)", statuses: ["assets_ready", "voice_ready", "rendering", "rendered"] },
  { id: "check", label: "Quality check", statuses: ["qc_failed", "qc_passed"] },
  { id: "out", label: "Out + learning", statuses: ["published", "analysed"] },
];

export const VIDEO_PLATFORMS = ["shorts", "reels", "facebook", "tiktok", "pinterest"] as const;
export type VideoPlatform = (typeof VIDEO_PLATFORMS)[number];
export const VIDEO_PLATFORM_LABEL: Record<VideoPlatform, string> = { shorts: "YouTube Shorts", reels: "Instagram Reels", facebook: "Facebook Reels", tiktok: "TikTok", pinterest: "Pinterest video pin" };

export const MAX_SECONDS = 59;
/** Rough speaking speed for planning. Real timings come from the finished voice on the laptop. */
export const WORDS_PER_SECOND = 2.5;

export type Evidence = { url: string; note: string };
export type Scene = {
  /** Start second. */
  at: number;
  dur: number;
  narration: string;
  visual: string;
  /** Local file or link of a ready asset… */
  asset?: string;
  /** …or the prompt to make it (no text in AI pictures; Paperloop draws text). */
  imagePrompt?: string;
  caption?: string;
  motion?: string;
};

export type VideoPackage = {
  id: string;
  title: string;
  platform: VideoPlatform;
  niche: string;
  audience: string;
  /** Target length in seconds (under 60). */
  target: number;
  researchDate: string;
  productionDate?: string;
  /** Research evidence (Part 9). */
  why: string;
  evidence: Evidence[];
  painPoints: string[];
  comments: string[];
  /** Creative plan. */
  topic: string;
  hooks: string[];
  finalHook: string;
  angle: string;
  structure: string;
  script: string;
  cta: string;
  originality: string;
  /** Fact check. */
  factsChecked: boolean;
  factNotes: string;
  /** Production plan. */
  scenes: Scene[];
  voiceText: string;
  pronunciation: string;
  captionStyle: string;
  music: string;
  sfx: string;
  template: string;
  size: string;
  status: JobStatus;
  /** Locked version number (0 = never locked). */
  version: number;
  versions: { v: number; at: number; json: string }[];
  history: { status: JobStatus; at: number; note?: string }[];
  /** What a failed step said (shown on the card). */
  problem?: string;
  createdAt: number;
  updatedAt: number;
};

/** Editing styles from the brief (Part 10). The Producer picks one per package. */
export const TEMPLATES = [
  "Fast cuts (CapCut/TikTok)",
  "Kinetic typography",
  "Documentary story",
  "Explainer (Vox-style)",
  "3D motion graphics",
  "Cinematic faceless",
  "Infographic / education",
  "News explainer",
  "Text-led emotional story",
  "Animated charts",
];

export const SIZES: Record<VideoPlatform, string> = { shorts: "1080x1920", reels: "1080x1920", facebook: "1080x1920", tiktok: "1080x1920", pinterest: "1080x1920" };

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function newPackage(fields: Partial<VideoPackage> & { title: string }, now = Date.now()): VideoPackage {
  const platform = fields.platform ?? "shorts";
  return {
    id: `pk${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    platform,
    niche: "",
    audience: "",
    target: 45,
    researchDate: iso(new Date(now)),
    productionDate: iso(new Date(now + 86_400_000)),
    why: "",
    evidence: [],
    painPoints: [],
    comments: [],
    topic: fields.title,
    hooks: ["", "", ""],
    finalHook: "",
    angle: "",
    structure: "",
    script: "",
    cta: "",
    originality: "",
    factsChecked: false,
    factNotes: "",
    scenes: [],
    voiceText: "",
    pronunciation: "",
    captionStyle: "Word-by-word, 2–3 words on screen, bold, centre-lower safe area",
    music: "",
    sfx: "",
    template: "",
    size: SIZES[platform],
    status: "researched",
    version: 0,
    versions: [],
    history: [{ status: "researched", at: now }],
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}

export function words(s: string): number {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}
export function speakSeconds(s: string): number {
  return Math.round((words(s) / WORDS_PER_SECOND) * 10) / 10;
}

/**
 * Turn a script into a first storyboard: one scene per paragraph (or every ~2 sentences),
 * timed by speaking speed. These are planning times; the laptop replaces them with real ones from the voice.
 */
export function scenesFromScript(script: string): Scene[] {
  const paras = script.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  const chunks: string[] = [];
  for (const p of paras.length > 1 ? paras : [script.replace(/\s+/g, " ").trim()]) {
    if (!p) continue;
    const sentences = p.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [p];
    if (paras.length > 1 && sentences.length <= 3) chunks.push(p);
    else for (let i = 0; i < sentences.length; i += 2) chunks.push(sentences.slice(i, i + 2).join(" "));
  }
  let at = 0;
  return chunks.map((narration) => {
    const dur = Math.max(1.5, speakSeconds(narration));
    const s: Scene = { at: Math.round(at * 10) / 10, dur, narration, visual: "", caption: narration.split(/\s+/).slice(0, 6).join(" ") };
    at += dur;
    return s;
  });
}

/** What the videoPackage AI tool returns. */
export type Draft = { hooks?: string[]; finalHook?: string; angle?: string; structure?: string; script?: string; cta?: string; originality?: string; scenes?: Record<string, string>[]; pronunciation?: string; music?: string; sfx?: string };

/** Merge an AI draft into a package: fills only EMPTY fields, never overwrites what you wrote. */
export function applyDraft(p: VideoPackage, d: Draft): Partial<VideoPackage> {
  const keep = (a: string, b?: string) => (a.trim() ? a : (b ?? ""));
  let at = 0;
  const scenes: Scene[] = p.scenes.length
    ? p.scenes
    : (d.scenes ?? []).map((s) => {
        const dur = Math.max(1.5, speakSeconds(s.narration ?? ""));
        const sc: Scene = { at: Math.round(at * 10) / 10, dur, narration: s.narration ?? "", visual: s.visual ?? "", imagePrompt: s.imagePrompt ?? "", motion: s.motion ?? "", caption: (s.narration ?? "").split(/\s+/).slice(0, 6).join(" ") };
        at += dur;
        return sc;
      });
  const hooks = (d.hooks ?? []).slice(0, 3);
  return {
    hooks: p.hooks.some((h) => h.trim()) ? p.hooks : [...hooks, "", "", ""].slice(0, 3),
    finalHook: keep(p.finalHook, d.finalHook),
    angle: keep(p.angle, d.angle),
    structure: keep(p.structure, d.structure),
    script: keep(p.script, d.script),
    cta: keep(p.cta, d.cta),
    originality: keep(p.originality, d.originality),
    scenes,
    pronunciation: keep(p.pronunciation, d.pronunciation),
    music: keep(p.music, d.music),
    sfx: keep(p.sfx, d.sfx),
  };
}

export function totalSeconds(scenes: Scene[]): number {
  return Math.round(scenes.reduce((t, s) => t + s.dur, 0) * 10) / 10;
}

export type Check = { id: string; label: string; ok: boolean; fix: string };

/** The 8 lock conditions from the brief (Part 9 "Production lock"), each with what is missing. */
export function lockChecks(p: VideoPackage): Check[] {
  const scenesOk = p.scenes.length > 0 && p.scenes.every((s) => s.narration.trim() && s.visual.trim());
  const assetsOk = p.scenes.length > 0 && p.scenes.every((s) => (s.asset ?? "").trim() || (s.imagePrompt ?? "").trim());
  const secs = p.scenes.length ? totalSeconds(p.scenes) : speakSeconds(p.voiceText || p.script);
  const noAsset = p.scenes.filter((s) => !(s.asset ?? "").trim() && !(s.imagePrompt ?? "").trim()).length;
  return [
    { id: "research", label: "Research done", ok: !!p.why.trim() && (p.evidence.length > 0 || p.painPoints.length > 0), fix: "Say why this topic (and add at least one source link or audience pain point)." },
    { id: "facts", label: "Facts checked", ok: p.factsChecked, fix: "Check every claim, then tick “Facts checked”." },
    { id: "script", label: "Script approved", ok: !!p.script.trim() && !!p.finalHook.trim() && JOB_STATUSES.indexOf(p.status) >= JOB_STATUSES.indexOf("script_ready"), fix: "Write the script + final hook, then mark “Script ready”." },
    { id: "storyboard", label: "Storyboard complete", ok: scenesOk, fix: p.scenes.length ? "Every scene needs narration and a visual description." : "Make scenes from the script." },
    { id: "assets", label: "Assets or image prompts", ok: assetsOk, fix: noAsset ? `${noAsset} scene${noAsset === 1 ? "" : "s"} still need a file/link or an image prompt.` : "Add scenes first." },
    { id: "voice", label: "Voice text + captions", ok: !!p.voiceText.trim() && !!p.captionStyle.trim(), fix: "Fill the voiceover text (use “Copy from script”) and caption style." },
    { id: "template", label: "Editing template", ok: !!p.template, fix: "Pick an editing style." },
    { id: "exec", label: `Length under ${MAX_SECONDS + 1}s + size`, ok: secs > 0 && secs <= MAX_SECONDS && /^\d{3,4}x\d{3,4}$/.test(p.size), fix: secs > MAX_SECONDS ? `About ${secs}s: cut ${Math.ceil(secs - MAX_SECONDS)}s.` : "Add the script/scenes and the export size." },
  ];
}

export function missing(p: VideoPackage): Check[] {
  return lockChecks(p).filter((c) => !c.ok);
}

const strip = (p: VideoPackage) => {
  const { versions: _v, history: _h, ...rest } = p;
  return rest;
};

/** Lock: only when nothing is missing. Saves a frozen copy as version N (keeps the last 10). */
export function lock(p: VideoPackage, now = Date.now()): { ok: true; pkg: VideoPackage } | { ok: false; missing: Check[] } {
  const miss = missing(p);
  if (miss.length) return { ok: false, missing: miss };
  const v = p.version + 1;
  const pkg: VideoPackage = { ...p, status: "package_locked", version: v, updatedAt: now, problem: undefined, history: [...p.history, { status: "package_locked" as JobStatus, at: now, note: `Locked v${v}` }].slice(-40) };
  pkg.versions = [...p.versions, { v, at: now, json: JSON.stringify(strip(pkg)) }].slice(-10);
  return { ok: true, pkg };
}

export function isLocked(p: VideoPackage): boolean {
  return p.version > 0 && JOB_STATUSES.indexOf(p.status) >= JOB_STATUSES.indexOf("package_locked");
}

/** Editing a locked package: the locked copy stays in versions; the package becomes a new draft. */
export function unlockToEdit(p: VideoPackage, now = Date.now()): VideoPackage {
  return { ...p, status: "script_ready", updatedAt: now, history: [...p.history, { status: "script_ready" as JobStatus, at: now, note: `Unlocked to edit (v${p.version} kept)` }].slice(-40) };
}

/** Where a job may go next. A failed check goes back only to the step that needs fixing (no full restart). */
export function nextSteps(s: JobStatus): JobStatus[] {
  switch (s) {
    case "researched":
      return ["approved"];
    case "approved":
      return ["script_ready", "researched"];
    case "script_ready":
      return ["approved"]; // forward only by Lock
    case "package_locked":
      return ["assets_ready"];
    case "assets_ready":
      return ["voice_ready"];
    case "voice_ready":
      return ["rendering"];
    case "rendering":
      return ["rendered", "qc_failed"];
    case "rendered":
      return ["qc_passed", "qc_failed"];
    case "qc_failed":
      return ["assets_ready", "voice_ready", "rendering"];
    case "qc_passed":
      return ["published"];
    case "published":
      return ["analysed"];
    case "analysed":
      return [];
  }
}

export function moveTo(p: VideoPackage, to: JobStatus, note?: string, now = Date.now()): { ok: true; pkg: VideoPackage } | { ok: false; why: string } {
  if (to === "package_locked") return { ok: false, why: "Use Lock (it checks nothing is missing)." };
  if (!nextSteps(p.status).includes(to)) return { ok: false, why: `Can't go from “${STATUS_LABEL[p.status]}” to “${STATUS_LABEL[to]}”.` };
  if (to === "script_ready" && !p.script.trim()) return { ok: false, why: "Write the script first." };
  return {
    ok: true,
    pkg: { ...p, status: to, updatedAt: now, problem: to === "qc_failed" ? note || "Check failed" : to.startsWith("qc") ? undefined : p.problem, history: [...p.history, { status: to, at: now, note }].slice(-40) },
  };
}

/** Tomorrow's batch: locked packages planned for that day, plus anything not yet ready that was meant for it. */
export function batchFor(pkgs: VideoPackage[], date: string): { ready: VideoPackage[]; notReady: { pkg: VideoPackage; missing: Check[] }[] } {
  const day = pkgs.filter((p) => p.productionDate === date);
  return {
    ready: day.filter((p) => p.status === "package_locked"),
    notReady: day.filter((p) => JOB_STATUSES.indexOf(p.status) < JOB_STATUSES.indexOf("package_locked")).map((pkg) => ({ pkg, missing: missing(pkg) })),
  };
}

/** The job sheet the Producer agent reads on the laptop (one JSON per video). */
export function jobSheet(p: VideoPackage): string {
  return JSON.stringify(
    {
      kind: "paperloop.video-package",
      schema: 1,
      id: p.id,
      version: p.version,
      title: p.title,
      platform: p.platform,
      size: p.size,
      maxSeconds: MAX_SECONDS,
      template: p.template,
      hook: p.finalHook,
      voice: { text: p.voiceText, pronunciation: p.pronunciation },
      captions: { style: p.captionStyle, timing: "from the finished voice (word timestamps), never estimated" },
      music: p.music,
      sfx: p.sfx,
      cta: p.cta,
      scenes: p.scenes,
      rules: ["Do not research or change the script.", "If an asset or instruction is missing, stop this job and report what is missing.", "AI pictures contain no text; text is drawn on top."],
    },
    null,
    2,
  );
}

export function packageMarkdown(p: VideoPackage): string {
  const list = (a: string[]) => (a.filter(Boolean).length ? a.filter(Boolean).map((x) => `- ${x}`).join("\n") : "- (none)");
  return [
    `# ${p.title}`,
    `${VIDEO_PLATFORM_LABEL[p.platform]} · ${p.size} · target ${p.target}s · status: ${STATUS_LABEL[p.status]}${p.version ? ` · locked v${p.version}` : ""}`,
    `Research ${p.researchDate} → production ${p.productionDate ?? "?"}`,
    `## Why this topic\n${p.why || "(empty)"}`,
    `## Evidence\n${p.evidence.length ? p.evidence.map((e) => `- ${e.url}${e.note ? ` — ${e.note}` : ""}`).join("\n") : "- (none)"}`,
    `## Audience pain points\n${list(p.painPoints)}`,
    `## Hooks\n${list(p.hooks)}\n\n**Final hook:** ${p.finalHook || "(empty)"}`,
    `## Angle + structure\n${p.angle}\n\n${p.structure}`,
    `## Script\n${p.script || "(empty)"}`,
    `**CTA:** ${p.cta}\n\n**Originality:** ${p.originality}`,
    `## Fact check\n${p.factsChecked ? "✅ checked" : "❌ not checked"}${p.factNotes ? `\n\n${p.factNotes}` : ""}`,
    `## Storyboard (${totalSeconds(p.scenes)}s)\n${p.scenes.map((s, i) => `${i + 1}. [${s.at}s +${s.dur}s] ${s.narration}\n   Visual: ${s.visual || "?"}${s.asset ? `\n   Asset: ${s.asset}` : ""}${s.imagePrompt ? `\n   Image prompt: ${s.imagePrompt}` : ""}${s.motion ? `\n   Motion: ${s.motion}` : ""}`).join("\n") || "(none)"}`,
    `## Voice + sound\nVoice text: ${p.voiceText ? `${words(p.voiceText)} words` : "(empty)"}\nPronunciation: ${p.pronunciation || "-"}\nCaptions: ${p.captionStyle}\nMusic: ${p.music || "-"} · SFX: ${p.sfx || "-"}\nTemplate: ${p.template || "-"}`,
  ].join("\n\n");
}

// ---------- Saved data guard ----------
const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const sa = (v: unknown, n: number, each: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, n).map((x) => x.slice(0, each)) : []);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function cleanPackages(raw: unknown): VideoPackage[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 120).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.title !== "string") return [];
    const status = (JOB_STATUSES as readonly string[]).includes(String(o.status)) ? (o.status as JobStatus) : "researched";
    const platform = (VIDEO_PLATFORMS as readonly string[]).includes(String(o.platform)) ? (o.platform as VideoPlatform) : "shorts";
    const scenes: Scene[] = Array.isArray(o.scenes)
      ? (o.scenes as Record<string, unknown>[]).slice(0, 40).filter((sc) => sc && typeof sc === "object").map((sc) => ({
          at: Math.max(0, Number(sc.at) || 0),
          dur: Math.max(0.5, Math.min(60, Number(sc.dur) || 2)),
          narration: s(sc.narration, 600),
          visual: s(sc.visual, 600),
          ...(typeof sc.asset === "string" && sc.asset ? { asset: sc.asset.slice(0, 500) } : {}),
          ...(typeof sc.imagePrompt === "string" && sc.imagePrompt ? { imagePrompt: sc.imagePrompt.slice(0, 1200) } : {}),
          ...(typeof sc.caption === "string" ? { caption: sc.caption.slice(0, 120) } : {}),
          ...(typeof sc.motion === "string" && sc.motion ? { motion: sc.motion.slice(0, 200) } : {}),
        }))
      : [];
    const version = Math.max(0, Math.round(Number(o.version) || 0));
    return [
      {
        id: o.id.slice(0, 40),
        title: o.title.slice(0, 200),
        platform,
        niche: s(o.niche, 80),
        audience: s(o.audience, 200),
        target: Math.max(5, Math.min(MAX_SECONDS, Math.round(Number(o.target) || 45))),
        researchDate: isDate(o.researchDate) ? o.researchDate : iso(new Date()),
        productionDate: isDate(o.productionDate) ? o.productionDate : undefined,
        why: s(o.why, 2000),
        evidence: Array.isArray(o.evidence)
          ? (o.evidence as Record<string, unknown>[]).filter((e) => e && typeof e.url === "string").slice(0, 20).map((e) => ({ url: s(e.url, 500), note: s(e.note, 300) }))
          : [],
        painPoints: sa(o.painPoints, 20, 300),
        comments: sa(o.comments, 40, 600),
        topic: s(o.topic, 300),
        hooks: (() => {
          const h = sa(o.hooks, 5, 300);
          while (h.length < 3) h.push("");
          return h;
        })(),
        finalHook: s(o.finalHook, 300),
        angle: s(o.angle, 300),
        structure: s(o.structure, 1000),
        script: s(o.script, 6000),
        cta: s(o.cta, 300),
        originality: s(o.originality, 1000),
        factsChecked: o.factsChecked === true,
        factNotes: s(o.factNotes, 3000),
        scenes,
        voiceText: s(o.voiceText, 6000),
        pronunciation: s(o.pronunciation, 1000),
        captionStyle: s(o.captionStyle, 300),
        music: s(o.music, 300),
        sfx: s(o.sfx, 300),
        template: TEMPLATES.includes(String(o.template)) ? String(o.template) : "",
        size: /^\d{3,4}x\d{3,4}$/.test(String(o.size)) ? String(o.size) : SIZES[platform],
        status: status === "package_locked" && version === 0 ? "script_ready" : status,
        version,
        versions: Array.isArray(o.versions)
          ? (o.versions as Record<string, unknown>[]).filter((v) => v && typeof v.json === "string").slice(-10).map((v) => ({ v: Number(v.v) || 1, at: Number(v.at) || 0, json: String(v.json).slice(0, 60000) }))
          : [],
        history: Array.isArray(o.history)
          ? (o.history as Record<string, unknown>[])
              .filter((h) => h && (JOB_STATUSES as readonly string[]).includes(String(h.status)))
              .slice(-40)
              .map((h) => ({ status: h.status as JobStatus, at: Number(h.at) || 0, ...(typeof h.note === "string" ? { note: h.note.slice(0, 300) } : {}) }))
          : [],
        ...(typeof o.problem === "string" && o.problem ? { problem: o.problem.slice(0, 300) } : {}),
        createdAt: Number(o.createdAt) || Date.now(),
        updatedAt: Number(o.updatedAt) || Date.now(),
      },
    ];
  });
}
