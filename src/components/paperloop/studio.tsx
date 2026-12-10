import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Laptop, Mic, Send } from "lucide-react";
import { APP_IDS, APPS } from "@/lib/ai-apps/apps";
import { todayUse } from "@/lib/files/handoff";
import { appsPayload, authPayload, canRunTools, useDesk } from "@/lib/carousel/store";
import { runTool } from "@/lib/carousel/tools.functions";
import { applyDraft, lock, moveTo, newPackage, scenesFromScript, VIDEO_PLATFORM_LABEL, type Draft, type VideoPackage } from "@/lib/carousel/package";
import {
  applyEdit,
  homeNumbers,
  packagesFields,
  parseRequest,
  planFrom,
  previewLines,
  stepsFor,
  WHO_LABEL,
  type Plan,
  type StepRow,
  type StepState,
  type Who,
} from "@/lib/carousel/studio";
import { OPEN_PACKAGE_KEY } from "./competitors";

type View = "home" | "talk" | "steps";
type Msg = { from: "me" | "ai"; text: string };

const VIEW_KEY = "paperloop-studio-view";
const card = "rounded-2xl border border-line bg-surface";
const btn = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-cobalt px-4 text-sm font-semibold text-on-cobalt disabled:opacity-50";
const soft = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-bg px-4 text-sm font-medium text-ink disabled:opacity-50";

const RECIPES = [
  ["Faceless short", "A 40-second Short about why salary disappears by the 15th"],
  ["3 Shorts in Hindi", "3 Shorts about money mistakes in your 20s, Hindi voice, use Grok for trends"],
  ["Pinterest video pins", "5 Pinterest video pins about budget travel in Vietnam, 20 seconds"],
  ["Reel + pin", "A Reel and a Pinterest pin about the best study desk setup"],
  ["With a meme sound", "A Short about credit card traps with a meme sound after the hook"],
] as const;

const tomorrow = () => new Date(Date.now() + 86_400_000 + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Studio: Home (start here) → Talk (say what you want) → Steps (watch it happen, approve the yellow ones). */
export function StudioTab() {
  const desk = useDesk();
  const [view, setViewState] = useState<View>("home");
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [seed, setSeed] = useState("");
  useEffect(() => {
    try {
      const v = sessionStorage.getItem(VIEW_KEY) as View | null;
      if (v === "talk" || v === "steps") setViewState(v);
    } catch {
      /* fine */
    }
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    try {
      sessionStorage.setItem(VIEW_KEY, v);
    } catch {
      /* fine */
    }
  };
  const pkg = desk.packages.find((p) => p.id === pkgId) ?? desk.packages[0] ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Studio</h1>
        <div role="tablist" aria-label="Studio views" className="flex rounded-xl border border-line bg-surface p-1">
          {(
            [
              ["home", "Home"],
              ["talk", "Talk"],
              ["steps", "Steps"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={`min-h-9 rounded-lg px-4 text-sm font-semibold ${view === id ? "bg-cobalt text-on-cobalt" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {view === "home" && (
        <StudioHome
          onAsk={(t) => {
            setSeed(t);
            setView("talk");
          }}
          onOpen={(id) => {
            setPkgId(id);
            setView("steps");
          }}
        />
      )}
      {view === "talk" && (
        <Talk
          seed={seed}
          onSeedUsed={() => setSeed("")}
          onStarted={(id) => {
            setPkgId(id);
            setView("steps");
          }}
        />
      )}
      {view === "steps" && <Steps pkg={pkg} onPick={setPkgId} onNew={() => setView("talk")} />}
    </div>
  );
}

// --- Home (design 10) ---------------------------------------------------------------------

function StudioHome({ onAsk, onOpen }: { onAsk: (t: string) => void; onOpen: (id: string) => void }) {
  const desk = useDesk();
  const [text, setText] = useState("");
  const day = tomorrow();
  const n = homeNumbers(desk.packages, day);
  const used = todayUse(desk.handoffUse);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const pct = n.batchTotal ? Math.round((n.batchLocked / n.batchTotal) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <section className={`${card} p-4 md:p-6`}>
        <p className="text-xl font-semibold md:text-2xl">{hello}. What should we make?</p>
        <p className="mt-1 text-sm text-muted">Type it the way you'd say it. Paperloop plans the steps and picks the AI apps.</p>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) onAsk(text.trim());
          }}
        >
          <input
            className="min-h-12 w-full flex-1 rounded-xl border border-line bg-bg px-4 text-base outline-none focus:border-ink"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="3 Shorts about why salary disappears, Hindi voice…"
            aria-label="What should we make?"
          />
          <button type="submit" className={`${btn} min-h-12`} disabled={!text.trim()}>
            Plan it
          </button>
        </form>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {RECIPES.map(([label, sentence]) => (
            <button key={label} type="button" onClick={() => setText(sentence)} className="shrink-0 rounded-full border border-line bg-bg px-3 py-1.5 text-[0.8125rem]">
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr_1fr]">
        <section className={`${card} p-4`}>
          <h2 className="font-semibold">Your videos</h2>
          {desk.packages.length ? (
            <ul className="mt-3 flex flex-col gap-2">
              {desk.packages.slice(0, 6).map((p) => {
                const rows = stepsFor(p);
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => onOpen(p.id)} className="w-full rounded-xl border border-line bg-bg p-3 text-left hover:border-ink">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{p.title}</span>
                        {rows.some((r) => r.state === "you") ? <span className="shrink-0 rounded-full bg-mustard px-2 py-0.5 text-[0.6875rem] font-semibold text-on-mustard">Needs you</span> : null}
                      </span>
                      <span className="mt-2 flex gap-1" aria-label={`${rows.filter((r) => r.state === "done").length} of ${rows.length} steps done`}>
                        {rows.map((r) => (
                          <i key={r.id} title={r.name} className={`h-1.5 flex-1 rounded-full ${DOT[r.state]}`} />
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Nothing yet. Type an idea above, or tap a suggestion.</p>
          )}
        </section>

        <section className={`${card} flex flex-col items-center p-4`}>
          <h2 className="self-start font-semibold">Tomorrow's batch</h2>
          <div className="my-3 grid size-36 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-cobalt) ${pct}%, var(--color-line) 0)` }}>
            <div className="grid size-28 place-items-center rounded-full bg-surface text-center">
              <span>
                <b className="block text-2xl tabular-nums">
                  {n.batchLocked}/{n.batchTotal}
                </b>
                <span className="text-[0.75rem] text-muted">locked</span>
              </span>
            </div>
          </div>
          <dl className="w-full text-sm">
            <div className="flex justify-between border-b border-line py-2">
              <dt className="text-muted">Needs you</dt>
              <dd className="font-semibold">{n.needsYou}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted">Ready to post</dt>
              <dd className="font-semibold">{n.readyToPost}</dd>
            </div>
          </dl>
        </section>

        <section className={`${card} p-4`}>
          <h2 className="font-semibold">AI apps today</h2>
          <ul className="mt-3 flex flex-col gap-3 text-sm">
            {APP_IDS.map((a) => {
              const u = used[APPS[a].counter];
              return (
                <li key={a}>
                  <span className="flex justify-between">
                    <span>{APPS[a].name}</span>
                    <span className="tabular-nums text-muted">
                      {u}/{desk.handoffLimit}
                    </span>
                  </span>
                  <i className="mt-1 block h-1.5 rounded-full bg-line">
                    <b className="block h-full rounded-full bg-cobalt" style={{ width: `${Math.min(100, (u / desk.handoffLimit) * 100)}%` }} />
                  </i>
                </li>
              );
            })}
          </ul>
          <h2 className="mt-5 font-semibold">Ready to post</h2>
          <ul className="mt-2 text-sm">
            {(Object.keys(VIDEO_PLATFORM_LABEL) as (keyof typeof VIDEO_PLATFORM_LABEL)[]).filter((k) => n.byPlatform[k]).map((k) => (
              <li key={k} className="flex justify-between border-b border-line py-1.5">
                <span className="text-muted">{VIDEO_PLATFORM_LABEL[k]}</span>
                <b>{n.byPlatform[k]}</b>
              </li>
            ))}
            {!n.readyToPost ? <li className="text-muted">Finished videos show up here.</li> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}

const DOT: Record<StepState, string> = { done: "bg-cobalt", now: "bg-ink/50", you: "bg-mustard", later: "bg-line" };

// --- Talk (design 6) ------------------------------------------------------------------------

type SpeechCtor = new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void };

function Talk({ seed, onSeedUsed, onStarted }: { seed: string; onSeedUsed: () => void; onStarted: (id: string) => void }) {
  const desk = useDesk();
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: "ai", text: "Tell me what to make, the way you'd say it. For example: “3 Shorts about why salary disappears, Hindi voice, use Grok for trends.”" },
  ]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const speech = typeof window !== "undefined" ? ((window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: SpeechCtor }).webkitSpeechRecognition) : undefined;

  function say(t: string) {
    const clean = t.trim();
    if (!clean) return;
    const mine: Msg = { from: "me", text: clean };
    if (!plan) {
      const p = planFrom(parseRequest(clean), desk.appRoutes);
      setPlan(p);
      setMsgs((m) => [...m, mine, { from: "ai", text: `Here's the plan for “${p.title}”. I'll stop for your OK at the script, the facts and the final check.` }]);
    } else {
      const r = applyEdit(plan, clean);
      setPlan(r.plan);
      setMsgs((m) => [...m, mine, { from: "ai", text: r.reply }]);
    }
    setText("");
  }

  const seeded = useRef("");
  useEffect(() => {
    if (seed && seeded.current !== seed) {
      seeded.current = seed;
      say(seed);
      onSeedUsed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs]);

  function start() {
    if (!plan) return;
    const now = Date.now();
    const made = packagesFields(plan).map(({ note, ...f }) => newPackage({ ...f, niche: desk.brief.niche ?? "", history: [{ status: "researched", at: now, note }] }, now));
    desk.patch({ packages: [...made, ...desk.packages] });
    setMsgs((m) => [...m, { from: "ai", text: `Started ${made.length} video${made.length > 1 ? "s" : ""}. Opening the steps.` }]);
    onStarted(made[0].id);
  }

  function listen() {
    if (!speech) return;
    const r = new speech();
    r.lang = plan?.language === "Hindi" ? "hi-IN" : "en-IN";
    r.interimResults = false;
    r.onresult = (e) => setText((t) => `${t} ${e.results[0][0].transcript}`.trim());
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  }

  const reset = () => {
    setPlan(null);
    setMsgs((m) => [...m.slice(0, 1)]);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <section className={`${card} flex min-h-[28rem] flex-col lg:h-[calc(100dvh-14rem)]`} aria-label="Chat">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="font-semibold">Talk to Paperloop</p>
            <p className="text-[0.75rem] text-muted">The plan builds itself as you talk.</p>
          </div>
          {plan ? (
            <button type="button" className="text-[0.8125rem] text-muted underline" onClick={reset}>
              Start over
            </button>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {msgs.map((m, i) => (
            <div key={i} className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.from === "me" ? "self-end rounded-br-md bg-cobalt text-on-cobalt" : "rounded-bl-md bg-bg"}`}>
              {m.text}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        {plan ? (
          <div className="border-t border-line px-4 pt-3">
            <button type="button" className={`${btn} w-full`} onClick={start}>
              Start {plan.count > 1 ? `${plan.count} videos` : "the video"}
            </button>
          </div>
        ) : null}
        <form
          className="flex items-center gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            say(text);
          }}
        >
          <input
            className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-3 text-base outline-none focus:border-ink"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={plan ? "Change something, e.g. add a meme sound" : "What should we make?"}
            aria-label="Message"
          />
          {speech ? (
            <button type="button" className={`${soft} w-11 px-0 ${listening ? "border-cobalt text-cobalt" : ""}`} onClick={listen} aria-label="Speak instead of typing">
              <Mic className="size-4" />
            </button>
          ) : null}
          <button type="submit" className={`${btn} w-11 px-0`} disabled={!text.trim()} aria-label="Send">
            <Send className="size-4" />
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3" aria-label="Plan">
        {plan ? (
          <>
            <div>
              <h2 className="text-lg font-semibold">{plan.title}</h2>
              <p className="text-sm text-muted">
                {plan.platforms.map((p) => VIDEO_PLATFORM_LABEL[p]).join(", ")} · about {plan.seconds} s · {plan.language} voice · change who does a step below
              </p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {plan.steps.map((s, i) => (
                <li key={s.id} className={`${card} p-3 ${s.added ? "border-2 border-dashed border-cobalt" : ""} ${s.approve ? "ring-2 ring-mustard/60" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">
                      <span className="mr-1 text-muted tabular-nums">{i + 1}.</span> {s.icon} {s.name}
                    </p>
                    {s.approve ? <span className="shrink-0 rounded-full bg-mustard px-2 py-0.5 text-[0.6875rem] font-semibold text-on-mustard">Your OK</span> : null}
                  </div>
                  <WhoPicker who={s.who} id={s.id} onPick={(w) => setPlan({ ...plan, steps: plan.steps.map((x) => (x.id === s.id ? { ...x, who: w } : x)) })} />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className={`${card} grid min-h-48 place-items-center p-6 text-center text-sm text-muted`}>Your plan appears here as soon as you say what to make.</div>
        )}
      </section>
    </div>
  );
}

const CHOICES: Partial<Record<string, Who[]>> = {
  trends: ["grok", "gemini", "codex"],
  research: ["gemini", "grok", "codex", "claude"],
  script: ["codex", "gemini", "grok", "claude"],
  facts: ["claude", "gemini"],
  images: ["antigravity", "codex"],
};

function WhoPicker({ who, id, onPick }: { who: Who; id: string; onPick: (w: Who) => void }) {
  const options = CHOICES[id];
  if (!options) return <p className="mt-2 text-[0.8125rem] text-muted">{WHO_LABEL[who]}</p>;
  return (
    <select className="mt-2 w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-[0.8125rem]" value={who} onChange={(e) => onPick(e.target.value as Who)} aria-label={`Who does step ${id}`}>
      {options.map((w) => (
        <option key={w} value={w}>
          {WHO_LABEL[w]}
        </option>
      ))}
    </select>
  );
}

// --- Steps (design 3) ----------------------------------------------------------------------

const PILL: Record<StepState, [string, string]> = {
  done: ["Done", "bg-cobalt/15 text-cobalt"],
  now: ["Next", "bg-ink/10 text-ink"],
  you: ["Needs you", "bg-mustard text-on-mustard"],
  later: ["Waiting", "bg-line/60 text-muted"],
};

function Steps({ pkg, onPick, onNew }: { pkg: VideoPackage | null; onPick: (id: string) => void; onNew: () => void }) {
  const desk = useDesk();
  const call = useServerFn(runTool);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [why, setWhy] = useState("");
  const rows = useMemo(() => (pkg ? stepsFor(pkg) : []), [pkg]);
  if (!pkg) {
    return (
      <div className={`${card} flex flex-col items-center gap-3 p-8 text-center`}>
        <p className="font-semibold">No videos yet</p>
        <p className="text-sm text-muted">Say what to make and the steps appear here.</p>
        <button type="button" className={btn} onClick={onNew}>
          Talk to Paperloop
        </button>
      </div>
    );
  }
  const save = (patch: Partial<VideoPackage>) => desk.patch({ packages: desk.packages.map((x) => (x.id === pkg.id ? { ...x, ...patch, updatedAt: Date.now() } : x)) });
  const openFactory = () => {
    try {
      sessionStorage.setItem(OPEN_PACKAGE_KEY, pkg.id);
    } catch {
      /* fine */
    }
    desk.setTab("factory");
  };

  async function draft() {
    if (!pkg) return;
    setBusy(true);
    setMsg("Writing the script…");
    const r = await call({
      data: {
        ...authPayload(desk, desk.customModel.trim() || desk.model),
        ...appsPayload(desk),
        tool: "videoPackage",
        input: { topic: pkg.topic || pkg.title, platform: VIDEO_PLATFORM_LABEL[pkg.platform], seconds: String(pkg.target), niche: pkg.niche, audience: pkg.audience, why: pkg.why, pains: pkg.painPoints.join("; "), template: pkg.template || "your pick", channel: desk.options.channel ?? "none" },
      },
    }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    desk.trackTool(r);
    const patch = applyDraft(pkg, r.result as Draft);
    if (!patch.scenes?.length && patch.script) patch.scenes = scenesFromScript(patch.script);
    save(patch);
    setMsg(`${r.note ?? "Drafted."} Read the script, then approve the facts.`);
  }

  function act(row: StepRow) {
    if (!pkg) return null;
    const b = (label: string, on: () => void, primary = false, dis = false) => (
      <button type="button" className={primary ? btn : soft} onClick={on} disabled={dis || busy}>
        {label}
      </button>
    );
    if (row.id === "research" && row.state === "now")
      return (
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <input className="min-h-10 flex-1 rounded-xl border border-line bg-bg px-3 text-sm" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Why this topic? (what people ask, what did well)" aria-label="Why this topic" />
          {b("Save", () => (save({ why: why.trim() }), setWhy("")), true, !why.trim())}
          {b("From Competitors", () => desk.setTab("rivals"))}
        </div>
      );
    if (row.id === "script") return row.state === "done" ? b("Read or edit", openFactory) : b(busy ? "Writing…" : "Draft with my AI apps", () => void draft(), true, !canRunTools(desk));
    if (row.id === "facts" && row.state === "you")
      return (
        <>
          {b("Facts are right", () => save({ factsChecked: true, factNotes: pkg.factNotes || "Approved in Studio" }), true)}
          {b("Read the script", openFactory)}
        </>
      );
    if (row.id === "plan") {
      if (row.state === "you")
        return b(
          "Lock for tomorrow",
          () => {
            const r = lock(pkg);
            if (r.ok) desk.patch({ packages: desk.packages.map((x) => (x.id === pkg.id ? r.pkg : x)) });
            else setMsg(`Not yet: ${r.missing.map((m) => m.label.toLowerCase()).join(", ")}.`);
          },
          true,
        );
      if (row.state === "now") return b("Finish in the Factory", openFactory);
    }
    if (row.id === "post" && row.state === "you")
      return b("Mark as posted", () => {
        const r = moveTo(pkg, "published");
        if (r.ok) desk.patch({ packages: desk.packages.map((x) => (x.id === pkg.id ? r.pkg : x)) });
      });
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="order-2 flex min-w-0 flex-col gap-3 lg:order-1" aria-label="Steps">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select className="min-h-10 w-full min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm font-semibold" value={pkg.id} onChange={(e) => onPick(e.target.value)} aria-label="Which video">
            {desk.packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted">
            {VIDEO_PLATFORM_LABEL[pkg.platform]} · about {pkg.target} s
          </p>
        </div>
        <p className="text-sm text-muted">Each step runs on its own. You only act on the yellow ones.</p>
        {msg ? <p className="rounded-xl bg-bg px-3 py-2 text-sm" role="status">{msg}</p> : null}
        <ol className="flex flex-col gap-2">
          {rows.map((row) => {
            const [label, cls] = PILL[row.state];
            const a = act(row);
            return (
              <li key={row.id} className={`${card} relative p-3 pl-14 ${row.state === "you" ? "border-mustard ring-2 ring-mustard/40" : ""} ${row.state === "later" ? "opacity-70" : ""}`}>
                <span className="absolute left-3 top-3 grid size-8 place-items-center rounded-lg bg-bg text-base" aria-hidden="true">
                  {row.state === "done" ? <CheckCircle2 className="size-4 text-cobalt" /> : row.icon}
                </span>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {row.name}
                      {row.laptop ? <Laptop className="ml-1.5 inline size-3.5 text-muted" aria-label="laptop step" /> : null}
                    </p>
                    <p className="truncate text-[0.8125rem] text-muted">{row.note}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${cls}`}>{label}</span>
                </div>
                {a ? <div className="mt-2 flex flex-wrap gap-2">{a}</div> : null}
              </li>
            );
          })}
        </ol>
      </section>
      <aside className="order-1 min-w-0 lg:order-2">
        <PhonePreview pkg={pkg} />
      </aside>
    </div>
  );
}

function PhonePreview({ pkg }: { pkg: VideoPackage }) {
  const lines = previewLines(pkg);
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (lines.length < 2 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % lines.length), 2200);
    return () => window.clearInterval(t);
  }, [pkg.id, lines.length]);
  return (
    <div className={`${card} flex items-center gap-4 p-4 lg:sticky lg:top-6 lg:flex-col`}>
      <div className="w-24 shrink-0 rounded-[1.4rem] bg-ink p-1.5 lg:w-56 lg:rounded-[2rem] lg:p-2.5">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[1.1rem] lg:rounded-[1.6rem]" style={{ background: "linear-gradient(165deg, var(--color-cobalt), var(--color-ink))" }}>
          <p className="absolute inset-x-2 bottom-[22%] text-center text-[0.6rem] font-extrabold leading-tight text-white drop-shadow lg:text-lg">{lines[i] ?? pkg.title}</p>
        </div>
      </div>
      <div className="w-full">
        <p className="font-semibold">Live preview</p>
        <p className="text-[0.8125rem] text-muted">
          {pkg.scenes.length ? `Scene ${Math.min(i + 1, pkg.scenes.length)} of ${pkg.scenes.length}` : "Captions appear once the script is written."}
        </p>
        <i className="mt-2 block h-1.5 rounded-full bg-line">
          <b className="block h-full rounded-full bg-cobalt transition-[width] duration-500" style={{ width: `${lines.length ? ((i + 1) / lines.length) * 100 : 0}%` }} />
        </i>
      </div>
    </div>
  );
}
