import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PLATFORMS, chunkText } from "./registry.ts";
import { checkWebhookUrl, CONNECTORS } from "./connectors.server.ts";

test("long text splits at sentence breaks and never goes over the limit", () => {
  const text = "First sentence here. Second one is a bit longer than that. Third.\n\nNew paragraph with words.";
  const parts = chunkText(text, 40);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok([...p].length <= 40, p);
  assert.equal(parts.join(" ").replace(/\s+/g, " "), text.replace(/\s+/g, " "));
  assert.deepEqual(chunkText("short", 300), ["short"]);
  assert.deepEqual(chunkText("   ", 300), []);
  assert.ok(chunkText("x".repeat(95), 40).every((p) => p.length <= 40));
});

test("only real Discord webhook links are accepted", () => {
  assert.equal(
    checkWebhookUrl("https://discordapp.com/api/webhooks/123/abc_DEF-9"),
    "https://discord.com/api/webhooks/123/abc_DEF-9",
  );
  for (const bad of ["http://discord.com/api/webhooks/1/a", "https://evil.com/api/webhooks/1/a", "https://discord.com/other", "nope"]) {
    assert.throws(() => checkWebhookUrl(bad), bad);
  }
});

test("every ready platform has a working connector and setup steps", () => {
  for (const p of PLATFORMS.filter((x) => x.status === "ready")) {
    assert.ok(CONNECTORS[p.id], p.id);
    assert.ok(p.fields.length > 0 && p.setup.length > 0, p.id);
  }
  assert.equal(new Set(PLATFORMS.map((p) => p.id)).size, PLATFORMS.length, "ids are unique");
});

test("logins are stored privately and secrets never reach the browser", async () => {
  process.env.PAPERLOOP_HOME = mkdtempSync(path.join(os.tmpdir(), "pl-vault-"));
  const vault = await import("./vault.server.ts");
  const a = await vault.addConnection({ platform: "telegram", name: "Deals", account: "Deals channel", values: { token: "SECRET" } });
  await vault.addConnection({ platform: "telegram", name: "Cooking", account: "Cooking", values: { token: "OTHER" } });
  assert.equal((await vault.listConnections()).length, 2, "two accounts on one platform");
  const pub = vault.toPublic(a);
  assert.ok(!JSON.stringify(pub).includes("SECRET"));
  assert.equal(statSync(vault.vaultPath()).mode & 0o777, 0o600, "file readable only by the owner");
  await vault.removeConnection(a.id);
  assert.deepEqual((await vault.listConnections()).map((c) => c.name), ["Cooking"]);
});
