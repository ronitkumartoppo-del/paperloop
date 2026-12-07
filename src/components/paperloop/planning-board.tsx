import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Cable, CalendarClock, Plus, Save, Trash2, Wand2 } from "lucide-react";
import {
  BOARD_H,
  BOARD_W,
  clampSpot,
  NOTE_COLORS,
  NOTE_H,
  NOTE_HEX,
  NOTE_W,
  SOMEDAY,
  somedaySpot,
  stampText,
  suggestAll,
  suggestStart,
  toggleLink,
  type NoteColor,
  type PlanNote,
} from "@/lib/carousel/planboard";
import { WORKSPACES, type WorkspaceId } from "@/lib/carousel/workspaces";
import { DEFAULT_OPTIONS } from "@/lib/carousel/types";
import { useDesk } from "@/lib/carousel/store";
import { saveFolderText } from "@/lib/files/files.functions";
import { field, quietBtn } from "./ui";
import { newProduct } from "./workspace-tools";

const uid = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const pin = (n: PlanNote) => ({ x: n.x + NOTE_W / 2, y: n.y + 12 });

export function PlanningBoard() {
  const desk = useDesk();
  const saveText = useServerFn(saveFolderText);
  const notes = desk.plans;
  const links = desk.planLinks;
  const [text, setText] = useState("");
  const [color, setColor] = useState<NoteColor>("yellow");
  const [sel, setSel] = useState<string | null>(null);
  const [connect, setConnect] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; x: number; y: number; moved: boolean } | null>(null);
  const [msg, setMsg] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);

  const setNotes = (next: PlanNote[]) => desk.patch({ plans: next });
  const update = (id: string, patch: Partial<PlanNote>) => setNotes(notes.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  const shown = (n: PlanNote) => (drag?.id === n.id ? { ...n, x: drag.x, y: drag.y } : n);
  const selected = notes.find((n) => n.id === sel) ?? null;

  function add(t: string, c: NoteColor = color, ws?: WorkspaceId) {
    const v = t.trim();
    if (!v) return;
    const n: PlanNote = { id: uid(), text: v.slice(0, 400), color: c, ...somedaySpot(notes), ...(ws ? { ws } : {}), createdAt: Date.now() };
    setNotes([...notes, n]);
    setSel(n.id);
  }

  function remove(id: string) {
    desk.patch({ plans: notes.filter((n) => n.id !== id), planLinks: links.filter((l) => l.a !== id && l.b !== id) });
    setSel(null);
  }

  /** Accept one or many dates in a single save (so none overwrite each other). */
  function acceptMany(list: { n: PlanNote; date: string; why: string }[]) {
    const by = new Map(list.map((x) => [x.n.id, x.date]));
    const plans = useDesk.getState().plans.map((n) => (by.has(n.id) ? { ...n, start: by.get(n.id), suggest: undefined } : n));
    desk.patch({ plans });
    desk.addWork(list.map(({ n, date, why }) => ({ ws: n.ws ?? "products", kind: "Planned start", title: n.text.slice(0, 120), body: why || "Planned on the Planning board.", date })));
    for (const w of useDesk.getState().work.slice(0, list.length)) desk.updateWork(w.id, { status: "scheduled" });
  }
  const accept = (n: PlanNote, date: string, why = "") => acceptMany([{ n, date, why }]);

  function onPointerDown(e: RPointerEvent, n: PlanNote) {
    if ((e.target as HTMLElement).closest("button, textarea, input, select")) return;
    if (connect) {
      if (!from) setFrom(n.id);
      else {
        desk.patch({ planLinks: toggleLink(links, from, n.id) });
        setFrom(null);
      }
      return;
    }
    const r = boardRef.current!.getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: n.id, dx: e.clientX - r.left - n.x, dy: e.clientY - r.top - n.y, x: n.x, y: n.y, moved: false });
    setSel(n.id);
  }
  function onPointerMove(e: RPointerEvent) {
    if (!drag) return;
    const r = boardRef.current!.getBoundingClientRect();
    const s = clampSpot(e.clientX - r.left - drag.dx, e.clientY - r.top - drag.dy);
    setDrag({ ...drag, ...s, moved: true });
  }
  function onPointerUp() {
    if (drag?.moved) update(drag.id, { x: drag.x, y: drag.y });
    setDrag(null);
  }

  const undated = notes.filter((n) => !n.start);
  const pending = notes.filter((n) => n.suggest);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm font-medium text-muted">Shared room</p>
        <h1 className="font-display text-4xl tracking-tight">Planning board</h1>
        <p className="text-sm text-muted">
          Future ideas. Pin them up, tie related ones with red string, let Paperloop suggest when to start. Today&apos;s ideas live in On the table.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <form
          className="flex min-w-0 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add(text);
            setText("");
          }}
        >
          <input className={`${field} py-2 text-sm`} value={text} onChange={(e) => setText(e.target.value)} placeholder="New idea for later, e.g. Valentine's baking printable" aria-label="New sticky note" />
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Note colour">
            {NOTE_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={c} onClick={() => setColor(c)} className={`size-6 rounded-sm ${c === color ? "ring-2 ring-ink" : "ring-1 ring-line"}`} style={{ background: NOTE_HEX[c] }} />
            ))}
          </div>
          <button type="submit" className={`${quietBtn} min-h-10`} disabled={!text.trim()}>
            <Plus className="size-4" /> Pin it
          </button>
        </form>
        <button
          type="button"
          className={`${quietBtn} min-h-10`}
          disabled={!undated.length}
          onClick={() => {
            setNotes(suggestAll(notes, links, desk.work));
            setMsg(`Suggested a start for ${undated.length} idea${undated.length === 1 ? "" : "s"}. Accept, change or skip each one.`);
          }}
        >
          <Wand2 className="size-4" /> Suggest when
        </button>
        <button type="button" aria-pressed={connect} className={`${quietBtn} min-h-10 ${connect ? "ring-2 ring-clay" : ""}`} onClick={() => (setConnect(!connect), setFrom(null))}>
          <Cable className="size-4" /> {connect ? (from ? "Now click the second note" : "Click the first note") : "Tie with string"}
        </button>
        <button
          type="button"
          className={`${quietBtn} min-h-10`}
          disabled={!notes.length}
          onClick={async () => {
            const r = await saveText({ data: { folder: "Planning board", name: "planning-board.json", text: JSON.stringify({ notes, links }, null, 2) } }).catch(() => null);
            setMsg(r?.ok ? `Saved a copy: ${r.file}` : "Couldn't save to the laptop folder (cloud session?). The board stays saved in the app.");
          }}
        >
          <Save className="size-4" /> Save copy to laptop
        </button>
      </div>
      {msg ? (
        <p className="text-sm text-muted" role="status">
          {msg}
        </p>
      ) : null}

      <div className="overflow-auto rounded-xl border-[14px] shadow-xl" style={{ borderColor: "#6b4423", boxShadow: "inset 0 0 30px rgb(0 0 0 / 0.45), 0 18px 40px -18px rgb(0 0 0 / 0.5)" }}>
        <div
          ref={boardRef}
          className="relative select-none"
          style={{
            width: BOARD_W,
            height: BOARD_H,
            backgroundColor: "#b88a58",
            backgroundImage:
              "radial-gradient(rgb(70 40 15 / 0.22) 1px, transparent 1.6px), radial-gradient(rgb(255 240 210 / 0.14) 1px, transparent 1.6px), radial-gradient(1200px 700px at 30% 20%, rgb(255 230 190 / 0.18), transparent 70%)",
            backgroundSize: "7px 7px, 11px 11px, 100% 100%",
            backgroundPosition: "0 0, 3px 5px, 0 0",
            touchAction: "none",
          }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerDown={(e) => e.target === e.currentTarget && setSel(null)}
          aria-label="Cork board"
        >
          <div
            className="pointer-events-none absolute rounded-md border-2 border-dashed"
            style={{ left: SOMEDAY.x, top: SOMEDAY.y, width: SOMEDAY.w, height: SOMEDAY.h, borderColor: "rgb(255 250 235 / 0.55)" }}
          >
            <span className="absolute -top-3 left-3 rotate-[-2deg] bg-[#f5efe0] px-2 py-0.5 font-mono text-[0.75rem] font-bold tracking-[0.2em] text-[#3a2a1a] shadow">SOMEDAY</span>
          </div>


          {notes.map((raw) => {
            const n = shown(raw);
            const ws = n.ws ? WORKSPACES.find((w) => w.id === n.ws) : null;
            const lifted = drag?.id === n.id;
            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={`Note: ${n.text}`}
                aria-pressed={sel === n.id}
                onPointerDown={(e) => onPointerDown(e, raw)}
                onKeyDown={(e) => e.key === "Enter" && setSel(n.id)}
                className={`absolute flex flex-col px-3 pb-2 pt-6 text-[0.875rem] leading-snug text-[#2b2118] ${connect ? "cursor-crosshair" : "cursor-grab"} ${lifted ? "z-20" : sel === n.id ? "z-10" : ""}`}
                style={{
                  left: n.x,
                  top: n.y,
                  width: NOTE_W,
                  height: NOTE_H,
                  background: `linear-gradient(180deg, ${NOTE_HEX[n.color]} 0%, ${NOTE_HEX[n.color]} 85%, rgb(0 0 0 / 0.06) 100%)`,
                  transform: `rotate(${lifted ? 0 : n.rot}deg) scale(${lifted ? 1.04 : 1})`,
                  boxShadow: lifted ? "0 22px 30px -10px rgb(0 0 0 / 0.55)" : "0 8px 14px -6px rgb(0 0 0 / 0.5)",
                  outline: sel === n.id || from === n.id ? "3px solid #c1121f" : "none",
                  outlineOffset: 2,
                  fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive",
                  transition: lifted ? "none" : "transform 160ms ease, box-shadow 160ms ease",
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-1.5 size-4 -translate-x-1/2 rounded-full"
                  style={{ background: "radial-gradient(circle at 35% 30%, #ff8a8a, #c1121f 55%, #6d0a12)", boxShadow: "0 3px 4px rgb(0 0 0 / 0.45)" }}
                />
                <span className="line-clamp-4 min-h-0 flex-1 break-words">{n.text}</span>
                {ws ? (
                  <span className="text-[0.6875rem] font-semibold" style={{ color: ws.color, fontFamily: "var(--font-sans)" }}>
                    {ws.name}
                  </span>
                ) : null}
                {n.start ? (
                  <span
                    className="absolute -bottom-2 -right-3 rotate-[-8deg] border-2 px-1.5 py-0.5 font-mono text-[0.6875rem] font-bold tracking-wider"
                    style={{ color: "#b3121f", borderColor: "#b3121f", background: "rgb(255 255 255 / 0.55)" }}
                  >
                    {stampText(n.start)}
                  </span>
                ) : n.suggest ? (
                  <span className="absolute -bottom-2 -right-3 rotate-[-6deg] border-2 border-dashed px-1.5 py-0.5 font-mono text-[0.6875rem] font-bold" style={{ color: "#1d4ed8", borderColor: "#1d4ed8", background: "rgb(255 255 255 / 0.7)" }}>
                    {stampText(n.suggest.date).replace("START", "IDEA:")}?
                  </span>
                ) : null}
              </div>
            );
          })}
          <svg className="pointer-events-none absolute inset-0 z-30" width={BOARD_W} height={BOARD_H} aria-hidden="true">
            <defs>
              <filter id="string-shadow" x="-5%" y="-5%" width="110%" height="120%">
                <feDropShadow dx="1" dy="3" stdDeviation="1.6" floodColor="#000" floodOpacity="0.35" />
              </filter>
            </defs>
            {links.map((l) => {
              const a = notes.find((n) => n.id === l.a);
              const b = notes.find((n) => n.id === l.b);
              if (!a || !b) return null;
              const p = pin(shown(a));
              const q = pin(shown(b));
              const sag = 25 + Math.hypot(q.x - p.x, q.y - p.y) * 0.08;
              return <path key={`${l.a}-${l.b}`} d={`M${p.x},${p.y} Q${(p.x + q.x) / 2},${(p.y + q.y) / 2 + sag} ${q.x},${q.y}`} fill="none" stroke="#c1121f" strokeWidth="2.6" strokeLinecap="round" filter="url(#string-shadow)" />;
            })}
          </svg>
          {notes.length === 0 ? (
            <p className="absolute left-1/2 top-1/2 w-80 -translate-x-1/2 -translate-y-1/2 rotate-[-1.5deg] bg-[#f5efe0] p-4 text-center text-sm text-[#3a2a1a] shadow-lg">
              Pin your first future idea above. Drag notes around, tie related ones with string, then press Suggest when.
            </p>
          ) : null}
        </div>
      </div>

      {pending.length ? (
        <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4" aria-label="Suggested start dates">
          <p className="label">Suggested start dates · {pending.length}</p>
          <ul className="flex flex-col divide-y divide-line">
            {pending.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <b>{n.text}</b>
                  <span className="block text-[0.75rem] text-muted">{n.suggest!.why}</span>
                </span>
                <input type="date" className={`${field} w-auto py-1.5 text-sm`} value={n.suggest!.date} onChange={(e) => e.target.value && update(n.id, { suggest: { date: e.target.value, why: "Your pick." } })} aria-label="Start date" />
                <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={() => accept(n, n.suggest!.date, n.suggest!.why)}>
                  Accept
                </button>
                <button type="button" className="text-[0.75rem] text-muted underline" onClick={() => update(n.id, { suggest: undefined })}>
                  Skip
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="self-start text-[0.75rem] font-semibold text-cobalt" onClick={() => acceptMany(pending.map((n) => ({ n, date: n.suggest!.date, why: n.suggest!.why })))}>
            Accept all
          </button>
        </section>
      ) : null}

      {selected ? (
        <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4" aria-label="Selected note">
          <p className="label">Selected note</p>
          <textarea className={`${field} min-h-16 text-sm`} value={selected.text} onChange={(e) => update(selected.id, { text: e.target.value.slice(0, 400) })} aria-label="Note text" />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <select className={`${field} w-auto py-1.5 text-sm`} value={selected.ws ?? ""} onChange={(e) => update(selected.id, { ws: (e.target.value || undefined) as WorkspaceId | undefined })} aria-label="Workspace">
              <option value="">Any workspace</option>
              {WORKSPACES.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            {NOTE_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => update(selected.id, { color: c })} className={`size-6 rounded-sm ${c === selected.color ? "ring-2 ring-ink" : "ring-1 ring-line"}`} style={{ background: NOTE_HEX[c] }} />
            ))}
            <label className="flex items-center gap-1.5">
              <CalendarClock className="size-4" /> Start
              <input
                type="date"
                className={`${field} w-auto py-1.5 text-sm`}
                value={selected.start ?? ""}
                onChange={(e) => (e.target.value ? accept(selected, e.target.value, "Your pick.") : update(selected.id, { start: undefined }))}
                aria-label="Start date"
              />
            </label>
            {!selected.start ? (
              <button type="button" className={`${quietBtn} min-h-9 text-sm`} onClick={() => update(selected.id, { suggest: suggestStart(selected, notes, links, desk.work) })}>
                <Wand2 className="size-4" /> Suggest when
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`${quietBtn} min-h-9 text-sm`}
              onClick={() => {
                desk.addIdea(selected.text, selected.ws);
                remove(selected.id);
                setMsg("Moved to On the table.");
              }}
            >
              → On the table
            </button>
            <button
              type="button"
              className={`${quietBtn} min-h-9 text-sm`}
              onClick={() => {
                desk.saveProduct(newProduct(selected.text.slice(0, 120), "Printable", `From the Planning board${selected.start ? `, start ${selected.start}` : ""}.`));
                setMsg("Added to Products (stage: Idea).");
              }}
            >
              → Product
            </button>
            <button
              type="button"
              className={`${quietBtn} min-h-9 text-sm`}
              onClick={() => {
                desk.patch({ draftTopic: selected.text, options: { ...DEFAULT_OPTIONS, ...desk.options } });
                desk.setTab("ask");
              }}
            >
              → Make posts (Ask)
            </button>
            <button type="button" className="ml-auto flex items-center gap-1 text-sm text-muted hover:text-clay" onClick={() => remove(selected.id)}>
              <Trash2 className="size-4" /> Remove
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
