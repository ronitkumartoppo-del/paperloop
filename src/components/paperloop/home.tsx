import type { ReactNode } from "react";
import { primaryBtn, quietBtn } from "@/components/paperloop/ui";
import { useConnections } from "@/components/paperloop/connections";
import { platformInfo } from "@/lib/connect/registry";
import { NAME, ROLES } from "@/lib/carousel/engines";
import { deskNotes, loggedProjects, nextFormat } from "@/lib/carousel/insights";
import { useDesk, type TabId } from "@/lib/carousel/store";
import { formatLabel } from "@/lib/carousel/types";
import { BUILT_IN_FLOWS } from "@/lib/carousel/workflow";

const ok = (k: string) => k.trim().length >= 10;

function greeting(d: Date): string {
  const h = d.getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Card({ title, label, children, className = "" }: { title: string; label: string; children: ReactNode; className?: string }) {
  return (
    <section className={`sheet flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 ${className}`} aria-label={title}>
      <div>
        <p className="label">{label}</p>
        <h2 className="mt-1 font-display text-3xl italic leading-none">{title}</h2>
      </div>
      {children}
    </section>
  );
}

/** The press room: what's ready, what was made, what's running, where to go next. */
export function HomeTab({ goTo }: { goTo: (tab: TabId) => void }) {
  const desk = useDesk();
  const { list: accounts } = useConnections();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const u = desk.usage.day === today ? desk.usage : { gemini: 0, groq: 0, nim: 0, images: 0, switches: 0 };
  const projects = desk.projects;
  const drafts = projects.filter((p) => p.status === "draft").length;
  const posted = projects.filter((p) => p.status === "posted").length;
  const logged = loggedProjects(projects);
  const reach = logged.reduce((a, p) => a + (p.metrics?.reach ?? 0), 0);
  const saves = logged.reduce((a, p) => a + (p.metrics?.saves ?? 0), 0);
  const notes = deskNotes(projects).slice(0, 2);
  const best = nextFormat(projects);
  const flows = desk.flows.length ? desk.flows : BUILT_IN_FLOWS;
  const ready = accounts.filter((a) => platformInfo(a.platform)?.status === "ready");

  const checks: { label: string; done: boolean; tab: TabId; fix: string }[] = [
    { label: "Gemini key (videos, reading)", done: ok(desk.apiKey), tab: "brief", fix: "Add" },
    { label: "Groq key (posts, live news)", done: ok(desk.groqKey), tab: "brief", fix: "Add" },
    { label: "NVIDIA key (long writing, images)", done: ok(desk.nimKey), tab: "brief", fix: "Add" },
    { label: "Your own flow saved", done: desk.flows.length > 0, tab: "ask", fix: "Build" },
    { label: "An account connected (Telegram is easiest)", done: ready.length > 0, tab: "connect", fix: "Connect" },
    { label: "First job printed", done: projects.length > 0 || Boolean(desk.current), tab: "ask", fix: "Print" },
    { label: "Results logged in Loop", done: logged.length > 0, tab: "loop", fix: "Log" },
  ];
  const doneCount = checks.filter((c) => c.done).length;

  return (
    <div className="flex flex-col gap-8">
      <header className="grid gap-6 border-b-2 border-ink pb-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="label">
            Press room · {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-2 font-display text-[3.5rem] italic leading-[0.9] tracking-tight md:text-8xl">{greeting(now)}.</h1>
          <p className="mt-3 font-mono text-[0.8125rem] tabular-nums text-muted">
            {drafts} draft{drafts === 1 ? "" : "s"} · {posted} posted · {desk.flows.length} saved flow{desk.flows.length === 1 ? "" : "s"} ·{" "}
            {u.gemini + u.groq + u.nim} AI call{u.gemini + u.groq + u.nim === 1 ? "" : "s"} today
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col lg:items-stretch">
          <button type="button" className={`${primaryBtn} min-h-14 px-6 text-base`} onClick={() => goTo("ask")}>
            New job →
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className={`${quietBtn} min-h-10 text-[0.6875rem]`} onClick={() => goTo("brief")}>
              Keys
            </button>
            <button type="button" className={`${quietBtn} min-h-10 text-[0.6875rem]`} onClick={() => goTo("connect")}>
              Accounts
            </button>
            <button type="button" className={`${quietBtn} min-h-10 text-[0.6875rem]`} onClick={() => goTo("loop")}>
              Results
            </button>
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Card title="Ready to print?" label={`Setup · ${doneCount} of ${checks.length} done`}>
            <div className="h-2 overflow-hidden rounded-full border border-ink bg-bg" aria-hidden="true">
              <div className="h-full bg-cobalt transition-[width] duration-500" style={{ width: `${(doneCount / checks.length) * 100}%` }} />
            </div>
            <ul className="flex flex-col divide-y divide-dashed divide-line">
              {checks.map((c) => (
                <li key={c.label} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs ${c.done ? "border-ink bg-ink text-bg" : "border-line text-muted"}`}>
                    {c.done ? "✓" : ""}
                  </span>
                  <span className={`flex-1 text-sm ${c.done ? "text-muted line-through decoration-line" : ""}`}>{c.label}</span>
                  {!c.done ? (
                    <button type="button" className="font-mono text-[0.75rem] uppercase tracking-[0.08em] underline-offset-4 hover:underline" onClick={() => goTo(c.tab)}>
                      {c.fix} →
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Recent work" label={`Library · ${projects.length} saved`}>
            {projects.length === 0 && !desk.current ? (
              <div className="rounded-lg border border-dashed border-line bg-bg p-6 text-center">
                <p className="font-display text-2xl italic">Nothing printed yet.</p>
                <p className="mt-1 text-sm text-muted">Type a topic like “oven 2026”, tick a few platforms, press Print. About a minute.</p>
                <button type="button" className={`${quietBtn} mt-4`} onClick={() => goTo("ask")}>
                  Start a job
                </button>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-dashed divide-line">
                {desk.current && !desk.current.id ? (
                  <li className="flex items-center gap-3 py-3">
                    <span className="rounded border border-cobalt px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.1em]">On the press</span>
                    <span className="flex-1 truncate">{desk.current.brief.topic || "Untitled"}</span>
                    <button type="button" className="font-mono text-[0.75rem] uppercase underline-offset-4 hover:underline" onClick={() => goTo("slides")}>
                      Open →
                    </button>
                  </li>
                ) : null}
                {projects.slice(0, 6).map((p) => (
                  <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 py-3">
                    <button type="button" className="truncate text-left hover:underline" onClick={() => desk.openProject(p.id)}>
                      {p.brief.topic || "Untitled"}
                    </button>
                    <span className={`font-mono text-[0.625rem] uppercase tracking-[0.1em] ${p.status === "posted" ? "text-ink" : "text-muted"}`}>{p.status}</span>
                    <span className="font-mono text-[0.6875rem] tabular-nums text-muted">
                      {formatLabel(p.brief.format)} · {new Date(p.createdAt).toLocaleDateString()}
                      {p.metrics ? ` · ${p.metrics.reach.toLocaleString()} reach · ${p.metrics.saves} saves` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[0.75rem] text-muted">On the laptop, this will also list everything saved in your Paperloop folders.</p>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card title="Engines today" label="Three keys · each with a job">
            <dl className="grid grid-cols-5 divide-x divide-line rounded-lg border border-ink bg-bg font-mono">
              {[
                ["Gemini", u.gemini, ok(desk.apiKey)],
                ["Groq", u.groq, ok(desk.groqKey)],
                ["NVIDIA", u.nim, ok(desk.nimKey)],
                ["Images", u.images, ok(desk.nimKey)],
                ["Swaps", u.switches, true],
              ].map(([label, n, on]) => (
                <div key={label as string} className="px-2 py-2.5">
                  <dt className="text-[0.5625rem] uppercase tracking-[0.12em] text-muted">{label as string}</dt>
                  <dd className={`mt-1 text-2xl tabular-nums ${on ? "" : "text-muted"}`}>{on ? (n as number) : "—"}</dd>
                </div>
              ))}
            </dl>
            <ul className="flex flex-col gap-1 text-sm">
              {ROLES.map((r) => (
                <li key={r.id} className="flex justify-between gap-2">
                  <span className="text-muted">{r.label}</span>
                  <span className="font-mono text-[0.8125rem]">{NAME[desk.roles[r.id]]}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Your flows" label={desk.flows.length ? "Saved" : "Built-in (save your own on Ask)"}>
            <ul className="flex flex-col gap-2">
              {flows.slice(0, 5).map((f) => {
                const active = desk.flow.id === f.id;
                return (
                  <li key={f.id} className="flex items-center gap-3 rounded-md border border-line bg-bg px-3 py-2">
                    <span className="flex-1">
                      <span className="block text-sm">{f.name}</span>
                      <span className="font-mono text-[0.6875rem] text-muted">{f.boxes.filter((b) => b.enabled).length} steps</span>
                    </span>
                    {active ? (
                      <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em]">● In use</span>
                    ) : (
                      <button
                        type="button"
                        className="font-mono text-[0.75rem] uppercase underline-offset-4 hover:underline"
                        onClick={() => {
                          desk.patch({ flow: structuredClone(f) });
                          goTo("ask");
                        }}
                      >
                        Use →
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="What's working" label={`Loop · ${logged.length} result${logged.length === 1 ? "" : "s"} logged`}>
            {logged.length ? (
              <>
                <dl className="grid grid-cols-3 gap-2 font-mono">
                  <div>
                    <dt className="text-[0.625rem] uppercase tracking-[0.12em] text-muted">Reach</dt>
                    <dd className="text-2xl tabular-nums">{reach.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.625rem] uppercase tracking-[0.12em] text-muted">Saves</dt>
                    <dd className="text-2xl tabular-nums">{saves.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.625rem] uppercase tracking-[0.12em] text-muted">Save rate</dt>
                    <dd className="text-2xl tabular-nums">{reach ? ((saves / reach) * 100).toFixed(1) : "0"}%</dd>
                  </div>
                </dl>
                {best ? <p className="text-sm">Next, make another <span className="font-medium">{formatLabel(best)}</span>.</p> : null}
              </>
            ) : null}
            <ul className="flex flex-col gap-2">
              {notes.map((n) => (
                <li key={n.title} className="border-l-2 border-ink pl-3">
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="text-[0.8125rem] text-muted">{n.body}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Accounts" label={`${ready.length} connected`}>
            {ready.length ? (
              <ul className="flex flex-wrap gap-2">
                {ready.map((a) => (
                  <li key={a.id} className="rounded-md border border-ink/70 bg-bg px-2.5 py-1 font-mono text-[0.75rem]">
                    {platformInfo(a.platform)?.name.split(" ")[0]} · {a.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">None yet. Telegram takes about 2 minutes and needs no approval.</p>
            )}
            <button type="button" className={`${quietBtn} self-start`} onClick={() => goTo("connect")}>
              Manage accounts
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
