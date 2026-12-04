import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { checkLocalUsage, parseCodexUsage } from "../../../../src/services/usage/local-usage.js";
import { usagePlanLabel } from "../../../../src/services/usage/usage.js";

test.each([
  ["pro", "Pro"],
  ["plus", "Plus"],
  ["max_5x", "Max"],
  ["unknown", null],
])("plan %s publishes its display label", (plan, label) => {
  assert.equal(usagePlanLabel(plan), label);
});

test("Codex readings carry window, plan, provenance and freshness fields", () => {
  const reading = parseCodexUsage(
    JSON.stringify({
      primary: { window_minutes: 300, used_percent: 18, resets_at: 4102444800 },
      planType: "plus",
      source: "http",
      cliHome: "/tmp/codex-home",
      updatedAt: "2026-12-03T00:00:00Z",
    }),
  );
  assert.ok(reading);
  assert.equal(reading.planLabel, "Plus");
  assert.equal(reading.source, "http");
  assert.equal(reading.cliHome, "/tmp/codex-home");
  assert.equal(reading.updatedAt, "2026-12-03T00:00:00Z");
  assert.deepEqual(
    reading.buckets.map(({ kind, windowMinutes, resetTime }) => [kind, windowMinutes, resetTime]),
    [["session", 300, "2100-01-01T00:00:00.000Z"]],
  );
});

test("a rate limited Codex refresh keeps cached windows and marks them stale", () => {
  const reading = parseCodexUsage(
    JSON.stringify({
      code: "rate_limited",
      retryAfterSeconds: 90,
      primary: { window_minutes: 300, used_percent: 31 },
      source: "cli",
      cliHome: "/tmp/codex-home",
    }),
  );
  assert.ok(reading);
  assert.equal(reading.stale, true);
  assert.equal(reading.rowState, "error");
  assert.equal(reading.statusLabel, "Refresh failed — showing cached data");
  assert.equal(reading.buckets[0].usedPercent, 31);
  assert.equal(reading.source, "cache");
  assert.ok(Date.parse(reading.retryAt ?? "") > Date.now());
});

test("Claude spend and currency are preserved in the reading contract", async () => {
  const [reading] = await checkLocalUsage(
    async () => ({
      code: 0,
      stdout: JSON.stringify({
        live: { five_hour: { used_percentage: 5 } },
        api: {
          extra_usage: {
            used: { amount_minor: 0, currency: "AUD" },
            limit: { amount_minor: 1500, currency: "AUD" },
          },
        },
        source: "cli",
        cliHome: "/tmp/claude-home",
        updatedAt: "2026-12-03T00:00:00Z",
      }),
    }),
    new Set(["claude"]),
  );
  assert.equal(reading.extraUsage?.spent, 0);
  assert.equal(reading.extraUsage?.spendLimit, 15);
  assert.equal(reading.extraUsage?.currencyCode, "AUD");
  assert.equal(reading.source, "cli");
  assert.equal(reading.cliHome, "/tmp/claude-home");
  assert.equal(reading.updatedAt, "2026-12-03T00:00:00Z");
});

test.concurrent.each([
  [
    "limited",
    { five_hour: { utilization: 19 } },
    true,
    [19],
    "Refresh failed — showing cached data",
  ],
  ["limited", null, false, [], "Claude usage is rate limited right now."],
  [
    "unavailable",
    { five_hour: { utilization: 19 } },
    true,
    [19],
    "Refresh failed — showing cached data",
  ],
  ["unavailable", null, false, [], "Claude usage could not be checked."],
] as const)("Claude publishes %s state with usage %j", async (code, api, stale, used, label) => {
  const retryAt = "2100-01-01T00:00:00Z";
  const [reading] = await checkLocalUsage(
    async () => ({ code: 0, stdout: JSON.stringify({ code, api, retryAt }) }),
    new Set(["claude"]),
    true,
  );
  assert.equal(reading.retryAt, retryAt);
  assert.equal(reading.stale, stale);
  assert.equal(reading.statusLabel, label);
  assert.deepEqual(
    reading.buckets.map((bucket) => bucket.usedPercent),
    used,
  );
});

test("Claude's fresh status-line usage survives OAuth backoff", async () => {
  const retryAt = "2100-01-01T00:00:00Z";
  const [reading] = await checkLocalUsage(
    async () => ({
      code: 0,
      stdout: JSON.stringify({
        code: "limited",
        source: "cli",
        retryAt,
        live: { five_hour: { used_percentage: 19 } },
      }),
    }),
    new Set(["claude"]),
    true,
  );
  assert.equal(reading.status, "ok");
  assert.equal(reading.rowState, "usage");
  assert.equal(reading.retryAt, retryAt);
  assert.equal(reading.buckets[0].usedPercent, 19);
});
