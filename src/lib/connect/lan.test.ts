import { test } from "node:test";
import assert from "node:assert/strict";
import { gate, isLoopback, sameKey } from "./lan.ts";

const K = "a".repeat(47) + "b";

test("loopback addresses are this computer", () => {
  for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "127.1.2.3"]) assert.ok(isLoopback(ip), ip);
  for (const ip of ["192.168.1.5", "10.0.0.2", "", undefined, null, "::ffff:192.168.0.1", "127.0.0.1.evil"]) assert.ok(!isLoopback(ip), String(ip));
});

test("keys must look right and match exactly", () => {
  assert.ok(sameKey(K, K));
  assert.ok(!sameKey(K, "a".repeat(48)));
  assert.ok(!sameKey("", ""), "two empty keys never match");
  assert.ok(!sameKey("short", "short"));
  assert.ok(!sameKey(K.toUpperCase(), K.toUpperCase()));
});

test("gate: laptop in, strangers out, link sets the cookie and strips the key", () => {
  assert.deepEqual(gate({ ip: "127.0.0.1", url: "http://localhost:8080/", cookieKey: null, key: K }), { allow: true });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: "http://192.168.1.2:8080/", cookieKey: null, key: K }), { allow: false });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: `http://192.168.1.2:8080/?key=${"c".repeat(48)}`, cookieKey: null, key: K }), { allow: false });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: `http://192.168.1.2:8080/x?key=${K}&tab=team`, cookieKey: null, key: K }), { allow: true, setCookie: K, redirect: "/x?tab=team" });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: "http://192.168.1.2:8080/", cookieKey: K, key: K }), { allow: true });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: "http://192.168.1.2:8080/", cookieKey: "old", key: K }), { allow: false });
  assert.deepEqual(gate({ ip: "192.168.1.9", url: "not a url", cookieKey: K, key: K }), { allow: false });
});
