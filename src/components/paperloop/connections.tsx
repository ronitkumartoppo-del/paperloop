import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { field, primaryBtn, quietBtn } from "@/components/paperloop/ui";
import { PhoneCard } from "@/components/paperloop/phone-card";
import { LanCard } from "@/components/paperloop/lan-card";
import { AiAppsPanel } from "@/components/paperloop/ai-apps-panel";
import {
  deleteConnection,
  getConnections,
  saveConnection,
  sendPost,
} from "@/lib/connect/connect.functions";
import { PLATFORMS, platformInfo, type ConnectionStatus, type PlatformInfo } from "@/lib/connect/registry";
import type { PublicConnection } from "@/lib/connect/vault.server";

const STATUS: Record<ConnectionStatus, { dot: string; text: string }> = {
  ready: { dot: "🟢", text: "Ready to connect" },
  later: { dot: "🟡", text: "Coming later" },
  "needs-approval": { dot: "🟠", text: "Needs platform approval" },
  paid: { dot: "🔴", text: "Paid API" },
  "write-only": { dot: "✍️", text: "Write only, you paste" },
};

export function useConnections() {
  const load = useServerFn(getConnections);
  const [list, setList] = useState<PublicConnection[]>([]);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    const r = await load().catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    if (r.ok) setList(r.connections);
    else setError(r.error);
  }, [load]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { list, error, refresh };
}

export function ConnectionsTab() {
  const { list, error, refresh } = useConnections();
  const remove = useServerFn(deleteConnection);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="label">Distribution</p>
        <h1 className="mt-2 font-display text-[3.25rem] italic leading-[0.9] tracking-tight md:text-7xl">Connections</h1>
        <p className="mt-2 max-w-xl text-muted">
          Each account is its own connection with a nickname, so accounts on different Gmails or logins are fine. Logins
          are checked, then saved in a private file on this computer, never in the browser.
        </p>
      </div>
      <PhoneCard />
      <LanCard />
      <AiAppsPanel />
      {error ? <p className="text-sm text-clay">{error}</p> : null}

      <ul className="flex flex-col gap-3">
        {PLATFORMS.map((p) => {
          const mine = list.filter((c) => c.platform === p.id);
          const s = STATUS[p.status];
          return (
            <li key={p.id} className={`sheet rounded-lg border bg-surface p-5 ${p.status === "ready" ? "border-ink/80" : "border-line"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl italic leading-none">{p.name}</h2>
                  <p className="mt-1 text-sm text-muted">{p.blurb}</p>
                  <p className="label mt-2 normal-case tracking-normal">
                    {s.dot} {s.text} · Analytics: {p.analytics}
                  </p>
                </div>
                {p.status === "ready" ? (
                  <button type="button" className={quietBtn} onClick={() => setOpen(open === p.id ? null : p.id)}>
                    {mine.length ? "+ Add another" : "Connect"}
                  </button>
                ) : null}
              </div>

              {mine.length ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {mine.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-sm">
                      <span>
                        🟢 <span className="font-medium">{c.name}</span>
                        <span className="text-muted"> · {c.account}</span>
                      </span>
                      <button
                        type="button"
                        className="text-muted underline"
                        onClick={async () => {
                          await remove({ data: { id: c.id } });
                          await refresh();
                        }}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              {p.status !== "ready" && p.setup.length ? (
                <ol className="mt-3 list-decimal pl-5 text-sm text-muted">
                  {p.setup.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              ) : null}

              {open === p.id ? (
                <ConnectForm
                  platform={p}
                  onDone={async () => {
                    setOpen(null);
                    await refresh();
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ConnectForm({ platform, onDone }: { platform: PlatformInfo; onDone: () => void }) {
  const save = useServerFn(saveConnection);
  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="mt-3 flex flex-col gap-3 border-t border-line pt-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const r = await save({ data: { platform: platform.id, name, values } }).catch((err: unknown) => ({
          ok: false as const,
          error: err instanceof Error ? err.message : "Failed.",
        }));
        setBusy(false);
        if (r.ok) onDone();
        else setError(r.error);
      }}
    >
      <ol className="list-decimal pl-5 text-sm text-muted">
        {platform.setup.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nickname (optional)</span>
        <input className={field} value={name} maxLength={60} placeholder="e.g. Deals channel" onChange={(e) => setName(e.target.value)} />
      </label>
      {platform.fields.map((f) => (
        <label key={f.key} className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{f.label}</span>
          <input
            className={field}
            type={f.secret ? "password" : "text"}
            autoComplete="off"
            placeholder={f.placeholder}
            value={values[f.key] ?? ""}
            onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
          />
        </label>
      ))}
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      <button type="submit" className={primaryBtn} disabled={busy}>
        {busy ? "Checking…" : "Check and save"}
      </button>
    </form>
  );
}

/** "Send to…" buttons for a finished post. Only shows accounts that can post. */
export function SendTo({ text, connections }: { text: string; connections: PublicConnection[] }) {
  const send = useServerFn(sendPost);
  const [state, setState] = useState<Record<string, string>>({});
  const targets = connections.filter((c) => platformInfo(c.platform)?.status === "ready");
  if (targets.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
      {targets.map((c) => {
        const s = state[c.id] ?? "";
        return (
          <button
            key={c.id}
            type="button"
            className={`${quietBtn} min-h-9 text-sm`}
            disabled={s === "sending" || s.startsWith("✅")}
            title={s && s !== "sending" ? s : undefined}
            onClick={async () => {
              if (!window.confirm(`Post this to ${c.name} now?`)) return;
              setState((x) => ({ ...x, [c.id]: "sending" }));
              const r = await send({ data: { id: c.id, text } }).catch((e: unknown) => ({
                ok: false as const,
                error: e instanceof Error ? e.message : "Failed.",
              }));
              setState((x) => ({
                ...x,
                [c.id]: r.ok ? `✅ Posted${r.parts > 1 ? ` (${r.parts} parts)` : ""}` : `⚠️ ${r.error}`,
              }));
            }}
          >
            {s === "sending" ? "Posting…" : s ? `${s.slice(0, 40)} · ${c.name}` : `Send to ${c.name}`}
          </button>
        );
      })}
    </div>
  );
}
