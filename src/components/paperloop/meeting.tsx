import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { meetingTurn } from "@/lib/carousel/meeting.functions";
import { EMPTY_NOTES, handoffMarkdown, isGo, MEMBERS, NOTE_HEADS, notesMarkdown, type ChatMsg, type Notes } from "@/lib/carousel/meeting";
import { saveProductText } from "@/lib/files/files.functions";
import { authPayload, hasAnyKey, useDesk, type Product } from "@/lib/carousel/store";
import { copyText, field, primaryBtn, quietBtn } from "./ui";
import { Whiteboard, type BoardHandle } from "./whiteboard";

const COLORS: Record<string, string> = {
  strategist: "#3b5bdb",
  buyer: "#2b8a3e",
  designer: "#c2255c",
  writer: "#e67700",
  builder: "#5f3dc4",
  critic: "#c92a2a",
};
const name = (who: string) => (who === "owner" ? "You" : who === "notes" ? "Notetaker" : MEMBERS.find((m) => m.id === who)?.name ?? who);

export function Meeting({ p, save }: { p: Product; save: (patch: Partial<Product>) => void }) {
  const desk = useDesk();
  const turn = useServerFn(meetingTurn);
  const saveText = useServerFn(saveProductText);
  const chat = p.meeting?.chat ?? [];
  const notes = p.meeting?.notes ?? EMPTY_NOTES;
  const [say, setSay] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState("");
  const [showBoard, setShowBoard] = useState(true);
  const board = useRef<BoardHandle | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const ready = hasAnyKey(desk);
  const info = { name: p.name, type: p.type, notes: p.notes, outline: p.outline };

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [chat.length]);

  const put = (c: ChatMsg[], n: Notes, extra: Partial<Product> = {}) => save({ ...extra, meeting: { chat: c.slice(-120), notes: n, went: extra.meeting?.went ?? p.meeting?.went } });

  async function saveFiles(c: ChatMsg[], n: Notes, withPlan: boolean) {
    const out: string[] = [];
    const a = await saveText({ data: { product: p.name, sub: "meetings", name: "meeting-notes.md", text: notesMarkdown(info, n, c) } }).catch(() => null);
    if (a?.ok) out.push(a.file);
    if (withPlan) {
      const b = await saveText({ data: { product: p.name, sub: "build", name: "build-plan.md", text: handoffMarkdown(info, n, c) } }).catch(() => null);
      if (b?.ok) out.push(b.file);
    }
    const bf = await board.current?.save().catch(() => null);
    if (bf) out.push(bf);
    setSaved(out.length ? `Saved: ${out.join(" · ")}` : "Couldn't save to the laptop folder (cloud session or folder blocked). Notes stay in the app.");
  }

  async function round(ownerText?: string) {
    if (busy) return;
    const go = ownerText ? isGo(ownerText) : false;
    let c = chat;
    if (ownerText?.trim()) {
      c = [...chat, { who: "owner", text: ownerText.trim(), at: Date.now() }];
      put(c, notes);
      setSay("");
    }
    setBusy(true);
    setErr("");
    const snap = showBoard ? await board.current?.snapshot().catch(() => null) : null;
    const r = await turn({ data: { ...authPayload(desk, desk.customModel.trim() || desk.model), product: info, chat: c, notes, go, board: snap ?? null } }).catch(
      (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }),
    );
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    for (const e of r.engines) desk.track(e, Boolean(r.note));
    const now = Date.now();
    const next: ChatMsg[] = [...c, ...r.messages.map((m, i) => ({ ...m, at: now + i }))];
    for (const m of r.messages) if (m.sample) desk.addWork([{ ws: "products", kind: `Meeting sample (${m.sample.kind})`, title: `${p.name}: ${m.sample.title}`, body: m.sample.content }]);
    if (go) {
      const decided = r.notes.decided.length ? `\n\nMEETING DECIDED:\n${r.notes.decided.map((d) => `- ${d}`).join("\n")}` : "";
      await saveFiles(next, r.notes, true);
      save({ meeting: { chat: next.slice(-120), notes: r.notes, went: true }, notes: `${p.notes}${decided}`.trim().slice(-5000) });
      desk.addWork([{ ws: "products", kind: "Build plan", title: p.name, body: handoffMarkdown(info, r.notes, next) }]);
    } else put(next, r.notes);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={quietBtn} onClick={() => setShowBoard(!showBoard)}>
          {showBoard ? "Hide board" : "Show board"}
        </button>
        <button type="button" className={quietBtn} onClick={() => void saveFiles(chat, notes, false)} disabled={!chat.length}>
          Save notes to laptop
        </button>
        {chat.length ? (
          <button
            type="button"
            className="text-[0.75rem] text-muted underline"
            onClick={() => window.confirm("Start a fresh meeting? This chat is cleared here (saved files stay).") && save({ meeting: { chat: [], notes: EMPTY_NOTES } })}
          >
            New meeting
          </button>
        ) : null}
        {saved ? <span className="min-w-0 flex-1 truncate text-[0.75rem] text-muted">{saved}</span> : null}
      </div>

      {showBoard ? <Whiteboard product={p.name} onHandle={(h) => (board.current = h)} /> : null}

      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <section className="flex flex-col gap-3" aria-label="Team chat">
          <div className="flex max-h-[34rem] min-h-48 flex-col gap-2 overflow-y-auto rounded-lg bg-bg p-3">
            {chat.length === 0 ? (
              <p className="text-sm text-muted">
                Six members: {MEMBERS.map((m) => m.name).join(", ")}. Short messages, real talk. They read your board, make quick samples and the Critic
                tests each one. Say <b>go</b> in plain words when you're happy.
              </p>
            ) : null}
            {chat.map((m, i) => (
              <Bubble key={`${m.at}-${i}`} m={m} />
            ))}
            {busy ? <p className="text-sm text-muted">Team is typing…</p> : null}
            <div ref={end} />
          </div>
          {err ? <p className="text-sm text-clay">{err}</p> : null}
          {!ready ? <p className="text-sm text-muted">Add a Gemini, Groq or NVIDIA key first (Brief tab).</p> : null}
          {chat.length === 0 ? (
            <button type="button" className={primaryBtn} disabled={!ready || busy} onClick={() => void round()}>
              Start the meeting
            </button>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void round(say);
              }}
            >
              <input className={`${field} py-2 text-sm`} value={say} onChange={(e) => setSay(e.target.value)} placeholder="Say anything… e.g. make it A5, or go" aria-label="Your message" />
              <button type="submit" className={primaryBtn} disabled={!ready || busy || !say.trim()}>
                Send
              </button>
              <button type="button" className={quietBtn} disabled={!ready || busy} onClick={() => void round()} title="Let the team keep talking">
                Keep talking
              </button>
            </form>
          )}
          {p.meeting?.went ? (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-bg p-3 text-sm">
              <span className="min-w-0 flex-1">You said go. The build plan for Claude Code is in the product&apos;s build folder (and in the Products library).</span>
              <button type="button" className={primaryBtn} onClick={() => save({ stage: "build" })}>
                Go to Build →
              </button>
            </div>
          ) : null}
        </section>

        <aside className="flex flex-col gap-3 rounded-lg border border-line p-3" aria-label="Meeting notes">
          <p className="label">Notetaker · live</p>
          {NOTE_HEADS.map((h) => (
            <div key={h.id}>
              <p className="text-[0.75rem] font-bold">{h.label}</p>
              {notes[h.id].length ? (
                <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-4 text-[0.8125rem]">
                  {notes[h.id].map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-[0.75rem] text-muted">—</p>
              )}
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}

function Bubble({ m }: { m: ChatMsg }) {
  const own = m.who === "owner";
  const badge = m.check === "pass" ? "✅ passed" : m.check === "fail" ? "❌ failed" : m.check === "fix" ? "🔧 fix" : "";
  return (
    <div className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${own ? "bg-ink text-surface" : "bg-surface shadow-sm"}`}>
        {!own ? (
          <p className="text-[0.6875rem] font-bold" style={{ color: COLORS[m.who] ?? "inherit" }}>
            {name(m.who)} {badge ? <span className="font-semibold text-muted">· {badge}</span> : null}
          </p>
        ) : null}
        <p>{m.text}</p>
        {m.sample ? (
          <details className="mt-2 rounded-md border border-line bg-bg px-2 py-1.5" open={m.sample.kind !== "handoff"}>
            <summary className="cursor-pointer text-[0.75rem] font-semibold">
              {m.sample.kind === "handoff" ? "Spec for Claude Code" : m.sample.kind === "image" ? "Image prompt" : "Sample"}: {m.sample.title}
            </summary>
            <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap font-sans text-[0.8125rem]">{m.sample.content}</pre>
            <button type="button" className="mt-1 text-[0.75rem] font-semibold text-cobalt" onClick={() => void copyText(m.sample!.content)}>
              Copy
            </button>
          </details>
        ) : null}
      </div>
    </div>
  );
}
