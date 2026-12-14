import test from "node:test";
import assert from "node:assert/strict";
import { parseCodexLimits, readCodex } from "../providers/openai.js";
import { parseAntigravity, readAntigravity } from "../providers/antigravity.js";
import { refreshCached, TTL_MS } from "../cache.js";

test("Codex maps windows by duration and returns only quota fields", () => {
  assert.deepEqual(parseCodexLimits({ accountId: "not-a-quota-field", rateLimitsByLimitId: { codex: {
    limitId: "codex",
    primary: { windowDurationMins: 10080, usedPercent: 17, resetsAt: 1800000000 },
    secondary: { windowDurationMins: 300, usedPercent: 110, resetsAt: null },
  } } }), [
    { group: "", label: "5h", remaining: 0, resetAt: null },
    { group: "", label: "Weekly", remaining: 83, resetAt: 1800000000000 },
  ]);
  assert.deepEqual(parseCodexLimits({ rateLimits: { primary: { windowDurationMins: 300, usedPercent: null } } }), []);
  assert.deepEqual(parseCodexLimits({ rateLimits: { limitId: "other", primary: { windowDurationMins: 300, usedPercent: 17 } } }), []);
});

test("Codex provider spawns the local helper and classifies missing dependencies", async () => {
  const input = {
    command: "codex",
    helper: "C:/fixture/codex-stdio.mjs",
    cwd: "C:/fixture",
    exec: async (exe, args, options) => {
      assert.deepEqual([exe, args, options], [
        "node", ["C:/fixture/codex-stdio.mjs", "codex"], { cwd: "C:/fixture", timeout: 16000 },
      ]);
      return { code: 0, stdout: JSON.stringify({ error: "session" }) };
    },
  };
  assert.deepEqual(await readCodex(input), { error: "session" });
  assert.deepEqual(await readCodex({ ...input, exec: async () => ({ code: 1 }) }), { error: "codexUnavailable" });
});

const agyPayload = { status: "SUCCESS", command: { name: "usage", data: { groups: [
  { name: "Gemini Models", buckets: [
    { window: "weekly", remaining_fraction: 0.5, reset_time: "2026-12-21T00:00:00Z" },
    { window: "5h", remaining_fraction: 0 },
  ] },
  { name: "Claude and GPT models", buckets: [
    { window: "weekly", remaining_fraction: 1 },
    { window: "5h", remaining_fraction: null },
  ] },
] } } };

test("Antigravity reads actual CLI groups, retaining zero and unknown resets", async () => {
  const rows = parseAntigravity(agyPayload);
  assert.deepEqual(rows.map(q => [q.group, q.label, q.remaining, q.resetAt]), [
    ["Gemini Models", "Weekly", 50, Date.parse("2026-12-21T00:00:00Z")],
    ["Gemini Models", "5h", 0, null],
    ["Claude and GPT models", "Weekly", 100, null],
  ]);
  assert.deepEqual(await readAntigravity(async (cmd, args, options) => {
    assert.deepEqual([cmd, args, options.timeout], ["agy", ["usage", "--json"], 15000]);
    return { code: 0, stdout: JSON.stringify(agyPayload) };
  }), { rows });
  assert.deepEqual(await readAntigravity(async () => {
    throw new Error("spawn failed");
  }), { error: "cliUnavailable" });
});

test("cache deduplicates requests, honors TTL, bypasses on demand, and stores only quota fields", async () => {
  assert.equal(TTL_MS, 300_000);
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  let calls = 0;
  const fetchQuota = () => {
    calls++;
    return { rows: [{ label: "5h", remaining: 75, token: "must-not-persist" }], refresh: "also-secret" };
  };
  const request = force => refreshCached(storage, "fixture", fetchQuota, { force });
  const [a, b] = await Promise.all([request(false), request(true)]);
  assert.equal(a, b);
  await request(false);
  assert.equal(calls, 1);
  await request(true);
  assert.equal(calls, 2);
  const [key, value] = [...data][0];
  assert.doesNotMatch(value, /token|secret|persist|refresh/);
  data.set(key, JSON.stringify({ ...a, checkedAt: Date.now() - TTL_MS }));
  await request(false);
  assert.equal(calls, 3);
});
