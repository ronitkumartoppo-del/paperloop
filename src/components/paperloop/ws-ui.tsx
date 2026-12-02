import type { ReactNode } from "react";

export function Panel({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`sheet flex min-w-0 flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 ${className}`} aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4" style={color ? { background: color, color: "#fff", borderColor: "transparent" } : undefined}>
      <p className="text-[0.75rem] font-semibold opacity-80">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

