import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Eye, Trash2, Vote } from "lucide-react";
import { MEMBERS, member, type MemberId } from "@/lib/team/team";
import { VOTE_KINDS, entryName, tally, verdictLine, type BoardRow, type Round, type VoteKind } from "@/lib/team/vote";
import { dropVoteFn, ownerVoteFn, roundsFn, startVoteFn } from "@/lib/team/team.functions";
import { Panel } from "./ws-ui";
import { field, quietBtn } from "./ui";

/** Voting table: members show their skills, everyone votes blind, the owner votes last with a reason. */
export function VotingRoom() {
  const list = useServerFn(roundsFn);
  const start = useServerFn(startVoteFn);
  const vote = useServerFn(ownerVoteFn);
  const drop = useServerFn(dropVoteFn);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [kind, setKind] = useState<VoteKind>("compete");
  const [topic, setTopic] = useState("");
  const [picked, setPicked] = useState<MemberId[]>(["writer", "seo", "researcher"]);
  const [subject, setSubject] = useState<MemberId>("writer");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  async function refresh() {
    const r = await list().catch(() => null);
    if (!r?.ok) return setErr("Couldn't reach Paperloop on this computer.");
    setRounds(r.rounds);
    setBoard(r.board);
  }
  useEffect(() => {
    void refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function go() {
    setBusy(true);
    setErr("");
    setNote("");
    const r = await start({ data: { kind, topic, members: picked, subject } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy(false);
    if (!r.ok) setErr(r.error);
    await refresh();
  }

  const waiting = rounds.filter((r) => r.status === "waiting");
  const done = rounds.filter((r) => r.status === "done");

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">Voting table</h1>
        <p className="max-w-2xl text-sm text-muted">
          Test the team. They do the job, the answers are shown blind (A, B, C), every member votes alone without seeing the others, and you vote last with your reason. Your reason goes into their notebooks, so this is how each specialist gets better at what you want.
        </p>
      </header>
      {err ? <p className="text-sm text-clay">{err}</p> : null}
      {note ? <p className="text-sm">{note}</p> : null}

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="New round">
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Kind of round">
              {VOTE_KINDS.filter((k) => k.id !== "skill").map((k) => (
                <label key={k.id} className={`flex cursor-pointer gap-2 rounded-lg border p-2 text-sm ${kind === k.id ? "border-ink" : "border-line"}`}>
                  <input type="radio" name="vote-kind" checked={kind === k.id} onChange={() => setKind(k.id)} />
                  <span>
                    <b>{k.name}</b> <span className="text-muted">· {k.about}</span>
                  </span>
                </label>
              ))}
              <p className="text-[0.75rem] text-muted">"Old vs new skill" rounds start by themselves when the Improver proposes a change (Team room).</p>
            </div>
            {kind === "compete" ? (
              <fieldset className="flex flex-wrap gap-1">
                <legend className="mb-1 text-[0.8125rem] font-semibold">Who competes (2–6)</legend>
                {MEMBERS.map((m) => {
                  const on = picked.includes(m.id);
                  return (
                    <button key={m.id} type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id].slice(0, 6)))} className={`rounded-full border px-3 py-1 text-[0.8125rem] font-semibold ${on ? "border-ink bg-ink text-bg" : "border-line"}`}>
                      {m.name}
                    </button>
                  );
                })}
              </fieldset>
            ) : (
              <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
                Member to test
                <select className={`${field} py-2 font-normal`} value={subject} onChange={(e) => setSubject(e.target.value as MemberId)}>
                  {MEMBERS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.craft}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
              {kind === "quiz" ? "Question (optional)" : "The job"}
              <textarea className={`${field} min-h-16 py-2 font-normal`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={kind === "quiz" ? "e.g. How do you pick a thumbnail colour?" : "e.g. Hook for a ₹999 air fryer Reel"} />
            </label>
            <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-cobalt px-4 font-bold text-on-cobalt disabled:opacity-40" disabled={busy || (kind === "compete" && picked.length < 2)} onClick={() => void go()}>
              <Vote className="size-4" aria-hidden /> {busy ? "Answers and votes coming in… (a few minutes)" : "Start the round"}
            </button>
          </Panel>

          <Panel title="Scoreboard">
            <Board rows={board} />
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {waiting.map((r) => (
            <RoundCard
              key={r.id}
              r={r}
              onVote={async (pick, reason) => {
                const x = await vote({ data: { id: r.id, pick, reason } }).catch(() => null);
                if (!x?.ok) setErr(x && !x.ok ? x.error : "Couldn't save your vote.");
                else setNote(x.note || verdictLine(x.round));
                await refresh();
              }}
              onDrop={async () => {
                await drop({ data: { id: r.id } }).catch(() => null);
                await refresh();
              }}
            />
          ))}
          {!waiting.length ? <p className="text-sm text-muted">No round waiting for your vote.</p> : null}
          {done.length ? (
            <Panel title="Finished rounds">
              <ul className="flex flex-col gap-3">
                {done.slice(0, 15).map((r) => (
                  <li key={r.id} className="rounded-md border border-line p-2 text-sm">
                    <p className="font-semibold">{VOTE_KINDS.find((k) => k.id === r.kind)?.name} · {new Date(r.at).toLocaleDateString()}</p>
                    <p className="text-muted">{r.task.slice(0, 140)}</p>
                    <p>{verdictLine(r)}</p>
                    <p className="text-[0.75rem] text-muted">{r.entries.map((e) => `${e.label} = ${entryName(e)}`).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function RoundCard({ r, onVote, onDrop }: { r: Round; onVote: (pick: string, reason: string) => Promise<void>; onDrop: () => Promise<void> }) {
  const [pick, setPick] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [showVotes, setShowVotes] = useState(false);
  const t = tally(r);
  const quiz = r.kind === "quiz";
  return (
    <Panel title={`${VOTE_KINDS.find((k) => k.id === r.kind)?.name}${r.subject ? ` · ${member(r.subject).name}` : ""}`} action={<button type="button" className={quietBtn} onClick={() => void onDrop()} aria-label="Drop this round"><Trash2 className="size-4" aria-hidden /></button>}>
      <p className="text-sm"><b>Job:</b> {r.task}</p>
      <ul className="flex flex-col gap-3">
        {r.entries.map((e) => {
          const row = t.rows.find((x) => x.label === e.label);
          return (
            <li key={e.label} className={`rounded-lg border p-3 ${pick === e.label ? "border-ink" : "border-line"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-ink font-bold text-bg">{e.label}</span>
                <span className="text-[0.75rem] text-muted">{row ? `${row.votes} team ${row.votes === 1 ? "vote" : "votes"} · ${row.avg}/10` : ""}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{e.text}</p>
              <button type="button" aria-pressed={pick === e.label} onClick={() => setPick(e.label)} className={`mt-2 rounded-full border px-3 py-1 text-[0.8125rem] font-semibold ${pick === e.label ? "border-ink bg-ink text-bg" : "border-line"}`}>
                {quiz ? "Judge this answer" : `My vote: ${e.label}`}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="flex items-center gap-1 self-start text-sm underline" onClick={() => setShowVotes((s) => !s)}>
        <Eye className="size-4" aria-hidden /> {showVotes ? "Hide" : "See"} the team's votes{t.teamPick ? ` (team pick: ${t.teamPick}${t.split ? ", split" : ""})` : ""}
      </button>
      {showVotes ? (
        <ul className="flex flex-col gap-1 text-sm">
          {r.ballots.map((b) => (
            <li key={b.voter}>
              <b>{member(b.voter).name}</b> → {b.pick}: {b.why} <span className="text-muted">({b.marks.map((m) => `${m.label} ${m.score}`).join(", ")})</span>
            </li>
          ))}
          {r.failed.map((f) => (
            <li key={f.who} className="text-clay">{f.who}: {f.error}</li>
          ))}
        </ul>
      ) : null}
      <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold">
        {quiz ? "Your verdict" : "Why (this is what they learn from)"}
        <input className={`${field} py-2 font-normal`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={quiz ? "e.g. Good, but too generic for India" : "e.g. It names the price"} />
      </label>
      <button type="button" disabled={!pick || saving} className="min-h-11 rounded-lg bg-cobalt px-4 font-bold text-on-cobalt disabled:opacity-40" onClick={async () => { setSaving(true); await onVote(pick, reason); setSaving(false); }}>
        {saving ? "Saving…" : pick ? `Final vote: ${pick} · reveal names` : "Pick one first"}
      </button>
    </Panel>
  );
}

function Board({ rows }: { rows: BoardRow[] }) {
  const any = rows.some((r) => r.entered || r.voted);
  if (!any) return <p className="text-sm text-muted">Empty until you finish a round.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-[0.75rem] text-muted">
        <tr>
          <th className="py-1">Member</th>
          <th>Won</th>
          <th>Avg score</th>
          <th title="How often their vote matched yours">Votes like you</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.member} className="border-t border-line">
            <td className="py-1 font-semibold">{member(r.member).name}</td>
            <td>{r.won}/{r.entered}</td>
            <td>{r.avg || "–"}</td>
            <td>{r.voted ? `${r.agreed}/${r.voted}` : "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
