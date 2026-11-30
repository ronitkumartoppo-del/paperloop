export const field =
  "w-full rounded-lg border border-line bg-surface px-4 py-3 text-base text-ink outline-none transition-colors placeholder:text-muted/80 hover:border-muted focus:border-ink";
export const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-ink bg-cobalt px-4 font-mono text-sm font-semibold uppercase tracking-[0.08em] text-on-cobalt shadow-[0_3px_0_var(--color-ink)] transition-[transform,box-shadow] duration-100 active:translate-y-[3px] active:shadow-none disabled:border-line disabled:bg-surface disabled:text-muted disabled:shadow-[0_3px_0_var(--color-line)]";
export const quietBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-ink/80 bg-surface px-4 font-mono text-[0.8125rem] font-medium uppercase tracking-[0.06em] text-ink transition-[transform,background-color] duration-100 hover:bg-bg active:translate-y-px disabled:border-line disabled:text-muted";
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
