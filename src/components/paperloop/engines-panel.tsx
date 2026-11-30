import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { field } from "@/components/paperloop/ui";
import { GROQ_MODELS } from "@/lib/carousel/engines";
import { useDesk } from "@/lib/carousel/store";

/** Groq key, which engine goes first, and today's usage. Sits under the Gemini key on the Brief tab. */
export function EnginesPanel() {
  const desk = useDesk();
  const [show, setShow] = useState(false);
  const u = desk.usage.day === new Date().toISOString().slice(0, 10) ? desk.usage : { gemini: 0, groq: 0, switches: 0 };
  const hasGemini = desk.apiKey.trim().length >= 10;
  const hasGroq = desk.groqKey.trim().length >= 10;

  return (
    <section className="sheet regmark flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5" aria-label="Engines">
      <div className="pr-8">
        <p className="label">Backup engine</p>
        <h2 className="mt-1 font-display text-3xl italic leading-none">Groq + who goes first</h2>
        <p className="mt-2 text-sm text-muted">
          With both keys, Paperloop switches engines by itself when one hits its limit or fails. Groq writes text only;
          watching videos and web search always use Gemini. Free key at{" "}
          <a className="underline" href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
            console.groq.com
          </a>
          .
        </p>
      </div>

      <div className="flex gap-2">
        <label className="sr-only" htmlFor="groq-key">
          Groq API key
        </label>
        <input
          id="groq-key"
          type={show ? "text" : "password"}
          value={desk.groqKey}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => desk.patch({ groqKey: e.target.value.slice(0, 200) })}
          placeholder="Paste Groq key (optional)"
          className={`${field} font-mono text-sm`}
        />
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-ink/80 bg-surface"
          aria-label={show ? "Hide Groq key" : "Show Groq key"}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="label">Groq model</span>
        <select className={`${field} py-2 font-mono text-sm`} value={desk.groqModel} onChange={(e) => desk.patch({ groqModel: e.target.value })}>
          {GROQ_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="label">Goes first</span>
        <div role="radiogroup" aria-label="Engine that goes first" className="grid grid-cols-2 rounded-lg border border-ink bg-bg p-1">
          {(["gemini", "groq"] as const).map((id) => {
            const on = desk.prefer === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => desk.patch({ prefer: id })}
                className={`min-h-10 rounded-md font-mono text-[0.75rem] uppercase tracking-[0.08em] transition-colors ${on ? "bg-ink text-bg" : "text-ink hover:bg-surface"}`}
              >
                {id === "gemini" ? "Gemini first" : "Groq first"}
              </button>
            );
          })}
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-ink bg-bg font-mono" aria-label="Usage today">
        {[
          ["Gemini today", u.gemini, hasGemini],
          ["Groq today", u.groq, hasGroq],
          ["Switches", u.switches, true],
        ].map(([label, n, on]) => (
          <div key={label as string} className="px-3 py-2.5">
            <dt className="text-[0.625rem] uppercase tracking-[0.14em] text-muted">{label as string}</dt>
            <dd className={`mt-1 text-2xl tabular-nums ${on ? "" : "text-muted"}`}>{on ? (n as number) : "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="label normal-case tracking-normal">
        Counts AI calls made from this browser today. Each provider shows your real limits in its own console.
      </p>
    </section>
  );
}
