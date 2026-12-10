import { useState } from "react";
import { field, quietBtn } from "@/components/paperloop/ui";
import { useDesk } from "@/lib/carousel/store";
import {
  BOX_TYPES,
  BUILT_IN_FLOWS,
  BUILTIN_INFO,
  boxTitle,
  flowWarnings,
  insertBox,
  moveBox,
  newBox,
  newId,
  removeBox,
  updateBox,
  type Box,
  type BoxKind,
  type Workflow,
} from "@/lib/carousel/workflow";
import { NAME } from "@/lib/carousel/engines";
import type { Options } from "@/lib/carousel/types";

const KIND_MARK: Record<BoxKind, string> = { builtin: "●", rule: "§", ai: "✎", review: "✓", gate: "◇", pause: "‖" };

function builtinSummary(step: string, o: Options): string {
  if (step === "sources") return o.sources === "none" ? "No sources (cheapest)" : `${o.sources === "news" ? "Always news" : "Links, or news if none"} · ${o.articles} article(s) · fact check ${o.factCheck}`;
  if (step === "write") return `${o.outputs.length} output(s) · ${o.tone}, ${o.style} · ${o.variations} version(s)`;
  if (step === "keywords") return "Card 00 picks, or automatic from the topic";
  return BUILTIN_INFO[step as keyof typeof BUILTIN_INFO]?.note ?? "";
}

/** Card 05: the editable flowchart. */
export function FlowEditor() {
  const desk = useDesk();
  const flow = desk.flow;
  const mine = desk.flows;
  const isMine = mine.some((f) => f.id === flow.id);
  const [adding, setAdding] = useState<number | null>(null);
  const [name, setName] = useState("");
  const warnings = flowWarnings(flow);
  const all = [...mine, ...BUILT_IN_FLOWS];

  const set = (f: Workflow) => desk.patch({ flow: f });

  function save() {
    if (isMine) desk.patch({ flows: mine.map((f) => (f.id === flow.id ? flow : f)) });
  }
  function saveAs() {
    const n = name.trim() || (flow.builtIn ? `${flow.name} (mine)` : `${flow.name} copy`);
    const copy: Workflow = { ...flow, id: newId("flow"), name: n.slice(0, 40), builtIn: undefined };
    desk.patch({ flows: [copy, ...mine].slice(0, 30), flow: copy });
    setName("");
  }

  return (
    <section className="sheet regmark flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 sm:col-span-2" aria-label="Step 5: Flow">
      <div className="flex items-baseline gap-3 pr-8">
        <span className="font-mono text-[0.6875rem] tabular-nums text-muted">05</span>
        <h2 className="font-display text-3xl italic leading-none">Flow</h2>
      </div>
      <p className="label -mt-2">The order your job runs in · add rules and steps anywhere with ⊕</p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1.5">
          <span className="label">Flow</span>
          <select
            className={`${field} py-2 font-mono text-sm`}
            value={all.some((f) => f.id === flow.id) ? flow.id : ""}
            onChange={(e) => {
              const f = all.find((x) => x.id === e.target.value);
              if (f) set(structuredClone(f));
            }}
          >
            {all.some((f) => f.id === flow.id) ? null : <option value="">{flow.name} (unsaved)</option>}
            {mine.length ? (
              <optgroup label="My flows">
                {mine.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
            <optgroup label="Built-in">
              {BUILT_IN_FLOWS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        {isMine ? (
          <button type="button" className={`${quietBtn} min-h-10`} onClick={save}>
            Save
          </button>
        ) : null}
        <input className={`${field} min-w-0 max-w-48 flex-1 py-2 font-mono text-sm`} placeholder="New flow name…" aria-label="New flow name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button type="button" className={`${quietBtn} min-h-10`} onClick={saveAs}>
          Save as new
        </button>
        {isMine ? (
          <button
            type="button"
            className={`${quietBtn} min-h-10 border-line`}
            onClick={() => desk.patch({ flows: mine.filter((f) => f.id !== flow.id), flow: structuredClone(BUILT_IN_FLOWS[0]) })}
          >
            Delete
          </button>
        ) : null}
      </div>

      <ol className="flex flex-col" aria-label="Flow steps">
        <AddPoint index={0} open={adding === 0} onOpen={setAdding} onAdd={(b) => (set(insertBox(flow, 0, b)), setAdding(null))} />
        {flow.boxes.map((box, i) => (
          <li key={box.id} className="flex flex-col">
            <BoxCard
              box={box}
              n={i + 1}
              total={flow.boxes.length}
              options={desk.options}
              reviewer={NAME[desk.roles.understand]}
              onChange={(patch) => set(updateBox(flow, box.id, patch))}
              onMove={(d) => set(moveBox(flow, box.id, d))}
              onRemove={() => set(removeBox(flow, box.id))}
            />
            <AddPoint index={i + 1} open={adding === i + 1} onOpen={setAdding} onAdd={(b) => (set(insertBox(flow, i + 1, b)), setAdding(null))} />
          </li>
        ))}
      </ol>

      {warnings.length ? (
        <ul className="flex flex-col gap-1 rounded-lg border border-clay/60 bg-bg p-3 font-mono text-[0.75rem] text-clay">
          {warnings.map((w) => (
            <li key={w}>! {w}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-[0.75rem] text-muted">
        Always on, whatever the flow: affiliate disclosure, fact-check labels, no invented facts, and nothing is posted
        without asking you.
      </p>
    </section>
  );
}

function AddPoint({ index, open, onOpen, onAdd }: { index: number; open: boolean; onOpen: (i: number | null) => void; onAdd: (b: Box) => void }) {
  return (
    <div className="flex flex-col items-center">
      <span aria-hidden="true" className="h-3 w-px bg-ink/40" />
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Add a step at position ${index + 1}`}
        onClick={() => onOpen(open ? null : index)}
        className={`grid size-7 place-items-center rounded-full border font-mono text-sm leading-none transition-colors ${open ? "border-ink bg-ink text-bg" : "border-ink/50 bg-surface text-ink hover:border-ink"}`}
      >
        {open ? "×" : "+"}
      </button>
      <span aria-hidden="true" className="h-3 w-px bg-ink/40" />
      {open ? (
        <div className="mb-2 grid w-full gap-2 rounded-lg border border-ink bg-bg p-2 sm:grid-cols-5">
          {BOX_TYPES.map((t) => (
            <button
              key={t.kind}
              type="button"
              onClick={() => onAdd(newBox(t.kind))}
              className="flex flex-col items-start gap-1 rounded-md border border-line bg-surface p-2 text-left hover:border-ink"
            >
              <span className="font-mono text-[0.75rem] uppercase tracking-[0.06em]">
                {KIND_MARK[t.kind]} {t.title}
              </span>
              <span className="text-[0.75rem] text-muted">{t.note}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function BoxCard({
  box,
  n,
  total,
  options,
  reviewer,
  onChange,
  onMove,
  onRemove,
}: {
  box: Box;
  n: number;
  total: number;
  options: Options;
  reviewer: string;
  onChange: (patch: Partial<Box>) => void;
  onMove: (d: number) => void;
  onRemove: () => void;
}) {
  const custom = box.kind !== "builtin";
  const small = `${field} py-1.5 font-mono text-[0.8125rem]`;
  const inline = `${field.replace("w-full", "")} w-auto py-1.5 font-mono text-[0.8125rem]`;
  const canRemove = !(box.kind === "builtin" && box.step === "write");
  return (
    <div className={`rounded-lg border p-3 transition-opacity ${box.enabled ? "" : "opacity-50"} ${custom ? "border-ink border-dashed bg-bg" : "border-ink/70 bg-surface"}`}>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[0.6875rem] tabular-nums text-muted">{String(n).padStart(2, "0")}</span>
        <span aria-hidden="true" className="font-mono text-sm">
          {KIND_MARK[box.kind]}
        </span>
        <p className="flex-1 font-display text-xl italic leading-none">{boxTitle(box)}</p>
        <button
          type="button"
          role="switch"
          aria-checked={box.enabled}
          aria-label={`${boxTitle(box)} on or off`}
          onClick={() => onChange({ enabled: !box.enabled })}
          className={`relative h-5 w-9 shrink-0 rounded-full border border-ink ${box.enabled ? "bg-cobalt" : "bg-surface"}`}
        >
          <span className={`absolute top-0.5 size-3.5 rounded-full bg-ink transition-[left] ${box.enabled ? "left-[18px]" : "left-0.5"}`} />
        </button>
        <button type="button" className="px-1 font-mono text-sm disabled:opacity-30" disabled={n === 1} aria-label="Move up" onClick={() => onMove(-1)}>
          ↑
        </button>
        <button type="button" className="px-1 font-mono text-sm disabled:opacity-30" disabled={n === total} aria-label="Move down" onClick={() => onMove(1)}>
          ↓
        </button>
        {canRemove ? (
          <button type="button" className="px-1 font-mono text-sm text-muted hover:text-clay" aria-label={`Remove ${boxTitle(box)}`} onClick={onRemove}>
            ×
          </button>
        ) : null}
      </div>

      <div className="mt-2 pl-8">
        {box.kind === "builtin" ? <p className="text-sm text-muted">{builtinSummary(box.step, options)}</p> : null}
        {box.kind === "rule" ? (
          <input
            className={small}
            value={box.text}
            maxLength={300}
            placeholder="e.g. Never mention prices · Always mention KitchenLab · Hinglish only"
            onChange={(e) => onChange({ text: e.target.value })}
            aria-label="Rule"
          />
        ) : null}
        {box.kind === "ai" ? (
          <textarea
            className={`${small} min-h-16`}
            value={box.instruction}
            maxLength={500}
            placeholder="e.g. Turn every hook into a question · Make the X thread punchier · Add one practical tip"
            onChange={(e) => onChange({ instruction: e.target.value })}
            aria-label="Instruction"
          />
        ) : null}
        {box.kind === "review" ? (
          <p className="text-sm text-muted">
            {reviewer} (your Reading & planning engine) checks facts against sources, SEO rules, disclosure, platform limits
            and your rules, then fixes what's wrong.
          </p>
        ) : null}
        {box.kind === "gate" ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>If</span>
            <select className={inline} value={box.check} onChange={(e) => onChange({ check: e.target.value as "seoBelow" | "noSources" })} aria-label="Check">
              <option value="seoBelow">any SEO score is below</option>
              <option value="noSources">no sources were found</option>
            </select>
            {box.check === "seoBelow" ? (
              <input
                className={`${inline} !w-20`}
                type="number"
                min={0}
                max={100}
                value={box.threshold}
                onChange={(e) => onChange({ threshold: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                aria-label="Score threshold"
              />
            ) : null}
            <span>then</span>
            <select className={inline} value={box.action} onChange={(e) => onChange({ action: e.target.value as "fix" | "stop" | "continue" })} aria-label="Action">
              {box.check === "seoBelow" ? <option value="fix">fix it automatically</option> : null}
              <option value="stop">stop the job</option>
              <option value="continue">carry on (just note it)</option>
            </select>
            {box.check === "seoBelow" && box.action === "fix" ? (
              <>
                <span>max</span>
                <select className={inline} value={box.maxTries} onChange={(e) => onChange({ maxTries: Number(e.target.value) })} aria-label="Max tries">
                  {[1, 2, 3].map((t) => (
                    <option key={t} value={t}>
                      {t} {t === 1 ? "try" : "tries"}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
          </div>
        ) : null}
        {box.kind === "pause" ? (
          <input className={small} value={box.message} maxLength={200} onChange={(e) => onChange({ message: e.target.value })} aria-label="Pause message" />
        ) : null}
      </div>
    </div>
  );
}
