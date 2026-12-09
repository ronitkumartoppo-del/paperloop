import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Smartphone } from "lucide-react";
import { table } from "@/lib/team/team";
import { phoneAction, phoneConnect, phoneStatus } from "@/lib/team/team.functions";
import { field, quietBtn } from "./ui";

type View = Awaited<ReturnType<typeof phoneStatus>>;

/** Chat with Paperloop from the phone: your own Telegram bot, paired to your account only. */
export function PhoneCard() {
  const status = useServerFn(phoneStatus);
  const connect = useServerFn(phoneConnect);
  const act = useServerFn(phoneAction);
  const [v, setV] = useState<View | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function refresh() {
    const r = await status().catch(() => null);
    if (r) setV(r);
  }
  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setBusy(true);
    setErr("");
    const r = await connect({ data: { token } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
    setBusy(false);
    if (!r.ok || !("connected" in r)) return setErr("error" in r ? r.error : "Failed.");
    setToken("");
    setV(r);
  }

  async function run(action: "code" | "stop" | "start" | "unpair" | "forget") {
    if (action === "forget" && !window.confirm("Forget this bot on this computer? You'd paste the token again to use it.")) return;
    setV(await act({ data: { action } }).catch(() => v));
  }

  return (
    <section aria-label="Phone chat" className="sheet flex flex-col gap-3 rounded-lg border border-ink/80 bg-surface p-5">
      <div className="flex items-center gap-2">
        <Smartphone className="size-5" aria-hidden />
        <h2 className="text-base font-bold">Phone chat (Telegram)</h2>
        {v?.connected ? (
          <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold ${v.running && !v.lastError ? "bg-mustard text-on-mustard" : "bg-bg text-muted"}`}>
            {v.running ? (v.lastError ? "Can't reach Telegram" : "Listening") : v.enabled ? "Starting…" : "Off"}
          </span>
        ) : null}
      </div>
      <p className="text-sm text-muted">
        Talk to the team from your phone, anywhere. Your own private bot; only your Telegram account can use it. Paperloop must be running on the laptop.
      </p>

      {!v?.connected ? (
        <>
          <ol className="list-decimal pl-5 text-sm leading-relaxed">
            <li>
              In Telegram, open <b>@BotFather</b> (the blue tick one), send <code>/newbot</code>, pick any name, then a username ending in <code>bot</code>.
            </li>
            <li>It replies with a token like <code>123456789:AA…</code>. Copy it and paste it here.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <input className={`${field} min-w-0 flex-1 py-2`} type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Bot token from @BotFather" aria-label="Bot token" />
            <button type="button" className={quietBtn} disabled={busy || !token.trim()} onClick={() => void save()}>
              {busy ? "Checking…" : "Connect"}
            </button>
          </div>
          <p className="text-[0.75rem] text-muted">The token is saved in a private file on this computer (~/.paperloop), never in the browser or in chats.</p>
        </>
      ) : (
        <>
          <p className="text-sm">
            Bot: <b>@{v.botName}</b>
            {v.paired ? (
              <>
                {" "}
                · paired with <b>{v.ownerName}</b> · phone is at the <b>{table(v.table).name}</b> table
              </>
            ) : null}
          </p>
          {!v.paired ? (
            v.code ? (
              <div className="rounded-md bg-bg p-3 text-sm">
                <p>
                  On your phone, open <b>@{v.botName}</b> and send:
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-widest">/start {v.code}</p>
                <p className="text-[0.75rem] text-muted">Works once, for 10 minutes. 5 wrong tries cancel it.</p>
              </div>
            ) : (
              <button type="button" className={quietBtn} onClick={() => void run("code")}>
                Make a pairing code
              </button>
            )
          ) : (
            <p className="text-sm text-muted">Type to the bot like a chat. /tables to switch table, /team, /tryout writer, /approve writer, /study seo, /help.</p>
          )}
          {v.lastError ? <p className="text-sm text-clay">{v.lastError}</p> : null}
          <div className="flex flex-wrap gap-2">
            {v.enabled ? (
              <button type="button" className={quietBtn} onClick={() => void run("stop")}>
                Turn off
              </button>
            ) : (
              <button type="button" className={quietBtn} onClick={() => void run("start")}>
                Turn on
              </button>
            )}
            {v.paired ? (
              <button type="button" className={quietBtn} onClick={() => void run("unpair")}>
                Unpair phone
              </button>
            ) : null}
            <button type="button" className={quietBtn} onClick={() => void run("forget")}>
              Forget bot
            </button>
          </div>
        </>
      )}
      {err ? <p className="text-sm text-clay">{err}</p> : null}
    </section>
  );
}
