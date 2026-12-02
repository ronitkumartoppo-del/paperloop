import { THEMES, type Theme } from "@/lib/carousel/themes";

/** Swatch grid for the sidebar; compact select for the phone header. */
export function ThemePicker({ value, onChange, compact = false }: { value: Theme; onChange: (t: Theme) => void; compact?: boolean }) {
  if (compact) {
    return (
      <label className="flex items-center gap-1.5">
        <span className="sr-only">Theme</span>
        <span aria-hidden="true" className="flex">
          {THEMES.find((t) => t.id === value)!.swatch.map((c, i) => (
            <i key={i} className="-ml-1 size-3.5 rounded-full border border-white/60 first:ml-0" style={{ background: c }} />
          ))}
        </span>
        <select value={value} onChange={(e) => onChange(e.target.value as Theme)} className="rounded-md border border-line bg-surface px-2 py-1 text-[0.75rem] text-ink">
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1.5">
      {THEMES.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            title={`${t.name}: ${t.mood}`}
            onClick={() => onChange(t.id)}
            className={`group flex flex-col items-center gap-1 rounded-md p-1.5 transition-transform duration-200 hover:-translate-y-0.5 ${on ? "nav-item" : ""}`}
            aria-current={on ? "page" : undefined}
          >
            <span
              aria-hidden="true"
              className="relative block h-7 w-full overflow-hidden rounded-[0.4rem] ring-1 ring-black/10"
              style={{ background: t.swatch[0] }}
            >
              <span className="absolute inset-y-0 left-0 w-1/3" style={{ background: t.swatch[1] }} />
              <span className="absolute bottom-1 right-1 size-2.5 rounded-full" style={{ background: t.swatch[2] }} />
            </span>
            <span className="text-[0.625rem] font-semibold leading-none">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}
