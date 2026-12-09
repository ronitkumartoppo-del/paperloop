import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, CheckCircle2, FlaskConical, GraduationCap, X } from "lucide-react";
import { APP_LABEL, MEMBERS, TABLES, TEAM_APPS, appFor, type MemberId, type TableId, type TeamConfig } from "@/lib/team/team";
import { approveFn, dropTryoutFn, notebookFn, studyFn, teamSettings, teamState, tryoutFn } from "@/lib/team/team.functions";
import type { AppId } from "@/lib/ai-apps/apps";
import { authPayload, hasAnyKey, useDesk } from "@/lib/carousel/store";
import { TableChat } from "./table-chat";
import { SkillsPanel } from "./skills-panel";
import { Panel } from "./ws-ui";
import { field, quietBtn } from "./ui";

/** The team: who does what, try-outs, notebooks, study, new tools found, and every table's chat. */
export function TeamRoom() {
  const desk = useDesk();
  const state = useServerFn(teamState);
  const tryout = useServerFn(tryoutFn);
  const approve = useServerFn(approveFn);
  const drop = useServerFn(dropTryoutFn);
  const studyNow = useServerFn(studyFn);
  const notebook = useServerFn(notebookFn);
  const settings = useServerFn(teamSettings);
  const [cfg, setCfg] = useState<TeamConfig | null>(null);
  const [installed, setInstalled] = useState<AppId[]>([]);
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState("");
  const [book, setBook] = useState<{ name: string; text: string } | null>(null);
  const [tableId, setTableId] = useState<TableId>("general");
  const [err, setErr] = useState("");

  async function refresh() {
    const r = await state().catch(() => null);
    if (!r?.ok) return setErr("Couldn't reach Paperloop on this computer.");
    setErr("");
    setCfg(r.cfg);
    setInstalled(r.installed);
    setFolder(r.folder);
  }
  useEffect(() => {
    void refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const note = (id: string, text: string) => setMsg((m) => ({ ...m, [id]: text }));

  async function runTryout(id: MemberId) {
    setBusy(`try-${id}`);
    note(id, "Every AI app is doing the same job, then a blind judge scores them. A few minutes…");
    const r = await tryout({ data: { member: id, topic } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy("");
    note(id, r.ok ? "" : r.error);
    await refresh();
  }

  async function ok(id: MemberId, app: AppId | null) {
    setBusy(`ok-${id}`);
    const r = await approve({ data: { member: id, app } }).catch(() => null);
    setBusy("");
    note(id, r?.ok ? `From now on: ${APP_LABEL[r.app]}.` : (r && !r.ok ? r.error : "Failed."));
    await refresh();
  }

  async function learn(id: MemberId) {
    setBusy(`study-${id}`);
    note(id, "Studying its craft online…");
    const r = await studyNow({ data: { member: id, ...(hasAnyKey(desk) ? authPayload(desk, desk.customModel.trim() || desk.model) : {}) } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy("");
    note(id, r.ok ? `Learned ${r.lessons} new ${r.lessons === 1 ? "thing" : "things"}, suggested ${r.tools} ${r.tools === 1 ? "tool" : "tools"} (${r.by}).` : r.error);
    await refresh();
  }

  async function open(id: MemberId) {
    const r = await notebook({ data: { member: id } }).catch(() => null);
    if (r?.ok) setBook({ name: r.name, text: r.text || "Nothing learned yet. Use Study, or tell this member what you like in a chat." });
  }

  async function set(d: Parameters<typeof settings>[0]["data"]) {
    const r = await settings({ data: d }).catch(() => null);
    if (r?.ok) setCfg(r.cfg);
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">Team</h1>
        <p className="max-w-2xl text-sm text-muted">
          Eight specialists, the same at every table. Each one tries all your AI apps, shows you who did best and why, and uses the one you approve. They keep a notebook of what they learn and what you like.
        </p>
      </header>
      {err ? <p className="text-sm text-clay">{err}</p> : null}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Members">
          <p className="text-sm text-muted">
            AI apps on this computer: {installed.length ? installed.map((a) => APP_LABEL[a]).join(", ") : "none yet (Connect tab → AI apps)"}. Try-outs need at least two.
          </p>
          <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
            Try-out topic (optional)
            <input className={`${field} py-2 text-sm font-normal`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. money mistakes in your 20s" />
          </label>
          <ul className="flex flex-col gap-3">
            {MEMBERS.map((m) => {
              const p = cfg?.pending[m.id];
              const approved = cfg?.apps[m.id];
              return (
                <li key={m.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold">{m.name}</span>
                    <span className="text-sm text-muted">{m.craft}</span>
                  </div>
                  <p className="mt-1 text-sm">
                    Uses <b>{cfg ? APP_LABEL[appFor(cfg, m.id)] : "…"}</b>
                    {approved ? <span className="text-muted"> · approved by you</span> : <span className="text-muted"> · starting pick, not tried out yet</span>}
                  </p>
                  {p ? (
                    <div className="mt-2 rounded-md bg-bg p-3 text-sm">
                      <p className="font-semibold">Try-out says: {APP_LABEL[p.pick]}</p>
                      <p className="text-muted">{p.why}</p>
                      <ul className="mt-1">
                        {p.scores.map((s) => (
                          <li key={s.app}>
                            {APP_LABEL[s.app]}: {s.score}/10 · {s.why}
                          </li>
                        ))}
                      </ul>
                      {p.doc ? <p className="mt-1 break-all text-[0.75rem] text-muted">All answers: {p.doc}</p> : null}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void ok(m.id, p.pick)}>
                          <CheckCircle2 className="size-4" aria-hidden /> OK, use {APP_LABEL[p.pick]}
                        </button>
                        {TEAM_APPS.filter((a) => a !== p.pick).map((a) => (
                          <button key={a} type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void ok(m.id, a)}>
                            Use {APP_LABEL[a]} instead
                          </button>
                        ))}
                        <button type="button" className={quietBtn} onClick={() => void drop({ data: { member: m.id } }).then(refresh)} aria-label="Dismiss try-out">
                          <X className="size-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void runTryout(m.id)}>
                      <FlaskConical className="size-4" aria-hidden /> {busy === `try-${m.id}` ? "Trying…" : "Try-out"}
                    </button>
                    <button type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void learn(m.id)}>
                      <GraduationCap className="size-4" aria-hidden /> {busy === `study-${m.id}` ? "Studying…" : "Study"}
                    </button>
                    <button type="button" className={quietBtn} onClick={() => void open(m.id)}>
                      <BookOpen className="size-4" aria-hidden /> Notebook
                    </button>
                  </div>
                  {msg[m.id] ? <p className="mt-2 text-sm text-muted">{msg[m.id]}</p> : null}
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Chat at a table">
            <select className={`${field} py-2`} value={tableId} onChange={(e) => setTableId(e.target.value as TableId)} aria-label="Table">
              {TABLES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Panel>
          <TableChat key={tableId} tableId={tableId} />

          {book ? (
            <Panel title={`${book.name} notebook`} action={<button type="button" className="text-sm underline" onClick={() => setBook(null)}>Close</button>}>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-[0.8125rem]">{book.text}</pre>
            </Panel>
          ) : null}

          <SkillsPanel />

          <Panel title="Keep learning">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(cfg?.studyDaily)} onChange={(e) => void set({ studyDaily: e.target.checked })} />
              Every member studies its craft once a day (while Paperloop runs on the laptop)
            </label>
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Team limit per AI app per day
              <input type="number" min={1} max={1000} className="w-24 rounded-md border border-line bg-surface px-2 py-1" value={cfg?.limit ?? 100} onChange={(e) => void set({ limit: Number(e.target.value) })} />
            </label>
            <p className="text-[0.75rem] text-muted">Open web only: official docs, GitHub, open source, research, public-domain and Creative Commons. No dark web, nothing pirated, no getting past logins.</p>
            {folder ? <p className="break-all text-[0.75rem] text-muted">Notebooks and try-outs: {folder}/Tables/Team/</p> : null}
          </Panel>

          <Panel title="New tools found">
            {cfg?.tools.length ? (
              <ul className="flex flex-col gap-2">
                {cfg.tools.map((t) => (
                  <li key={t.url} className="rounded-md border border-line p-2 text-sm">
                    <a className="font-semibold underline" href={t.url} target="_blank" rel="noreferrer noopener">
                      {t.name}
                    </a>{" "}
                    <span className="text-muted">· found by {MEMBERS.find((m) => m.id === t.by)?.name}</span>
                    <p>{t.what}</p>
                    <p className="text-muted">Risk: {t.risk}</p>
                    <div className="mt-1 flex gap-2">
                      {(["lock", "skip"] as const).map((s) => (
                        <button key={s} type="button" aria-pressed={t.status === s} className={`rounded-full border px-3 py-0.5 text-[0.75rem] font-semibold ${t.status === s ? "border-ink bg-ink text-bg" : "border-line"}`} onClick={() => void set({ tool: { url: t.url, status: t.status === s ? "suggested" : s } })}>
                          {s === "lock" ? "Want it (review on laptop)" : "Skip"}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nothing yet. When members study, the free tools they find land here. Nothing is ever installed by itself: "Want it" means Claude Code reviews it on the laptop first.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
