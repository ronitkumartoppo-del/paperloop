import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, RotateCcw, Sparkles, X } from "lucide-react";
import { MEMBERS, type MemberId } from "@/lib/team/team";
import { lineDiff, type Proposal, type ScoreRow } from "@/lib/team/improve";
import { decideFn, improveFn, improveSettings, skillVersionFn, skillsFn } from "@/lib/team/team.functions";
import { Panel } from "./ws-ui";
import { quietBtn } from "./ui";

type Skill = { member: MemberId; version: number; text: string; versions: number[] };

/** Skills (changed only with your OK), the Improver's proposals with a diff, undo, and the 👍 scoreboard. */
export function SkillsPanel() {
  const load = useServerFn(skillsFn);
  const improve = useServerFn(improveFn);
  const decide = useServerFn(decideFn);
  const settings = useServerFn(improveSettings);
  const readV = useServerFn(skillVersionFn);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [proposals, setProposals] = useState<Partial<Record<MemberId, Proposal>>>({});
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [weekly, setWeekly] = useState(false);
  const [open, setOpen] = useState<MemberId | null>(null);
  const [view, setView] = useState<{ id: MemberId; v: number; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [why, setWhy] = useState("");

  async function refresh() {
    const r = await load().catch(() => null);
    if (!r?.ok) return;
    setSkills(r.skills);
    setProposals(r.proposals);
    setScores(r.scores);
    setWeekly(r.improveWeekly);
  }
  useEffect(() => {
    void refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (id: string, t: string) => setMsg((m) => ({ ...m, [id]: t }));

  async function propose(id: MemberId) {
    setBusy(id);
    say(id, "Reading your 👍/👎, writing one small change, then testing it blind against the current skill… (a few minutes)");
    const r = await improve({ data: { member: id } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy("");
    say(id, r.ok ? `Proposed by ${r.by}.` : r.error);
    await refresh();
  }

  async function act(id: MemberId, action: "approve" | "reject" | "restore", version?: number) {
    setBusy(id);
    const r = await decide({ data: { member: id, action, reason: why, version } }).catch(() => null);
    setBusy("");
    setWhy("");
    say(id, !r ? "Failed." : !r.ok ? r.error : action === "approve" ? `Kept. Now on skill v${"version" in r ? r.version : ""}.` : action === "restore" ? `Went back. Saved as v${"version" in r ? r.version : ""}.` : "Turned down. It won't be proposed again.");
    await refresh();
  }

  const rate = (id: MemberId) => {
    const w = scores.find((s) => s.member === id)?.weeks ?? [];
    const now = w[w.length - 1];
    return now && now.rate >= 0 ? `${now.rate}% 👍 this week (${now.up + now.down})` : "no ratings this week";
  };

  return (
    <Panel title="Skills & self-improvement">
      <p className="text-sm text-muted">
        Each member has a <b>skill</b> (its principles, changed only with your OK) and a <b>notebook</b> (running memory). Your 👍/👎 in chats feed the Improver. It proposes one small change, tests it blind against the current skill, and only shows you changes that did better. Old versions are kept; you can always go back.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={weekly} onChange={async (e) => { const r = await settings({ data: { improveWeekly: e.target.checked } }).catch(() => null); if (r?.ok) setWeekly(r.improveWeekly); }} />
        Run the Improver once a week for everyone with enough ratings (on the laptop)
      </label>
      <ul className="flex flex-col gap-2">
        {MEMBERS.map((m) => {
          const s = skills.find((x) => x.member === m.id);
          const p = proposals[m.id];
          const d = p && s ? lineDiff(s.text, p.skill) : null;
          return (
            <li key={m.id} className="rounded-lg border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-2">
                <b>{m.name}</b>
                <span className="text-muted">skill v{s?.version ?? 1} · {rate(m.id)}</span>
                {p ? <span className="rounded-full bg-mustard px-2 text-[0.75rem] font-semibold text-ink">change waiting</span> : null}
              </div>
              {p && d ? (
                <div className="mt-2 rounded-md bg-bg p-3">
                  <p className="font-semibold">{p.change}</p>
                  <p className="text-muted">Why: {p.why}</p>
                  {p.tested ? <p className="mt-1">{p.tested}</p> : null}
                  {p.evidence.length ? <ul className="mt-1 list-disc pl-5 text-[0.8125rem] text-muted">{p.evidence.map((e) => <li key={e}>{e}</li>)}</ul> : null}
                  <div className="mt-2 font-mono text-[0.75rem]">
                    {d.removed.map((l) => <p key={`-${l}`} className="text-clay">− {l}</p>)}
                    {d.added.map((l) => <p key={`+${l}`} className="text-cobalt">+ {l}</p>)}
                  </div>
                  <input className="mt-2 w-full rounded-md border border-line bg-surface px-2 py-1" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Reason if you turn it down (optional)" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void act(m.id, "approve")}><Check className="size-4" aria-hidden /> Keep it</button>
                    <button type="button" className={quietBtn} disabled={Boolean(busy)} onClick={() => void act(m.id, "reject")}><X className="size-4" aria-hidden /> Turn down</button>
                  </div>
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={quietBtn} disabled={Boolean(busy) || Boolean(p)} onClick={() => void propose(m.id)}><Sparkles className="size-4" aria-hidden /> {busy === m.id ? "Working…" : "Improve"}</button>
                <button type="button" className={quietBtn} onClick={() => setOpen(open === m.id ? null : m.id)}>{open === m.id ? "Hide skill" : "Skill & versions"}</button>
              </div>
              {open === m.id && s ? (
                <div className="mt-2 flex flex-col gap-2">
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-bg p-2 text-[0.75rem]">{view?.id === m.id ? view.text : s.text}</pre>
                  <div className="flex flex-wrap gap-1">
                    {s.versions.map((v) => (
                      <span key={v} className="flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[0.75rem]">
                        <button type="button" className="underline" onClick={async () => { const r = await readV({ data: { member: m.id, version: v } }).catch(() => null); if (r?.ok) setView({ id: m.id, v, text: r.text }); }}>v{v}{v === s.version ? " (now)" : ""}</button>
                        {v !== s.version ? <button type="button" aria-label={`Go back to v${v}`} title={`Go back to v${v}`} disabled={Boolean(busy)} onClick={() => void act(m.id, "restore", v)}><RotateCcw className="size-3" aria-hidden /></button> : null}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              {msg[m.id] ? <p className="mt-2 text-muted">{msg[m.id]}</p> : null}
            </li>
          );
        })}
      </ul>
      <p className="text-[0.75rem] text-muted">Files: Tables/Team/Skills/ (every version) and Tables/Team/data/feedback.jsonl. Phone: /improve writer, /yes writer, /no writer why, /scores.</p>
    </Panel>
  );
}
