import { useEffect, useMemo, useState } from "react";
import { somedaySpot } from "@/lib/carousel/planboard";
import { Panel, Stat } from "@/components/paperloop/ws-ui";
export { Panel, Stat };
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Check, Copy, Download, Trash2 } from "lucide-react";
import { AskTab } from "@/components/paperloop/ask";
import { WorkspaceTools } from "@/components/paperloop/workspace-tools";
import { copyText, field, quietBtn } from "@/components/paperloop/ui";
import { downloadDataUrl } from "@/components/paperloop/compose-image";
import { useDesk } from "@/lib/carousel/store";
import { DEFAULT_OPTIONS } from "@/lib/carousel/types";
import { TableChat } from "@/components/paperloop/table-chat";
import { SECTIONS, WORKSPACES, workReport, workspaceDef, type Section, type WorkItem, type WorkStatus, type WorkspaceId } from "@/lib/carousel/workspaces";

const STATUS_STYLE: Record<WorkStatus, { bg: string; fg: string; label: string }> = {
  draft: { bg: "var(--studio-yellow, #ffe7a3)", fg: "var(--tile-yellow-fg, #1f1a05)", label: "Draft" },
  scheduled: { bg: "var(--studio-blue, #2347d6)", fg: "var(--tile-blue-fg, #ffffff)", label: "Scheduled" },
  posted: { bg: "var(--studio-mint, #9caf88)", fg: "var(--tile-mint-fg, #05301f)", label: "Posted" },
};

/** One platform's own room. */
export function WorkspaceView({ activeModel }: { activeModel: string }) {
  const desk = useDesk();
  const def = workspaceDef(desk.workspace);
  const section = desk.section;
  const items = desk.work.filter((w) => w.ws === def.id);

  // Entering Create here: tick this platform's outputs and templates.
  useEffect(() => {
    if (section !== "create") return;
    const o = desk.options;
    desk.patch({
      options: { ...o, outputs: def.outputs, templates: { ...o.templates, ...(def.templates ?? {}) }, affiliate: def.affiliate ?? o.affiliate },
    });
  }, [section, def.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-lg text-2xl font-extrabold text-white shadow-lg" style={{ background: def.color }}>
            {def.name.slice(0, 1)}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Workspace</p>
            <h1 className="font-display text-4xl leading-tight tracking-tight">{def.name}</h1>
            <p className="text-sm text-muted">{def.blurb}</p>
          </div>
        </div>
        <nav aria-label={`${def.name} sections`} className="flex gap-1 overflow-x-auto rounded-lg bg-surface p-1 shadow-sm">
          {SECTIONS.map((s) => {
            const on = s.id === section;
            return (
              <button
                key={s.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => desk.patch({ section: s.id })}
                className={`min-h-10 shrink-0 rounded-md px-4 text-sm font-semibold transition-colors ${on ? "text-white" : "text-muted hover:text-ink"}`}
                style={on ? { background: def.color } : undefined}
              >
                {s.label}
              </button>
            );
          })}
        </nav>
      </header>

      {section === "overview" ? <Overview ws={def.id} items={items} go={(s) => desk.patch({ section: s })} /> : null}
      {section === "chat" ? <TableChat key={def.id} tableId={def.id} /> : null}
      {section === "create" ? (
        <div className="flex flex-col gap-3">
          <p className="rounded-lg bg-surface p-3 text-sm text-muted shadow-sm">
            Set up for <span className="font-semibold text-ink">{def.name}</span>: its outputs are ticked and everything you
            make is saved to this workspace's Library, Calendar and Report.
          </p>
          <AskTab activeModel={activeModel} ws={def.id} />
        </div>
      ) : null}
      {section === "tools" ? <WorkspaceTools ws={def.id} activeModel={activeModel} /> : null}
      {section === "calendar" ? <CalendarView items={items} /> : null}
      {section === "library" ? <LibraryView items={items} /> : null}
      {section === "report" ? <ReportView items={items} color={def.color} name={def.name} /> : null}
    </div>
  );
}

function Overview({ ws, items, go }: { ws: WorkspaceId; items: WorkItem[]; go: (s: Section) => void }) {
  const desk = useDesk();
  const def = workspaceDef(ws);
  const r = workReport(items);
  const next = items.filter((i) => i.status === "scheduled" && i.date).sort((a, b) => (a.date! < b.date! ? -1 : 1)).slice(0, 4);
  const ideas = desk.ideas.filter((i) => i.ws === ws).slice(0, 4);
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="grid grid-cols-2 gap-3 lg:col-span-12 lg:grid-cols-4">
        <Stat label="Made this week" value={r.week} color={def.color} />
        <Stat label="Drafts" value={r.drafts} />
        <Stat label="Scheduled" value={r.scheduled} />
        <Stat label="Posted" value={r.posted} />
      </div>
      <Panel title="Start" className="lg:col-span-4">
        <div className="grid gap-2">
          <button type="button" className={quietBtn} onClick={() => go("create")}>
            Create for {def.name}
          </button>
          <button type="button" className={quietBtn} onClick={() => go("tools")}>
            {def.name} tools
          </button>
          <button type="button" className={quietBtn} onClick={() => go("calendar")}>
            Plan the week
          </button>
        </div>
      </Panel>
      <Panel title="Latest" className="lg:col-span-5" action={<button type="button" className="text-[0.8125rem] font-semibold" style={{ color: def.color }} onClick={() => go("library")}>All</button>}>
        {items.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {items.slice(0, 5).map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{i.title}</span>
                  <span className="text-[0.75rem] text-muted">
                    {i.kind} · {new Date(i.createdAt).toLocaleDateString()}
                  </span>
                </span>
                <StatusPill s={i.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md bg-bg p-4 text-sm text-muted">Nothing here yet. Use Create or Tools; everything you make lands here.</p>
        )}
      </Panel>
      <Panel title="Coming up" className="lg:col-span-3">
        {next.length ? (
          <ul className="flex flex-col gap-2 text-sm">
            {next.map((i) => (
              <li key={i.id} className="rounded-md bg-bg px-3 py-2">
                <span className="block font-semibold tabular-nums">{i.date}</span>
                <span className="block truncate text-muted">{i.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing scheduled. Pick a date on any item in the Library.</p>
        )}
        {ideas.length ? (
          <>
            <p className="label">Ideas for {def.name}</p>
            <ul className="flex flex-col gap-1 text-sm">
              {ideas.map((i) => (
                <li key={i.id} className="truncate">
                  · {i.text}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Panel>
    </div>
  );
}

export function StatusPill({ s }: { s: WorkStatus }) {
  const st = STATUS_STYLE[s];
  return (
    <span className="shrink-0 rounded-full px-2.5 py-1 text-[0.6875rem] font-bold" style={{ background: st.bg, color: st.fg }}>
      {st.label}
    </span>
  );
}

/** Library: everything made, with search, filters, status, schedule date, copy, export, delete. */
export function LibraryView({ items, showWs = false }: { items: WorkItem[]; showWs?: boolean }) {
  const desk = useDesk();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState<"" | WorkStatus>("");
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const kinds = [...new Set(items.map((i) => i.kind))].sort();
  const list = items.filter(
    (i) =>
      (!kind || i.kind === kind) &&
      (!status || i.status === status) &&
      (!q.trim() || `${i.title} ${i.body} ${i.keyword ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())),
  );

  function exportItem(i: WorkItem) {
    const md = i.kind === "Blog draft";
    const text = md
      ? `---\ntitle: "${i.title.replace(/"/g, "'")}"\nkeyword: "${i.keyword ?? ""}"\ndate: ${new Date(i.createdAt).toISOString().slice(0, 10)}\n---\n\n${i.body.replace(/^# .*\n/, "")}`
      : i.body;
    const blob = new Blob([text], { type: md ? "text/markdown" : "text/plain" });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${i.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "post"}.${md ? "md" : "txt"}`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <Panel title={`Library · ${items.length}`}>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className={`${field} py-2 text-sm`} placeholder="Search titles, text, keywords…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search library" />
        <select className={`${field} py-2 text-sm`} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind">
          <option value="">All kinds</option>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select className={`${field} py-2 text-sm`} value={status} onChange={(e) => setStatus(e.target.value as WorkStatus | "")} aria-label="Status">
          <option value="">Any status</option>
          <option value="draft">Drafts</option>
          <option value="scheduled">Scheduled</option>
          <option value="posted">Posted</option>
        </select>
      </div>
      {list.length === 0 ? <p className="rounded-md bg-bg p-4 text-sm text-muted">{items.length ? "Nothing matches." : "Nothing saved here yet."}</p> : null}
      <ul className="flex flex-col divide-y divide-line">
        {list.slice(0, 80).map((i) => {
          const isOpen = open === i.id;
          const ws = workspaceDef(i.ws);
          return (
            <li key={i.id} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : i.id)} aria-expanded={isOpen}>
                  <span className="block truncate text-sm font-semibold">{i.title}</span>
                  <span className="text-[0.75rem] text-muted">
                    {showWs ? <span style={{ color: ws.color }}>{ws.name} · </span> : null}
                    {i.kind} · {new Date(i.createdAt).toLocaleDateString()}
                    {i.keyword ? ` · “${i.keyword}”` : ""}
                    {typeof i.seo === "number" ? ` · SEO ${i.seo}` : ""}
                  </span>
                </button>
                <select
                  className="rounded-md border border-line bg-surface px-2 py-1 text-[0.75rem]"
                  value={i.status}
                  onChange={(e) => desk.updateWork(i.id, { status: e.target.value as WorkStatus })}
                  aria-label="Status"
                >
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="posted">Posted</option>
                </select>
                <input
                  type="date"
                  className="rounded-md border border-line bg-surface px-2 py-1 text-[0.75rem]"
                  value={i.date ?? ""}
                  onChange={(e) => desk.updateWork(i.id, { date: e.target.value || undefined, status: e.target.value && i.status === "draft" ? "scheduled" : i.status })}
                  aria-label="Planned date"
                />
              </div>
              {isOpen ? (
                <div className="mt-3 flex flex-col gap-2">
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-bg p-3 font-sans text-sm">{i.body || "(no text)"}</pre>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={async () => (await copyText(i.body)) && setCopied(i.id)}>
                      {copied === i.id ? <Check className="size-4" /> : <Copy className="size-4" />} {copied === i.id ? "Copied" : "Copy"}
                    </button>
                    <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={() => exportItem(i)}>
                      <Download className="size-4" /> {i.kind === "Blog draft" ? "Export .md" : "Download .txt"}
                    </button>
                    <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={() => desk.removeWork(i.id)}>
                      <Trash2 className="size-4" /> Delete
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Month view of work: planned date if set, otherwise the day it was made. */
export function CalendarView({ items, showWs = false }: { items: WorkItem[]; showWs?: boolean }) {
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const base = new Date();
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const key = (d: number) => `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const dayOf = (i: WorkItem) => i.date ?? new Date(i.createdAt).toISOString().slice(0, 10);
  const byDay = useMemo(() => {
    const m = new Map<string, WorkItem[]>();
    for (const i of items) m.set(dayOf(i), [...(m.get(dayOf(i)) ?? []), i]);
    return m;
  }, [items]);
  const todayKey = new Date().toISOString().slice(0, 10);
  const pickedItems = picked ? byDay.get(picked) ?? [] : [];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel
        title={month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        className="lg:col-span-8"
        action={
          <div className="flex gap-1">
            <button type="button" className={`${quietBtn} min-h-8 px-3`} onClick={() => setOffset(offset - 1)} aria-label="Previous month">
              ←
            </button>
            <button type="button" className={`${quietBtn} min-h-8 px-3`} onClick={() => setOffset(0)}>
              Today
            </button>
            <button type="button" className={`${quietBtn} min-h-8 px-3`} onClick={() => setOffset(offset + 1)} aria-label="Next month">
              →
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-7 gap-1.5 text-center text-[0.75rem] font-semibold text-muted">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: daysIn }, (_, i) => {
            const k = key(i + 1);
            const list = byDay.get(k) ?? [];
            const on = picked === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setPicked(on ? null : k)}
                className={`flex min-h-16 flex-col items-start gap-1 rounded-md border p-1.5 text-left text-[0.75rem] transition-colors ${on ? "border-cobalt bg-bg" : k === todayKey ? "border-ink bg-bg" : "border-line hover:border-muted"}`}
              >
                <span className="font-semibold tabular-nums">{i + 1}</span>
                <span className="flex flex-wrap gap-0.5">
                  {list.slice(0, 6).map((it) => (
                    <i key={it.id} className="size-2 rounded-full" style={{ background: showWs ? workspaceDef(it.ws).color : STATUS_STYLE[it.status].bg }} title={it.title} />
                  ))}
                  {list.length > 6 ? <span className="text-muted">+{list.length - 6}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel title={picked ? new Date(picked).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) : "Pick a day"} className="lg:col-span-4">
        {picked ? (
          pickedItems.length ? (
            <ul className="flex flex-col gap-2">
              {pickedItems.map((i) => (
                <li key={i.id} className="flex items-center gap-2 rounded-md bg-bg px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{i.title}</span>
                    <span className="text-[0.75rem] text-muted">{showWs ? `${workspaceDef(i.ws).name} · ` : ""}{i.kind}</span>
                  </span>
                  <StatusPill s={i.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nothing on this day. Set a date on any Library item to plan it here.</p>
          )
        ) : (
          <p className="text-sm text-muted">Dots show what was made or planned each day. Click a day to see it.</p>
        )}
      </Panel>
    </div>
  );
}

/** Report = the work done. No sales numbers. */
export function ReportView({ items, color, name }: { items: WorkItem[]; color: string; name: string }) {
  const r = workReport(items);
  const chart = r.perDay.map((d) => ({ ...d, label: d.day.slice(8) }));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Made · 30 days" value={r.total} color={color} />
        <Stat label="This week" value={r.week} />
        <Stat label="Scheduled" value={r.scheduled} />
        <Stat label="Posted" value={r.posted} />
        <Stat label="Avg SEO" value={r.avgSeo ?? "—"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel title="Work per day · last 30 days" className="lg:col-span-8">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
                <YAxis allowDecimals={false} tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "var(--color-bg)" }} contentStyle={{ borderRadius: 12, border: "1px solid var(--color-line)", fontSize: 12 }} />
                <Bar dataKey="made" fill={color} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="What was made" className="lg:col-span-4">
          {r.byKind.length ? (
            <ul className="flex flex-col gap-2">
              {r.byKind.map(([k, n]) => (
                <li key={k} className="flex items-center gap-3">
                  <span className="flex-1 text-sm">{k}</span>
                  <span className="h-2 rounded-full" style={{ width: `${Math.max(8, (n / r.byKind[0][1]) * 120)}px`, background: color }} />
                  <span className="w-8 text-right text-sm font-bold tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No work in {name} in the last 30 days.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Shared room: On the table (ideas we are discussing now). */
export function IdeasRoom() {
  const desk = useDesk();
  const [text, setText] = useState("");
  const [ws, setWs] = useState<WorkspaceId | "">("");
  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">On the table</h1>
        <p className="text-sm text-muted">Ideas we're discussing now. Make one, or send it to the Planning board for later.</p>
      </header>
      <Panel title="New idea">
        <textarea className={`${field} min-h-20`} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Christmas gift guide for small kitchens · printable meal planner · 'oven vs air fryer' Short" aria-label="Idea" />
        <div className="flex flex-wrap gap-2">
          <select className={`${field} w-auto py-2 text-sm`} value={ws} onChange={(e) => setWs(e.target.value as WorkspaceId | "")} aria-label="Workspace">
            <option value="">Any workspace</option>
            {WORKSPACES.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="inline-flex min-h-11 items-center rounded-lg bg-cobalt px-5 font-semibold text-on-cobalt"
            onClick={() => {
              desk.addIdea(text, ws || undefined);
              setText("");
            }}
            disabled={!text.trim()}
          >
            Save idea
          </button>
        </div>
      </Panel>
      <Panel title={`Ideas · ${desk.ideas.length}`}>
        {desk.ideas.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {desk.ideas.map((i) => {
              const w = i.ws ? workspaceDef(i.ws) : null;
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 text-sm">
                    {i.text}
                    <span className="block text-[0.75rem] text-muted">
                      {w ? <span style={{ color: w.color }}>{w.name} · </span> : null}
                      {new Date(i.createdAt).toLocaleDateString()}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`${quietBtn} min-h-9 text-sm`}
                    onClick={() => {
                      desk.patch({ draftTopic: i.text, options: { ...DEFAULT_OPTIONS, ...desk.options } });
                      desk.openWorkspace(i.ws ?? "blog", "create");
                    }}
                  >
                    Make it →
                  </button>
                  <button
                    type="button"
                    className={`${quietBtn} min-h-9 text-sm`}
                    onClick={() => {
                      desk.patch({ plans: [...desk.plans, { id: `n${Date.now().toString(36)}`, text: i.text, color: "yellow", ...somedaySpot(desk.plans), ...(i.ws ? { ws: i.ws } : {}), createdAt: Date.now() }] });
                      desk.removeIdea(i.id);
                    }}
                  >
                    Later → Planning board
                  </button>
                  <button type="button" className="text-muted hover:text-clay" onClick={() => desk.removeIdea(i.id)} aria-label="Delete idea">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-md bg-bg p-4 text-sm text-muted">Empty. Ideas from the Pinterest season planner and product tools also land here.</p>
        )}
      </Panel>
    </div>
  );
}

/** Shared rooms: Planner (all workspaces' calendar) and Library (everything). */
export function PlannerRoom() {
  const desk = useDesk();
  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">Planner</h1>
        <p className="text-sm text-muted">Every workspace in one calendar. Dot colour = workspace.</p>
      </header>
      <div className="flex flex-wrap gap-3 text-[0.75rem]">
        {WORKSPACES.map((w) => (
          <span key={w.id} className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-full" style={{ background: w.color }} /> {w.name}
          </span>
        ))}
      </div>
      <CalendarView items={desk.work} showWs />
    </div>
  );
}

export function LibraryRoom() {
  const desk = useDesk();
  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">Library</h1>
        <p className="text-sm text-muted">Everything made, from every workspace.</p>
      </header>
      <ReportView items={desk.work} color="var(--color-cobalt)" name="any workspace" />
      <LibraryView items={desk.work} showWs />
    </div>
  );
}
