import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, FolderOpen, Mic, Send, Smartphone, Users } from "lucide-react";
import { MEMBERS, table, whoName, type ChatMsg, type TableId } from "@/lib/team/team";
import { loadTable, sayAtTable } from "@/lib/team/team.functions";
import { authPayload, hasAnyKey, useDesk } from "@/lib/carousel/store";
import { field } from "./ui";

type SR = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };

const COLORS: Record<string, string> = {
  researcher: "#2563eb",
  writer: "#db2777",
  seo: "#16a34a",
  designer: "#9333ea",
  analyst: "#0891b2",
  factchecker: "#ca8a04",
  producer: "#ea580c",
  critic: "#dc2626",
};

/** The team's group chat at one table. Saved as documents on the laptop; phone messages show up here too. */
export function TableChat({ tableId, compact = false }: { tableId: TableId; compact?: boolean }) {
  const desk = useDesk();
  const load = useServerFn(loadTable);
  const say = useServerFn(sayAtTable);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [day, setDay] = useState("");
  const [today, setToday] = useState("");
  const [folder, setFolder] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [warn, setWarn] = useState("");
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SR | null>(null);
  const t = table(tableId);

  async function refresh(d?: string) {
    const r = await load({ data: { table: tableId, day: d } }).catch(() => null);
    if (!r?.ok) {
      setErr(r && !r.ok ? r.error : "Couldn't open the chat. Is Paperloop running?");
      return;
    }
    setErr("");
    setChat(r.chat);
    setDays(r.days);
    setDay(r.day);
    if (!d) setToday(r.day);
    setFolder(r.folder);
  }

  useEffect(() => {
    void refresh();
  }, [tableId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Messages from the phone land in the same files: look for them every few seconds while today's chat is open.
  useEffect(() => {
    if (!day || day !== today || busy) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(day);
    }, 8000);
    return () => window.clearInterval(id);
  }, [day, today, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [chat.length, busy]);

  async function send() {
    const msg = text.trim();
    if (!msg || busy) return;
    setBusy(true);
    setErr("");
    setWarn("");
    setText("");
    if (day !== today) setDay(today);
    // Show the owner's line straight away; the saved copy replaces it when the team answers.
    setChat((c) => [...(day === today ? c : []), { id: "pending", at: Date.now(), who: "owner", text: msg, via: "app" }]);
    const r = await say({ data: { table: tableId, text: msg, ...(hasAnyKey(desk) ? authPayload(desk, desk.customModel.trim() || desk.model) : {}) } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      setText(msg);
    } else if (!r.saved) setWarn(`Couldn't save to the laptop folder (${folder || "Documents/Paperloop"}). The chat shows here but may be lost.`);
    await refresh();
  }

  function mic() {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) return setErr("This browser can't listen. Try Chrome.");
    if (listening) return recRef.current?.stop();
    const rec = new Rec();
    rec.lang = /hindi|hinglish/i.test(desk.options.language ?? "") ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => setText((x) => `${x} ${Array.from(e.results).map((r) => r[0].transcript).join(" ")}`.trim());
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  const pastDay = day && today && day !== today;

  return (
    <section aria-label={`Team chat at the ${t.name} table`} className="sheet flex min-w-0 flex-col overflow-hidden rounded-lg border border-ink/80 bg-surface">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Users className="size-4 shrink-0" aria-hidden />
        <h2 className="min-w-0 flex-1 text-base font-bold">Team chat · {t.name}</h2>
        {days.length > 1 ? (
          <select className="rounded-md border border-line bg-surface px-2 py-1 text-sm" value={day} onChange={(e) => void refresh(e.target.value)} aria-label="Chat day">
            {days.map((d) => (
              <option key={d} value={d}>
                {d === today ? "Today" : d}
              </option>
            ))}
          </select>
        ) : null}
      </header>

      <div className={`flex flex-col gap-3 overflow-y-auto px-4 py-4 ${compact ? "max-h-[50vh]" : "max-h-[60vh] min-h-64"}`} aria-live="polite">
        {!chat.length && !busy ? (
          <p className="text-sm text-muted">
            Talk to the team here. They answer like a group chat: the right specialists step in, and the Critic checks anything they make. Name someone with @writer, @seo, @critic… Tell them what you like or don't, and they remember it.
          </p>
        ) : null}
        {chat.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
        {busy ? <p className="text-sm text-muted">The team is answering… (each member uses its own AI app, so this can take a minute)</p> : null}
        <div ref={endRef} />
      </div>

      <div className="flex flex-col gap-2 border-t border-line p-3">
        {pastDay ? (
          <button type="button" className="self-start text-sm font-semibold underline" onClick={() => void refresh()}>
            Back to today's chat
          </button>
        ) : null}
        <div className="flex flex-wrap gap-1" aria-label="Ask one member">
          {MEMBERS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setText((x) => (x.includes(`@${m.id}`) ? x : `@${m.id} ${x}`.trimEnd() + " "))}
              className="rounded-full border border-line px-2.5 py-1 text-[0.75rem] font-semibold hover:border-ink"
              title={m.craft}
            >
              @{m.id}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea
            className={`${field} min-h-12 flex-1 resize-y py-2`}
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={`Say something to the team at ${t.name}…`}
            aria-label="Message"
          />
          <button type="button" onClick={mic} aria-label={listening ? "Stop listening" : "Speak"} aria-pressed={listening} className={`grid size-12 shrink-0 place-items-center rounded-lg border ${listening ? "border-clay bg-clay text-white" : "border-line"}`}>
            <Mic className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={() => void send()} disabled={busy || !text.trim()} aria-label="Send" className="grid size-12 shrink-0 place-items-center rounded-lg bg-cobalt text-on-cobalt disabled:opacity-40">
            <Send className="size-5" aria-hidden />
          </button>
        </div>
        {err ? <p className="text-sm text-clay">{err}</p> : null}
        {warn ? <p className="text-sm text-clay">{warn}</p> : null}
        {folder ? (
          <p className="flex items-center gap-1.5 text-[0.75rem] text-muted">
            <FolderOpen className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 break-all">
              Saved as documents in {folder}/Tables/{t.name}/
            </span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Bubble({ m }: { m: ChatMsg }) {
  if (m.who === "owner")
    return (
      <div className="flex flex-col items-end gap-0.5">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-cobalt px-3.5 py-2 text-sm text-on-cobalt">{m.text}</p>
        <span className="flex items-center gap-1 text-[0.6875rem] text-muted">
          {m.via === "phone" ? <Smartphone className="size-3" aria-label="from phone" /> : null}
          {time(m.at)}
        </span>
      </div>
    );
  if (m.who === "system") return <p className="rounded-md bg-bg px-3 py-2 text-[0.8125rem] text-clay">{m.text}</p>;
  return (
    <div className="flex max-w-[92%] gap-2">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-[0.75rem] font-bold text-white" style={{ background: COLORS[m.who] ?? "#555" }} aria-hidden>
        {whoName(m.who).slice(0, 2)}
      </span>
      <div className="min-w-0">
        <p className="text-[0.75rem] font-semibold">
          {whoName(m.who)} <span className="font-normal text-muted">{m.app ? `· ${m.app} · ` : "· "}{time(m.at)}</span>
        </p>
        <p className="whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-bg px-3.5 py-2 text-sm">{m.text}</p>
      </div>
    </div>
  );
}

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A fold-out team chat for rooms (closed by default so the room stays tidy). */
export function TableChatCard({ tableId }: { tableId: TableId }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="sheet flex min-h-11 items-center gap-2 rounded-lg border border-ink/80 bg-surface px-4 text-left text-sm font-bold">
        <Users className="size-4" aria-hidden />
        <span className="flex-1">Team chat at this table</span>
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? <TableChat tableId={tableId} compact /> : null}
    </div>
  );
}
