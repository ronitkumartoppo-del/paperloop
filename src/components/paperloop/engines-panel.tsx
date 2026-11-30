import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { field } from "@/components/paperloop/ui";
import { GROQ_MODELS, NAME, NIM_MODELS, ROLES, type EngineId } from "@/lib/carousel/engines";
import { useDesk } from "@/lib/carousel/store";

const ok = (k: string) => k.trim().length >= 10;

function KeyField({ id, label, value, onChange, placeholder, link, linkText }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; link: string; linkText: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label} ·{" "}
        <a className="underline normal-case tracking-normal" href={link} target="_blank" rel="noreferrer">
          {linkText}
        </a>
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.slice(0, 200))}
          placeholder={placeholder}
          className={`${field} font-mono text-sm`}
        />
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-ink/80 bg-surface"
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
}

/** Groq + NVIDIA keys, which engine does which job, and today's usage. Sits under the Gemini key on the Brief tab. */
export function EnginesPanel() {
  const desk = useDesk();
  const today = new Date().toISOString().slice(0, 10);
  const u = desk.usage.day === today ? desk.usage : { gemini: 0, groq: 0, nim: 0, images: 0, switches: 0 };
  const have: Record<EngineId, boolean> = { gemini: ok(desk.apiKey), groq: ok(desk.groqKey), nim: ok(desk.nimKey) };
  const select = `${field} py-2 font-mono text-sm`;

  return (
    <section className="sheet regmark flex flex-col gap-5 rounded-lg border border-ink/80 bg-surface p-5" aria-label="Engines">
      <div className="pr-8">
        <p className="label">Three keys, each with its own job</p>
        <h2 className="mt-1 font-display text-3xl italic leading-none">Groq + NVIDIA</h2>
        <p className="mt-2 text-sm text-muted">
          Each job uses its own engine; if that engine hits its limit or fails, the next one takes over by itself. Videos
          always use Gemini. Images use NVIDIA (FLUX). Any single key still works on its own.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <KeyField id="groq-key" label="Groq key" value={desk.groqKey} onChange={(v) => desk.patch({ groqKey: v })} placeholder="gsk_…" link="https://console.groq.com/keys" linkText="free key" />
          <select className={select} aria-label="Groq model" value={desk.groqModel} onChange={(e) => desk.patch({ groqModel: e.target.value })}>
            {GROQ_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <KeyField id="nim-key" label="NVIDIA key" value={desk.nimKey} onChange={(v) => desk.patch({ nimKey: v })} placeholder="nvapi-…" link="https://build.nvidia.com" linkText="free key" />
          <select className={select} aria-label="NVIDIA model" value={desk.nimModel} onChange={(e) => desk.patch({ nimModel: e.target.value })}>
            {NIM_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <p className="label">Who does what</p>
        <div className="mt-2 divide-y divide-dashed divide-line rounded-lg border border-line bg-bg">
          {ROLES.map((r) => {
            const chosen = desk.roles[r.id];
            return (
              <div key={r.id} className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_11rem]">
                <p className="text-sm">
                  {r.label} <span className="text-muted">· {r.note}</span>
                  {!have[chosen] ? <span className="block font-mono text-[0.6875rem] text-clay">No {NAME[chosen]} key: a backup engine will do it.</span> : null}
                </p>
                <select
                  className={select}
                  aria-label={`Engine for ${r.label}`}
                  value={chosen}
                  onChange={(e) => desk.patch({ roles: { ...desk.roles, [r.id]: e.target.value as EngineId } })}
                >
                  {(["gemini", "groq", "nim"] as EngineId[]).map((e) => (
                    <option key={e} value={e}>
                      {NAME[e]}
                      {have[e] ? "" : " (no key)"}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
          <div className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_11rem]">
            <p className="text-sm">
              Images <span className="text-muted">· from the JSON briefs</span>
            </p>
            <p className="font-mono text-sm">NVIDIA (FLUX)</p>
          </div>
          <div className="grid items-center gap-2 p-3 sm:grid-cols-[1fr_11rem]">
            <p className="text-sm">
              Videos & breakdowns <span className="text-muted">· only Gemini can watch</span>
            </p>
            <p className="font-mono text-sm">Gemini</p>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-5 divide-x divide-line rounded-lg border border-ink bg-bg font-mono" aria-label="Usage today">
        {[
          ["Gemini", u.gemini, have.gemini],
          ["Groq", u.groq, have.groq],
          ["NVIDIA", u.nim, have.nim],
          ["Images", u.images, have.nim],
          ["Switches", u.switches, true],
        ].map(([label, n, on]) => (
          <div key={label as string} className="px-2 py-2.5 sm:px-3">
            <dt className="text-[0.5625rem] uppercase tracking-[0.12em] text-muted sm:text-[0.625rem]">{label as string}</dt>
            <dd className={`mt-1 text-xl tabular-nums sm:text-2xl ${on ? "" : "text-muted"}`}>{on ? (n as number) : "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="label normal-case tracking-normal">
        AI calls from this browser today. Each provider shows your real limits in its own console.
      </p>
    </section>
  );
}
