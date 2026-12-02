import { useEffect, useState } from "react";
import { Palette as PaletteIcon, Shuffle, X } from "lucide-react";
import { COMBOS, gradientCss, stopsOf, type Look } from "@/lib/carousel/looks";
import { THEMES, type Theme } from "@/lib/carousel/themes";
import { ThemePicker } from "./theme-picker";

/** Button that opens the Appearance panel: theme + colour combo + gradient + background wash. */
export function AppearanceButton({
  theme,
  look,
  onTheme,
  onLook,
  compact = false,
}: {
  theme: Theme;
  look: Look;
  onTheme: (t: Theme) => void;
  onLook: (l: Look) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const combo = COMBOS.find((c) => c.id === look.palette);
  const strip = look.palette === "custom" ? [look.customA, look.customB] : combo ? stopsOf(combo) : THEMES.find((t) => t.id === theme)!.swatch.slice(1);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[0.75rem] text-ink" : "nav-item flex w-full items-center gap-2 px-3 py-2 text-left text-sm"}
        aria-haspopup="dialog"
      >
        <PaletteIcon className="size-4" aria-hidden="true" />
        <span className={compact ? "" : "flex-1"}>Appearance</span>
        <span aria-hidden="true" className="h-3 w-8 rounded-full ring-1 ring-black/10" style={{ background: `linear-gradient(90deg, ${strip.join(", ")})` }} />
      </button>
      {open ? <AppearancePanel theme={theme} look={look} onTheme={onTheme} onLook={onLook} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AppearancePanel({
  theme,
  look,
  onTheme,
  onLook,
  onClose,
}: {
  theme: Theme;
  look: Look;
  onTheme: (t: Theme) => void;
  onLook: (l: Look) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const set = (patch: Partial<Look>) => onLook({ ...look, ...patch });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Appearance"
        className="flex h-full w-full max-w-xl flex-col gap-5 overflow-y-auto bg-bg p-5 text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Appearance</h2>
          <button type="button" onClick={onClose} className="rounded-md p-2 hover:bg-surface" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <section className="flex flex-col gap-2">
          <p className="label">1 · Theme (shapes, fonts, light or dark)</p>
          <ThemePicker value={theme} onChange={onTheme} />
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="label">2 · Colour combo ({COMBOS.length}) · works on any theme</p>
            <button
              type="button"
              className="flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[0.75rem] font-semibold"
              onClick={() => {
                const pool = COMBOS.filter((c) => c.id !== look.palette);
                set({ palette: pool[Math.floor(Math.random() * pool.length)].id });
              }}
            >
              <Shuffle className="size-3.5" /> Shuffle
            </button>
          </div>
          <div role="radiogroup" aria-label="Colour combo" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <ComboCard on={look.palette === ""} name="Theme's own" mood="The theme's built-in colours" bg="repeating-linear-gradient(135deg, var(--color-surface) 0 8px, var(--color-line) 8px 9px)" onClick={() => set({ palette: "" })} />
            {COMBOS.map((c) => (
              <ComboCard key={c.id} on={look.palette === c.id} name={c.name} mood={c.mood} bg={gradientCss(c, 90)} onClick={() => set({ palette: c.id })} />
            ))}
            <ComboCard
              on={look.palette === "custom"}
              name="My colours"
              mood="Pick your own two"
              bg={`linear-gradient(90deg, ${look.customA}, ${look.customB})`}
              onClick={() => set({ palette: "custom" })}
            />
          </div>
          {look.palette === "custom" ? (
            <div className="flex flex-wrap items-center gap-4 rounded-lg bg-surface p-3 text-sm">
              <label className="flex items-center gap-2">
                Main <input type="color" value={look.customA} onChange={(e) => set({ customA: e.target.value })} aria-label="Main colour" />
              </label>
              <label className="flex items-center gap-2">
                Second <input type="color" value={look.customB} onChange={(e) => set({ customB: e.target.value })} aria-label="Second colour" />
              </label>
              <span className="text-[0.75rem] text-muted">Text colour is picked for you so it stays readable.</span>
            </div>
          ) : null}
        </section>

        <section className="flex flex-col gap-2">
          <p className="label">3 · Finish</p>
          <Toggle label="Gradient buttons" hint="Main buttons, active menu item and big Press key use the combo as a gradient." on={look.gradient} disabled={!look.palette} onChange={(v) => set({ gradient: v })} />
          <Toggle label="Background wash" hint="A soft glow of the combo behind the page (not on Riso)." on={look.wash} disabled={!look.palette} onChange={(v) => set({ wash: v })} />
          {!look.palette ? <p className="text-[0.75rem] text-muted">Pick a combo to use these.</p> : null}
        </section>

        <section className="flex flex-col gap-2" aria-label="Preview">
          <p className="label">Preview</p>
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-surface p-3">
            <span className="bg-cobalt text-on-cobalt rounded-lg px-4 py-2 text-sm font-semibold">Main button</span>
            {(["yellow", "blue", "mint", "violet"] as const).map((t) => (
              <span
                key={t}
                className="rounded-lg px-3 py-2 text-[0.75rem] font-bold"
                style={{ background: `var(--studio-${t})`, color: t === "yellow" ? "var(--tile-yellow-fg, #1f1a05)" : t === "mint" ? "var(--tile-mint-fg, #05301f)" : t === "blue" ? "var(--tile-blue-fg, #fff)" : "#fff" }}
              >
                Tile
              </span>
            ))}
          </div>
        </section>
        <p className="text-[0.6875rem] text-muted">Saved on this computer. Combos only change colours; the theme keeps its fonts and shapes.</p>
      </div>
    </div>
  );
}

function ComboCard({ on, name, mood, bg, onClick }: { on: boolean; name: string; mood: string; bg: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      title={mood}
      onClick={onClick}
      className={`flex flex-col gap-1.5 rounded-lg bg-surface p-2 text-left transition-transform hover:-translate-y-0.5 ${on ? "ring-2 ring-ink" : "ring-1 ring-line"}`}
    >
      <span aria-hidden="true" className="block h-9 w-full rounded-md ring-1 ring-black/10" style={{ background: bg }} />
      <span className="text-[0.8125rem] font-semibold leading-tight">{name}</span>
      <span className="text-[0.6875rem] leading-tight text-muted">{mood}</span>
    </button>
  );
}

function Toggle({ label, hint, on, disabled, onChange }: { label: string; hint: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex items-start gap-3 rounded-lg bg-surface p-3 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input type="checkbox" className="mt-0.5 size-4" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-[0.75rem] text-muted">{hint}</span>
      </span>
    </label>
  );
}
