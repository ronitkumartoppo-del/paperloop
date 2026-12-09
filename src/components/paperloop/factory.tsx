import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CircleAlert, Download, Lock, Plus, Save, Trash2, Unlock, Wand2 } from "lucide-react";
import {
  batchFor,
  BOARD_COLUMNS,
  isLocked,
  JOB_STATUSES,
  jobSheet,
  lock,
  lockChecks,
  MAX_SECONDS,
  moveTo,
  newPackage,
  nextSteps,
  packageMarkdown,
  scenesFromScript,
  speakSeconds,
  STATUS_LABEL,
  TEMPLATES,
  totalSeconds,
  unlockToEdit,
  VIDEO_PLATFORM_LABEL,
  VIDEO_PLATFORMS,
  type Scene,
  type VideoPackage,
  type VideoPlatform,
} from "@/lib/carousel/package";
import { runTool } from "@/lib/carousel/tools.functions";
import { appsPayload, authPayload, canRunTools, useDesk } from "@/lib/carousel/store";
import { saveFolderText } from "@/lib/files/files.functions";
import { Panel } from "./ws-ui";
import { field, quietBtn } from "./ui";
import { OPEN_PACKAGE_KEY } from "./competitors";

const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-cobalt px-4 text-sm font-semibold text-on-cobalt disabled:opacity-50";
const small = `${quietBtn} min-h-8 px-3 text-[0.75rem]`;
const tomorrow = () => new Date(Date.now() + 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = (p: VideoPackage) => `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "video"}-v${p.version || 0}`;

export function FactoryRoom() {
  const desk = useDesk();
  const pkgs = desk.packages;
  const [sel, setSel] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(tomorrow());

  useEffect(() => {
    try {
      const id = sessionStorage.getItem(OPEN_PACKAGE_KEY);
      if (id) {
        setSel(id);
        sessionStorage.removeItem(OPEN_PACKAGE_KEY);
      }
    } catch {
      /* fine */
    }
  }, []);

  const save = (p: VideoPackage) => desk.patch({ packages: pkgs.map((x) => (x.id === p.id ? p : x)) });
  const current = pkgs.find((p) => p.id === sel) ?? null;
  const batch = batchFor(pkgs, day);

  function create() {
    const t = title.trim();
    if (!t) return;
    const p = newPackage({ title: t.slice(0, 200) });
    desk.patch({ packages: [p, ...pkgs] });
    setSel(p.id);
    setTitle("");
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="label">Room · research today, make tomorrow</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Factory</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          One card per short video. Today: research, script, storyboard, then <b>Lock</b> (only possible when nothing is missing). Tomorrow the laptop makes the locked ones: voice, images, video, checks. A failed check goes back one
          step, not to the start.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <div className="flex gap-2">
          <input className={field} placeholder="New video idea, e.g. Why your salary is gone by the 20th" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} aria-label="New video idea" />
          <button type="button" className={btn} onClick={create} disabled={!title.trim()}>
            <Plus className="size-4" /> Add
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          Batch day
          <input type="date" className={`${field} py-2`} value={day} onChange={(e) => setDay(e.target.value)} aria-label="Batch day" />
        </label>
      </div>

      <section className="sheet rounded-lg border border-ink/80 bg-surface p-4" aria-label="Batch">
        <p className="text-sm">
          <b>{batch.ready.length}</b> locked and ready for {day} · <b>{batch.notReady.length}</b> planned for that day but not ready · goal 20 a day
        </p>
        {batch.notReady.length ? (
          <ul className="mt-2 flex flex-col gap-1 text-[0.8125rem]">
            {batch.notReady.slice(0, 8).map(({ pkg, missing }) => (
              <li key={pkg.id}>
                <button type="button" className="underline" onClick={() => setSel(pkg.id)}>
                  {pkg.title}
                </button>{" "}
                <span className="text-muted">— missing: {missing.map((m) => m.label.toLowerCase()).join(", ")}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div className="grid gap-3 overflow-x-auto md:grid-cols-3 xl:grid-cols-6" aria-label="Factory board">
        {BOARD_COLUMNS.map((col) => {
          const cards = pkgs.filter((p) => col.statuses.includes(p.status));
          return (
            <div key={col.id} className="flex min-w-0 flex-col gap-2 rounded-lg bg-bg p-2">
              <p className="label px-1">
                {col.label} · {cards.length}
              </p>
              {cards.map((p) => {
                const miss = lockChecks(p).filter((c) => !c.ok).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSel(p.id)}
                    aria-current={sel === p.id ? "true" : undefined}
                    className={`rounded-md border bg-surface p-2 text-left text-[0.8125rem] ${sel === p.id ? "border-ink ring-2 ring-cobalt" : "border-line"}`}
                  >
                    <span className="block font-bold leading-snug">{p.title}</span>
                    <span className="mt-1 block text-[0.6875rem] text-muted">
                      {VIDEO_PLATFORM_LABEL[p.platform]} · {STATUS_LABEL[p.status]}
                      {p.version ? ` · v${p.version}` : ""}
                    </span>
                    {p.problem ? <span className="mt-1 block text-[0.6875rem] font-semibold text-clay">⚠ {p.problem}</span> : !isLocked(p) && miss ? <span className="mt-1 block text-[0.6875rem] text-muted">{miss} to do before lock</span> : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {current ? <Editor key={current.id} p={current} save={save} remove={() => (desk.patch({ packages: pkgs.filter((x) => x.id !== current.id) }), setSel(null))} /> : <p className="text-sm text-muted">Pick a card to open its package, or add a new idea. From Competitors, “→ Package” fills in the research.</p>}
    </div>
  );
}

function T({ label, value, on, rows = 3, ph, ro }: { label: string; value: string; on: (v: string) => void; rows?: number; ph?: string; ro: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
      {label}
      <textarea className={`${field} text-sm font-normal`} rows={rows} value={value} readOnly={ro} placeholder={ph} onChange={(e) => on(e.target.value)} />
    </label>
  );
}

type Draft = { hooks?: string[]; finalHook?: string; angle?: string; structure?: string; script?: string; cta?: string; originality?: string; scenes?: Record<string, string>[]; pronunciation?: string; music?: string; sfx?: string };

function Editor({ p, save, remove }: { p: VideoPackage; save: (p: VideoPackage) => void; remove: () => void }) {
  const desk = useDesk();
  const call = useServerFn(runTool);
  const saveText = useServerFn(saveFolderText);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = isLocked(p);
  const checks = lockChecks(p);
  const up = (patch: Partial<VideoPackage>) => save({ ...p, ...patch, updatedAt: Date.now() });
  const upScene = (i: number, patch: Partial<Scene>) => up({ scenes: p.scenes.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  async function draft() {
    setBusy(true);
    setMsg("");
    const r = await call({
      data: {
        ...authPayload(desk, desk.customModel.trim() || desk.model),
        ...appsPayload(desk),
        tool: "videoPackage",
        input: { topic: p.topic || p.title, platform: VIDEO_PLATFORM_LABEL[p.platform], seconds: String(p.target), niche: p.niche, audience: p.audience, why: p.why, pains: p.painPoints.join("; "), template: p.template || "your pick" },
      },
    }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    desk.trackTool(r);
    const d = r.result as Draft;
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
    up({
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
    });
    setMsg(`${r.note ? `${r.note} ` : `Drafted by ${r.engine}. `}Only empty boxes were filled. Read it, fix it, then check facts.`);
  }

  function doLock() {
    const r = lock(p);
    if (!r.ok) return setMsg(`Not yet: ${r.missing.map((m) => m.label.toLowerCase()).join(", ")}.`);
    save(r.pkg);
    setMsg(`Locked as v${r.pkg.version}. Tomorrow's Producer will use exactly this.`);
  }
  function move(to: (typeof p)["status"]) {
    const note = to === "qc_failed" ? prompt("What failed? (e.g. captions overlap at 12s)") ?? "" : undefined;
    const r = moveTo(p, to, note || undefined);
    if (!r.ok) return setMsg(r.why);
    save(r.pkg);
    setMsg("");
  }
  async function toLaptop() {
    const name = fileName(p);
    const a = await saveText({ data: { folder: "Factory", name: `${name}.json`, text: jobSheet(p) } });
    const b = await saveText({ data: { folder: "Factory", name: `${name}.md`, text: packageMarkdown(p) } });
    setMsg(a.ok && b.ok ? `Saved job sheet + notes to Paperloop/Factory/ (${a.file}).` : (!a.ok ? a.error : !b.ok ? b.error : ""));
  }

  const ro = locked;
  const secs = p.scenes.length ? totalSeconds(p.scenes) : speakSeconds(p.voiceText || p.script);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-6">
        <Panel
          title={p.title}
          action={
            <button type="button" className={small} onClick={() => confirm("Delete this package?") && remove()} aria-label="Delete package">
              <Trash2 className="size-3.5" />
            </button>
          }
        >
          {locked ? (
            <p className="rounded-md bg-bg p-3 text-sm">
              🔒 Locked v{p.version}. Editing is off so tomorrow's batch can't change by accident.{" "}
              {p.status === "package_locked" ? (
                <button type="button" className="font-semibold underline" onClick={() => save(unlockToEdit(p))}>
                  <Unlock className="inline size-3.5" /> Unlock to edit (v{p.version} is kept)
                </button>
              ) : null}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold sm:col-span-2">
              Title
              <input className={field} value={p.title} readOnly={ro} onChange={(e) => up({ title: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
              Platform
              <select className={field} value={p.platform} disabled={ro} onChange={(e) => up({ platform: e.target.value as VideoPlatform })}>
                {VIDEO_PLATFORMS.map((x) => (
                  <option key={x} value={x}>
                    {VIDEO_PLATFORM_LABEL[x]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
              Make on
              <input type="date" className={field} value={p.productionDate ?? ""} readOnly={ro} onChange={(e) => up({ productionDate: e.target.value || undefined })} />
            </label>
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
              Niche
              <input className={field} value={p.niche} readOnly={ro} onChange={(e) => up({ niche: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold sm:col-span-2">
              Audience
              <input className={field} value={p.audience} readOnly={ro} onChange={(e) => up({ audience: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
              Target seconds
              <input type="number" min={5} max={MAX_SECONDS} className={field} value={p.target} readOnly={ro} onChange={(e) => up({ target: Math.max(5, Math.min(MAX_SECONDS, Number(e.target.value) || 45)) })} />
            </label>
          </div>
        </Panel>

        <Panel title="1 · Research evidence">
          <T ro={ro} label="Why this topic" value={p.why} on={(v) => up({ why: v })} ph="e.g. 8× outlier on two creators; 30 comments say money is gone by the 20th." />
          <T ro={ro} label="Source links (one per line: link — note)" value={p.evidence.map((e) => (e.note ? `${e.url} — ${e.note}` : e.url)).join("\n")} on={(v) => up({ evidence: v.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20).map((l) => { const [url, ...rest] = l.split(" — "); return { url: url.trim(), note: rest.join(" — ").trim() }; }) })} />
          <T ro={ro} label="Audience pain points (one per line)" value={p.painPoints.join("\n")} on={(v) => up({ painPoints: v.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20) })} />
        </Panel>

        <Panel
          title="2 · Creative plan"
          action={
            !ro ? (
              <button type="button" className={small} onClick={draft} disabled={busy || !canRunTools(desk)}>
                <Wand2 className="size-3.5" /> {busy ? "Drafting…" : "Draft with AI"}
              </button>
            ) : null
          }
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {p.hooks.map((h, i) => (
              <label key={i} className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
                Hook {i + 1}
                <textarea className={`${field} text-sm font-normal`} rows={2} value={h} readOnly={ro} onChange={(e) => up({ hooks: p.hooks.map((x, j) => (j === i ? e.target.value : x)) })} />
                {h.trim() && !ro ? (
                  <button type="button" className="self-start text-[0.75rem] underline" onClick={() => up({ finalHook: h })}>
                    Use this one
                  </button>
                ) : null}
              </label>
            ))}
          </div>
          <T ro={ro} label="Final hook (first 2 seconds)" value={p.finalHook} on={(v) => up({ finalHook: v })} rows={2} />
          <div className="grid gap-3 sm:grid-cols-2">
            <T ro={ro} label="Angle" value={p.angle} on={(v) => up({ angle: v })} rows={2} />
            <T ro={ro} label="Story structure" value={p.structure} on={(v) => up({ structure: v })} rows={2} />
          </div>
          <T ro={ro} label={`Script (≈${speakSeconds(p.script)}s spoken, limit ${MAX_SECONDS}s) — blank line between scenes`} value={p.script} on={(v) => up({ script: v })} rows={8} />
          <div className="grid gap-3 sm:grid-cols-2">
            <T ro={ro} label="Call to action" value={p.cta} on={(v) => up({ cta: v })} rows={2} />
            <T ro={ro} label="What makes it original" value={p.originality} on={(v) => up({ originality: v })} rows={2} />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={p.factsChecked} disabled={ro} onChange={(e) => up({ factsChecked: e.target.checked })} /> Facts checked (every claim has a source)
          </label>
          <T ro={ro} label="Fact-check notes" value={p.factNotes} on={(v) => up({ factNotes: v })} rows={2} />
        </Panel>

        <Panel
          title={`3 · Storyboard (${secs}s planned)`}
          action={
            !ro ? (
              <div className="flex gap-2">
                <button type="button" className={small} onClick={() => p.script.trim() && (!p.scenes.length || confirm("Replace the scenes with new ones from the script?")) && up({ scenes: scenesFromScript(p.script) })} disabled={!p.script.trim()}>
                  Scenes from script
                </button>
                <button type="button" className={small} onClick={() => up({ scenes: [...p.scenes, { at: totalSeconds(p.scenes), dur: 3, narration: "", visual: "" }] })}>
                  <Plus className="size-3.5" /> Scene
                </button>
              </div>
            ) : null
          }
        >
          <p className="text-[0.75rem] text-muted">Times are planning guesses (2.5 words a second). The laptop sets the real times from the finished voice.</p>
          <ol className="flex flex-col gap-3">
            {p.scenes.map((s, i) => (
              <li key={i} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-2">
                <p className="text-[0.75rem] font-bold sm:col-span-2">
                  Scene {i + 1} · {s.at}s +{s.dur}s
                  {!ro ? (
                    <button type="button" className="ml-3 underline" onClick={() => up({ scenes: p.scenes.filter((_, j) => j !== i) })}>
                      remove
                    </button>
                  ) : null}
                </p>
                <textarea className={`${field} text-sm`} rows={2} placeholder="Narration (spoken)" value={s.narration} readOnly={ro} onChange={(e) => upScene(i, { narration: e.target.value, dur: Math.max(1.5, speakSeconds(e.target.value)) })} aria-label={`Scene ${i + 1} narration`} />
                <textarea className={`${field} text-sm`} rows={2} placeholder="Visual: what is on screen" value={s.visual} readOnly={ro} onChange={(e) => upScene(i, { visual: e.target.value })} aria-label={`Scene ${i + 1} visual`} />
                <input className={`${field} text-sm`} placeholder="Image prompt (no text in the picture)" value={s.imagePrompt ?? ""} readOnly={ro} onChange={(e) => upScene(i, { imagePrompt: e.target.value })} aria-label={`Scene ${i + 1} image prompt`} />
                <input className={`${field} text-sm`} placeholder="…or asset file / link" value={s.asset ?? ""} readOnly={ro} onChange={(e) => upScene(i, { asset: e.target.value })} aria-label={`Scene ${i + 1} asset`} />
                <input className={`${field} text-sm`} placeholder="Motion (zoom, pan, cut)" value={s.motion ?? ""} readOnly={ro} onChange={(e) => upScene(i, { motion: e.target.value })} aria-label={`Scene ${i + 1} motion`} />
                <input className={`${field} text-sm`} placeholder="On-screen words" value={s.caption ?? ""} readOnly={ro} onChange={(e) => upScene(i, { caption: e.target.value })} aria-label={`Scene ${i + 1} caption`} />
              </li>
            ))}
          </ol>
        </Panel>

        <Panel
          title="4 · Voice, sound, style"
          action={
            !ro && p.script.trim() ? (
              <button type="button" className={small} onClick={() => up({ voiceText: p.script })}>
                Copy from script
              </button>
            ) : null
          }
        >
          <T ro={ro} label="Voiceover text" value={p.voiceText} on={(v) => up({ voiceText: v })} rows={5} />
          <div className="grid gap-3 sm:grid-cols-2">
            <T ro={ro} label="Pronunciation notes" value={p.pronunciation} on={(v) => up({ pronunciation: v })} rows={2} />
            <T ro={ro} label="Caption style" value={p.captionStyle} on={(v) => up({ captionStyle: v })} rows={2} />
            <T ro={ro} label="Music" value={p.music} on={(v) => up({ music: v })} rows={2} />
            <T ro={ro} label="Sound effects" value={p.sfx} on={(v) => up({ sfx: v })} rows={2} />
          </div>
          <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
            Editing style
            <select className={field} value={p.template} disabled={ro} onChange={(e) => up({ template: e.target.value })}>
              <option value="">Pick one…</option>
              {TEMPLATES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </Panel>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        <Panel title="Ready to lock?">
          <ul className="flex flex-col gap-2" aria-label="Lock checklist">
            {checks.map((c) => (
              <li key={c.id} className="flex gap-2 text-[0.8125rem]">
                {c.ok ? <CheckCircle2 className="size-4 shrink-0 text-cobalt" /> : <CircleAlert className="size-4 shrink-0 text-clay" />}
                <span>
                  <b>{c.label}</b>
                  {!c.ok ? <span className="block text-muted">{c.fix}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {!locked ? (
            <button type="button" className={btn} onClick={doLock} disabled={checks.some((c) => !c.ok)}>
              <Lock className="size-4" /> Lock package
            </button>
          ) : null}
          <p className="label">Status: {STATUS_LABEL[p.status]}</p>
          <div className="flex flex-wrap gap-2">
            {nextSteps(p.status).map((s) => (
              <button key={s} type="button" className={small} onClick={() => move(s)}>
                {JOB_STATUSES.indexOf(s) < JOB_STATUSES.indexOf(p.status) ? `← back to ${STATUS_LABEL[s]}` : `→ ${STATUS_LABEL[s]}`}
              </button>
            ))}
          </div>
          {p.status === "approved" && !p.script.trim() ? <p className="text-[0.75rem] text-muted">Write the script to move to “Script ready”.</p> : null}
          {msg ? <p className="text-sm font-semibold">{msg}</p> : null}
        </Panel>
        <Panel title="Hand to the laptop">
          <p className="text-[0.75rem] text-muted">The job sheet is what the Producer agent reads tomorrow. It never researches or rewrites; if something is missing it stops and says so.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={small} onClick={() => download(`${fileName(p)}.json`, jobSheet(p), "application/json")}>
              <Download className="size-3.5" /> Job sheet
            </button>
            <button type="button" className={small} onClick={() => download(`${fileName(p)}.md`, packageMarkdown(p), "text/markdown")}>
              <Download className="size-3.5" /> Notes
            </button>
            <button type="button" className={small} onClick={toLaptop}>
              <Save className="size-3.5" /> Save to laptop
            </button>
          </div>
        </Panel>
        {p.history.length ? (
          <Panel title="History">
            <ol className="flex flex-col gap-1 text-[0.75rem]">
              {[...p.history].reverse().slice(0, 12).map((h, i) => (
                <li key={i}>
                  {new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {STATUS_LABEL[h.status]}
                  {h.note ? ` — ${h.note}` : ""}
                </li>
              ))}
            </ol>
          </Panel>
        ) : null}
      </aside>
    </div>
  );
}
