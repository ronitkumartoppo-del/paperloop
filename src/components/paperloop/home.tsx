import { useMemo, useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, CalendarDays, FileText, Search, Send, Sparkles, TrendingUp, Trophy, Users } from "lucide-react";
import { useConnections } from "@/components/paperloop/connections";
import { SystemCard } from "@/components/paperloop/system-card";
import { platformInfo } from "@/lib/connect/registry";
import { NAME, ROLES } from "@/lib/carousel/engines";
import { deskNotes, loggedProjects, nextFormat } from "@/lib/carousel/insights";
import { useDesk, type TabId } from "@/lib/carousel/store";
import { formatLabel } from "@/lib/carousel/types";
import { BUILT_IN_FLOWS } from "@/lib/carousel/workflow";

const ok = (k: string) => k.trim().length >= 10;
const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

const C = {
  yellow: "var(--studio-yellow, #ffe7a3)",
  coral: "var(--color-cobalt)",
  blue: "var(--studio-blue, #2347d6)",
  navy: "var(--studio-navy, #16140f)",
  mint: "var(--studio-mint, #9caf88)",
  violet: "var(--studio-violet, #a98fd6)",
};

function greeting(d: Date): string {
  const h = d.getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Panel({ title, icon, action, children, className = "" }: { title: string; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`sheet flex min-w-0 flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 ${className}`} aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Tile({ label, value, sub, bg, fg, icon }: { label: string; value: string; sub: string; bg: string; fg: string; icon: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-lg p-5" style={{ background: bg, color: fg }}>
      <span aria-hidden="true" className="absolute -right-6 -top-6 size-24 rounded-full opacity-20" style={{ background: fg }} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold opacity-90">{label}</p>
        <span className="grid size-9 place-items-center rounded-full" style={{ background: "rgb(255 255 255 / 0.25)" }}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-4xl font-extrabold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-[0.8125rem] font-medium opacity-80">{sub}</p>
    </div>
  );
}

/** The dashboard: numbers, activity, setup, top posts, calendar, engines, flows, accounts. */
export function HomeTab({ goTo }: { goTo: (tab: TabId) => void }) {
  const desk = useDesk();
  const { list: accounts } = useConnections();
  const [q, setQ] = useState("");
  const [series, setSeries] = useState<"calls" | "jobs" | "images">("calls");
  const now = new Date();
  const today = iso(now);
  const u = desk.usage.day === today ? desk.usage : { gemini: 0, groq: 0, nim: 0, images: 0, switches: 0 };
  const projects = desk.projects;
  const posted = projects.filter((p) => p.status === "posted");
  const logged = loggedProjects(projects);
  const reach = logged.reduce((a, p) => a + (p.metrics?.reach ?? 0), 0);
  const saves = logged.reduce((a, p) => a + (p.metrics?.saves ?? 0), 0);
  const thisWeek = projects.filter((p) => now.getTime() - p.createdAt < 7 * DAY).length;
  const best = nextFormat(projects);
  const tip = deskNotes(projects)[0];
  const flows = desk.flows.length ? desk.flows : BUILT_IN_FLOWS;
  const ready = accounts.filter((a) => platformInfo(a.platform)?.status === "ready");

  const activity = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(now.getTime() - (13 - i) * DAY);
      const k = iso(d);
      const h = desk.history[k] ?? { calls: 0, images: 0, jobs: 0 };
      return { day: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }), ...h };
    });
  }, [desk.history, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const total14 = activity.reduce((a, d) => a + d[series], 0);

  const checks: { label: string; done: boolean; tab: TabId }[] = [
    { label: "Gemini key", done: ok(desk.apiKey), tab: "brief" },
    { label: "Groq key", done: ok(desk.groqKey), tab: "brief" },
    { label: "NVIDIA key", done: ok(desk.nimKey), tab: "brief" },
    { label: "Your own flow", done: desk.flows.length > 0, tab: "ask" },
    { label: "An account connected", done: ready.length > 0, tab: "connect" },
    { label: "First job printed", done: projects.length > 0 || Boolean(desk.current), tab: "ask" },
    { label: "Results logged", done: logged.length > 0, tab: "loop" },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checks.length) * 100);

  const top = [...logged].sort((a, b) => (b.metrics?.saves ?? 0) - (a.metrics?.saves ?? 0)).slice(0, 5);
  const filtered = q.trim() ? projects.filter((p) => p.brief.topic.toLowerCase().includes(q.trim().toLowerCase())) : projects;

  // Calendar for this month: which days had work, and was it posted.
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysIn = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const byDay = new Map<number, { posted: number; drafts: number }>();
  for (const p of projects) {
    const d = new Date(p.createdAt);
    if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) continue;
    const cur = byDay.get(d.getDate()) ?? { posted: 0, drafts: 0 };
    if (p.status === "posted") cur.posted++;
    else cur.drafts++;
    byDay.set(d.getDate(), cur);
  }

  const engineBars = [
    { name: "Gemini", calls: u.gemini, on: ok(desk.apiKey), fill: C.blue },
    { name: "Groq", calls: u.groq, on: ok(desk.groqKey), fill: C.coral },
    { name: "NVIDIA", calls: u.nim, on: ok(desk.nimKey), fill: C.mint },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Top bar */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-medium text-muted">{now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="font-display text-4xl leading-tight tracking-tight md:text-5xl">{greeting(now)}.</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 sm:w-72 sm:flex-none">
            <Search className="size-4 text-muted" aria-hidden="true" />
            <span className="sr-only">Search your posts</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your posts…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
          </label>
          <button type="button" onClick={() => goTo("ask")} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cobalt px-5 font-semibold text-on-cobalt shadow-[0_12px_24px_-12px_var(--color-cobalt)] transition-transform hover:-translate-y-px active:translate-y-px">
            <Sparkles className="size-4" aria-hidden="true" /> New job
          </button>
        </div>
      </header>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Posts made" value={String(projects.length)} sub={`${thisWeek} this week`} bg={C.yellow} fg="var(--tile-yellow-fg, #1f1a05)" icon={<FileText className="size-4" />} />
        <Tile label="Posted" value={String(posted.length)} sub={`${projects.length - posted.length} drafts waiting`} bg={C.coral} fg="var(--color-on-cobalt)" icon={<Send className="size-4" />} />
        <Tile label="Total reach" value={reach.toLocaleString()} sub={`${logged.length} results logged`} bg={C.blue} fg="var(--tile-blue-fg, #ffffff)" icon={<Users className="size-4" />} />
        <Tile label="Save rate" value={`${reach ? ((saves / reach) * 100).toFixed(1) : "0"}%`} sub={`${saves.toLocaleString()} saves`} bg={C.navy} fg="#ffffff" icon={<TrendingUp className="size-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Activity */}
        <Panel
          title="Activity"
          icon={<TrendingUp className="size-4 text-muted" aria-hidden="true" />}
          className="lg:col-span-8"
          action={
            <div role="radiogroup" aria-label="Activity series" className="flex gap-1 rounded-lg bg-bg p-1">
              {(["calls", "jobs", "images"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={series === s}
                  onClick={() => setSeries(s)}
                  className={`rounded-md px-3 py-1 text-[0.8125rem] font-semibold capitalize ${series === s ? "bg-surface shadow-sm" : "text-muted"}`}
                >
                  {s === "calls" ? "AI calls" : s}
                </button>
              ))}
            </div>
          }
        >
          <p className="-mt-2 text-sm text-muted">
            <span className="text-2xl font-extrabold tabular-nums text-ink">{total14}</span> in the last 14 days
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="act" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-cobalt)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-cobalt)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="day" tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} interval={1} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--color-line)", fontSize: 12 }} />
                <Area type="monotone" dataKey={series} stroke="var(--color-cobalt)" strokeWidth={3} fill="url(#act)" dot={false} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {total14 === 0 ? <p className="text-[0.8125rem] text-muted">Your activity shows up here as you print.</p> : null}
        </Panel>

        {/* Setup donut */}
        <Panel title="Ready to print" icon={<Sparkles className="size-4 text-muted" aria-hidden="true" />} className="lg:col-span-4">
          <div className="flex items-center gap-4">
            <div className="relative size-32 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[{ v: doneCount }, { v: checks.length - doneCount }]} dataKey="v" innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none">
                    <Cell fill="var(--color-cobalt)" />
                    <Cell fill="var(--color-line)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <p className="absolute inset-0 grid place-items-center text-2xl font-extrabold tabular-nums">{pct}%</p>
            </div>
            <p className="text-sm text-muted">
              <span className="font-bold text-ink">
                {doneCount} of {checks.length}
              </span>{" "}
              set up. Finish the rest and every job runs on all three engines.
            </p>
          </div>
          <ul className="flex flex-col gap-1.5">
            {checks
              .filter((c) => !c.done)
              .slice(0, 4)
              .map((c) => (
                <li key={c.label}>
                  <button type="button" onClick={() => goTo(c.tab)} className="flex w-full items-center justify-between rounded-md bg-bg px-3 py-2 text-left text-sm hover:bg-line/60">
                    {c.label}
                    <ArrowUpRight className="size-4 text-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            {doneCount === checks.length ? <li className="text-sm font-semibold">All set. Go make something.</li> : null}
          </ul>
        </Panel>

        {/* Top performers */}
        <Panel title="Top performers" icon={<Trophy className="size-4 text-muted" aria-hidden="true" />} className="lg:col-span-5" action={<button type="button" onClick={() => goTo("loop")} className="text-[0.8125rem] font-semibold text-cobalt">Log results</button>}>
          {top.length ? (
            <ol className="flex flex-col gap-2">
              {top.map((p, i) => {
                const rate = p.metrics!.reach ? (p.metrics!.saves / p.metrics!.reach) * 100 : 0;
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => desk.openProject(p.id)} className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-bg">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ background: [C.yellow, C.coral, C.blue, C.mint, C.violet][i], color: i === 0 ? "var(--tile-yellow-fg, #1f1a05)" : "#fff" }}>
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.brief.topic}</span>
                        <span className="text-[0.75rem] text-muted">
                          {formatLabel(p.brief.format)} · {p.metrics!.reach.toLocaleString()} reach
                        </span>
                      </span>
                      <span className="rounded-full bg-bg px-2.5 py-1 text-[0.75rem] font-bold tabular-nums">{p.metrics!.saves} saves</span>
                      <span className="w-12 text-right text-[0.75rem] font-semibold tabular-nums text-muted">{rate.toFixed(1)}%</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="rounded-md bg-bg p-4 text-sm text-muted">Log reach and saves on the Loop tab a day after posting; your best posts rank here.</p>
          )}
          {best ? (
            <p className="rounded-md bg-bg p-3 text-sm">
              <span className="font-bold">Make more {formatLabel(best)}.</span> {tip?.body ?? ""}
            </p>
          ) : null}
        </Panel>

        {/* Calendar */}
        <Panel title={now.toLocaleDateString(undefined, { month: "long", year: "numeric" })} icon={<CalendarDays className="size-4 text-muted" aria-hidden="true" />} className="lg:col-span-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[0.6875rem] font-semibold text-muted">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: lead }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: daysIn }, (_, i) => {
              const day = i + 1;
              const w = byDay.get(day);
              const isToday = day === now.getDate();
              return (
                <span
                  key={day}
                  title={w ? `${w.posted} posted, ${w.drafts} draft(s)` : undefined}
                  className={`relative grid aspect-square place-items-center rounded-md text-[0.8125rem] tabular-nums ${isToday ? "bg-ink font-bold text-surface" : w ? "bg-bg font-semibold" : "text-muted"}`}
                >
                  {day}
                  {w ? (
                    <span className="absolute bottom-1 flex gap-0.5">
                      {w.posted ? <i className="size-1.5 rounded-full" style={{ background: C.coral }} /> : null}
                      {w.drafts ? <i className="size-1.5 rounded-full" style={{ background: C.yellow }} /> : null}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>
          <p className="flex gap-4 text-[0.75rem] text-muted">
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full" style={{ background: C.coral }} /> posted
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full" style={{ background: C.yellow }} /> draft
            </span>
          </p>
        </Panel>

        {/* Engines */}
        <Panel title="Engines today" className="lg:col-span-3">
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={engineBars} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "var(--color-bg)" }} contentStyle={{ borderRadius: 12, border: "1px solid var(--color-line)", fontSize: 12 }} />
                <Bar dataKey="calls" radius={[8, 8, 8, 8]} barSize={22}>
                  {engineBars.map((e) => (
                    <Cell key={e.name} fill={e.on ? e.fill : "var(--color-line)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="flex flex-col gap-1 text-[0.8125rem]">
            {ROLES.map((r) => (
              <li key={r.id} className="flex justify-between gap-2">
                <span className="text-muted">{r.label}</span>
                <span className="font-semibold">{NAME[desk.roles[r.id]]}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2">
              <span className="text-muted">Images today</span>
              <span className="font-semibold tabular-nums">{u.images}</span>
            </li>
          </ul>
        </Panel>

        {/* Recent work */}
        <Panel title="Recent work" icon={<FileText className="size-4 text-muted" aria-hidden="true" />} className="lg:col-span-7">
          {filtered.length ? (
            <ul className="flex flex-col divide-y divide-line">
              {filtered.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => desk.openProject(p.id)} className="flex w-full items-center gap-3 py-2.5 text-left hover:opacity-80">
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-md text-sm font-bold"
                      style={{ background: [C.yellow, C.coral, C.blue, C.mint, C.violet][(p.brief.topic.charCodeAt(0) || 0) % 5], color: "#fff" }}
                    >
                      {(p.brief.topic.trim()[0] ?? "?").toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{p.brief.topic || "Untitled"}</span>
                      <span className="text-[0.75rem] text-muted">
                        {formatLabel(p.brief.format)} · {new Date(p.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                    <span
                      className="rounded-full px-2.5 py-1 text-[0.6875rem] font-bold"
                      style={p.status === "posted" ? { background: C.mint, color: "var(--tile-mint-fg, #05301f)" } : { background: C.yellow, color: "var(--tile-yellow-fg, #1f1a05)" }}
                    >
                      {p.status === "posted" ? "Posted" : "Draft"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-md bg-bg p-4 text-sm text-muted">{q ? "Nothing matches that search." : "Nothing printed yet. Type a topic like “oven 2026” and press Print."}</p>
          )}
        </Panel>

        {/* Flows + promo */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Panel title="Your flows" action={<button type="button" onClick={() => goTo("ask")} className="text-[0.8125rem] font-semibold text-cobalt">Edit</button>}>
            <ul className="grid gap-2 sm:grid-cols-2">
              {flows.slice(0, 4).map((f) => {
                const active = desk.flow.id === f.id;
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => {
                        desk.patch({ flow: structuredClone(f) });
                        goTo("ask");
                      }}
                      className={`flex w-full flex-col gap-1 rounded-md border p-3 text-left transition-colors ${active ? "border-cobalt bg-bg" : "border-line hover:border-muted"}`}
                    >
                      <span className="truncate text-sm font-semibold">{f.name}</span>
                      <span className="text-[0.75rem] text-muted">
                        {f.boxes.filter((b) => b.enabled).length} steps{active ? " · in use" : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <section className="relative overflow-hidden rounded-lg p-5 text-white" style={{ background: C.navy }} aria-label="Accounts">
            <span aria-hidden="true" className="absolute -right-10 -top-10 size-40 rounded-full" style={{ background: C.coral, opacity: 0.9 }} />
            <span aria-hidden="true" className="absolute -bottom-12 right-16 size-28 rounded-full" style={{ background: C.yellow, opacity: 0.85 }} />
            <div className="relative max-w-[70%]">
              <p className="text-lg font-bold">{ready.length ? `${ready.length} account${ready.length === 1 ? "" : "s"} connected` : "Post from Paperloop"}</p>
              <p className="mt-1 text-sm text-white/75">
                {ready.length ? ready.map((a) => a.name).join(", ") : "Connect Telegram in 2 minutes. No approval needed, and it becomes your phone remote later."}
              </p>
              <button type="button" onClick={() => goTo("connect")} className="mt-4 rounded-md bg-white px-4 py-2 text-sm font-bold text-[#0f172a]">
                {ready.length ? "Manage" : "Connect"}
              </button>
            </div>
          </section>
        </div>
        <SystemCard className="lg:col-span-12" />
      </div>
    </div>
  );
}
