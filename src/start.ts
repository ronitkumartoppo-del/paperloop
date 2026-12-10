// Request checks for every page and server call:
// 1. CSRF: server calls must come from Paperloop's own page (other websites are refused).
// 2. Device lock: the laptop itself always gets in; other devices (phone on the same Wi-Fi) need the secret link
//    from Connect → Phone in the browser. Strangers on the same Wi-Fi see a "locked" page.
import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
import { getCookie, getRequestIP } from "@tanstack/react-start/server";
import { LAN_COOKIE, LOCKED_PAGE, gate } from "./lib/connect/lan";

const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });

const deviceLock = createMiddleware().server(async (ctx) => {
  const { lanKey } = await import("./lib/connect/lan.server");
  const g = gate({ ip: getRequestIP(), url: ctx.request.url, cookieKey: getCookie(LAN_COOKIE), key: await lanKey() });
  if (!g.allow) {
    const page = ctx.request.headers.get("accept")?.includes("text/html");
    return new Response(page ? LOCKED_PAGE : "Locked: open the phone link from Paperloop's Connect tab on the laptop.", {
      status: 401,
      headers: { "content-type": page ? "text/html; charset=utf-8" : "text/plain; charset=utf-8", "cache-control": "no-store" },
    }) as never;
  }
  if (g.setCookie) {
    // Set on the redirect itself so the phone keeps it (a year; "New link" on the laptop cancels it).
    const cookie = `${LAN_COOKIE}=${g.setCookie}; Path=/; Max-Age=${60 * 60 * 24 * 365}; HttpOnly; SameSite=Strict`;
    return new Response(null, { status: 302, headers: { location: g.redirect ?? "/", "set-cookie": cookie, "cache-control": "no-store" } }) as never;
  }
  return ctx.next();
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrf, deviceLock],
}));
