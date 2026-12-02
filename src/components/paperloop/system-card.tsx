import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Download, Upload } from "lucide-react";
import { downloadDataUrl } from "@/components/paperloop/compose-image";
import { quietBtn } from "@/components/paperloop/ui";
import { selfTest, type Check } from "@/lib/carousel/selftest.functions";
import { authPayload, backupJson, restoreBackup, useDesk } from "@/lib/carousel/store";

/** Home card: test every key and service in one click; back up / restore everything except keys. */
export function SystemCard({ className = "" }: { className?: string }) {
  const desk = useDesk();
  const run = useServerFn(selfTest);
  const file = useRef<HTMLInputElement>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState(false);
  const [msg, setMsg] = useState("");

  return (
    <section className={`sheet flex flex-col gap-4 rounded-lg border border-ink/80 bg-surface p-5 ${className}`} aria-label="Health and backup">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Activity className="size-4 text-muted" aria-hidden="true" /> Health & backup
        </h2>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">Self-test: checks every key and outside service with one tiny call each, and tells you exactly what works on this computer.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-cobalt px-4 text-sm font-semibold text-on-cobalt disabled:opacity-50"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setChecks(null);
                const r = await run({ data: { ...authPayload(desk, desk.customModel.trim() || desk.model), image } }).catch(() => null);
                setChecks(r?.ok ? r.checks : [{ id: "x", label: "Self-test", ok: false, ms: 0, detail: "The test itself couldn't run. Is Paperloop's server running?" }]);
                setBusy(false);
              }}
            >
              {busy ? "Testing…" : "Run self-test"}
            </button>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" checked={image} onChange={(e) => setImage(e.target.checked)} /> include an image (uses 1 NVIDIA call)
            </label>
          </div>
          {checks ? (
            <ul className="flex flex-col gap-1.5" aria-live="polite">
              {checks.map((c) => (
                <li key={c.id} className="flex items-start gap-3 rounded-md bg-bg px-3 py-2 text-sm">
                  <span aria-hidden="true" className={`font-bold ${c.ok ? "" : c.skipped ? "text-muted" : "text-clay"}`}>
                    {c.ok ? "✓" : c.skipped ? "–" : "✗"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{c.label}</span>
                    <span className="block text-[0.8125rem] text-muted">{c.detail}</span>
                  </span>
                  {c.ms ? <span className="text-[0.75rem] tabular-nums text-muted">{(c.ms / 1000).toFixed(1)}s</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Backup: one file with your work, carousels, flows, ideas, products, themes and settings, <b>never your keys</b>. Restore
            it on another computer (office PC → laptop). Restoring keeps that computer's keys.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`${quietBtn} min-h-10 text-sm`}
              onClick={() => {
                const blob = new Blob([backupJson()], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                downloadDataUrl(url, `paperloop-backup-${new Date().toISOString().slice(0, 10)}.json`);
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                setMsg("Backup downloaded. Keys were left out.");
              }}
            >
              <Download className="size-4" /> Download backup
            </button>
            <button type="button" className={`${quietBtn} min-h-10 text-sm`} onClick={() => file.current?.click()}>
              <Upload className="size-4" /> Restore from file
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Backup file"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (!window.confirm("Restore this backup? It replaces the work, flows and settings in this browser (your keys stay).")) return;
                try {
                  setMsg(restoreBackup(await f.text()));
                } catch (err) {
                  setMsg(err instanceof Error ? err.message : "Couldn't restore that file.");
                }
              }}
            />
          </div>
          {msg ? <p className="rounded-md bg-bg p-3 text-sm">{msg}</p> : null}
        </div>
      </div>
    </section>
  );
}
