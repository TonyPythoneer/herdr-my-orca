import { APP_NAME } from "@/settings/definitions/app";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkLocalUsage,
  formatTokens,
  parseClaudeStatusLine,
  parseCodexUsage,
  readCodexUsageForAccount,
} from "@/app/apis/agents/local-usage";
import type { ExecFn, ExecResult, UsageReading } from "@/app/stores/usage/usage";

const future = () => Math.floor(Date.now() / 1000) + 3600;

const HOUR = 3_600_000;
const DAY = 86_400_000;
type FreeUsageRow = { at: number; data: unknown; type?: string };
const freeUsage = (at: number, tokens: number): FreeUsageRow => ({
  at,
  data: {
    model: { providerID: "opencode", id: "deepseek-v4.1-flash-free" },
    tokens: { input: tokens, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  },
});
const freeLimit = (at: number, retryAfterMs: number): FreeUsageRow => ({
  at,
  data: { error: { type: "provider.free-limit", retryAfterMs } },
});
const shellExec =
  (home: string): ExecFn =>
  (_c, args) =>
    new Promise<ExecResult>((resolve) =>
      execFile("sh", args, { env: { ...process.env, HOME: home } }, (e, stdout) =>
        resolve({ code: e ? 1 : 0, stdout }),
      ),
    );
const opencodeDb = (rows: FreeUsageRow[]) => {
  const home = mkdtempSync(join(tmpdir(), "herdr-opencode-"));
  mkdirSync(join(home, ".local/share/opencode"), { recursive: true });
  const sql = ["create table session_message (type text, time_created integer, data text);"]
    .concat(
      rows.map(
        ({ at, data, type = "assistant" }) =>
          `insert into session_message values ('${type}', ${Math.round(at)}, '${JSON.stringify(data).replace(/'/g, "''")}');`,
      ),
    )
    .join("\n");
  execFileSync("sqlite3", [join(home, ".local/share/opencode/opencode.db")], { input: sql });
  return {
    home,
    reading: async (): Promise<UsageReading> => {
      const found = (await checkLocalUsage(shellExec(home), new Set(["opencode"]))).find(
        (r) => r.provider === "opencode",
      );
      assert.ok(found);
      return found;
    },
    resetTime: (ms: number) => new Date(Math.floor(ms / 1000) * 1000).toISOString(),
  };
};
const lastNine = (now: number) => {
  const d = new Date(now);
  d.setHours(9, 0, 0, 0);
  return d.getTime() > now ? d.getTime() - DAY : d.getTime();
};

const recordOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
const opencodeCannedOutput = (rows: FreeUsageRow[], nowMs: number): string => {
  const resets = rows.flatMap(({ at, data, type = "assistant" }) => {
    const error = recordOf(recordOf(data)?.error);
    if (type !== "assistant" || error?.type !== "provider.free-limit") return [];
    return typeof error.retryAfterMs === "number" ? [Math.round(at) + error.retryAfterMs] : [];
  });
  const newestReset = resets.length ? Math.max(...resets) : null;
  const nowSecMs = Math.floor(nowMs / 1000) * 1000;
  const windowStart =
    newestReset === null
      ? lastNine(nowMs)
      : newestReset <= nowSecMs
        ? newestReset + Math.trunc((nowSecMs - newestReset) / DAY) * DAY
        : newestReset - Math.ceil((newestReset - nowSecMs) / DAY) * DAY;
  let tokens = 0;
  for (const { at, data, type = "assistant" } of rows) {
    if ((type !== "assistant" && type !== "compaction") || Math.round(at) < windowStart) continue;
    const record = recordOf(data);
    const model = recordOf(record?.model);
    const modelId = model?.id;
    if (
      model?.providerID !== "opencode" ||
      typeof modelId !== "string" ||
      !modelId.endsWith("-free")
    )
      continue;
    const tokenFields = recordOf(record?.tokens);
    const cache = recordOf(tokenFields?.cache);
    const parts = [tokenFields?.input, tokenFields?.output, tokenFields?.reasoning];
    if (parts.some((part) => typeof part !== "number")) continue;
    tokens +=
      (parts[0] as number) +
      (parts[1] as number) +
      (parts[2] as number) +
      (typeof cache?.read === "number" ? cache.read : 0) +
      (typeof cache?.write === "number" ? cache.write : 0);
  }
  return `${tokens}|${(windowStart + DAY) / 1000}|${newestReset === null ? 0 : 1}`;
};
const opencodeCannedDb = (rows: FreeUsageRow[]) => {
  const home = mkdtempSync(join(tmpdir(), "herdr-opencode-canned-"));
  return {
    home,
    reading: async (): Promise<UsageReading> => {
      const exec: ExecFn = async (_c, args) => ({
        code: 0,
        stdout: (args[1] ?? "").includes("sqlite3") ? opencodeCannedOutput(rows, Date.now()) : "",
      });
      const found = (await checkLocalUsage(exec, new Set(["opencode"]))).find(
        (r) => r.provider === "opencode",
      );
      assert.ok(found);
      return found;
    },
    resetTime: (ms: number) => new Date(Math.floor(ms / 1000) * 1000).toISOString(),
  };
};

test("parseClaudeStatusLine reads the 5h and weekly windows", () => {
  const resets = future();
  const reading = parseClaudeStatusLine({
    five_hour: { used_percentage: 42.4, resets_at: resets },
    seven_day: { used_percentage: 7, resets_at: resets },
  });
  assert.ok(reading);
  assert.equal(reading.provider, "claude");
  assert.equal(reading.status, "ok");
  assert.deepEqual(
    reading.buckets.map((b) => b.label),
    ["5h", "wk"],
  );
  assert.deepEqual(
    reading.buckets.map((b) => b.usedPercent),
    [42, 7],
  );
  assert.equal(reading.buckets[0].windowMinutes, 300);
  assert.equal(reading.buckets[1].windowMinutes, 10080);
  assert.equal(reading.buckets[0].resetTime, new Date(resets * 1000).toISOString());
});

test(`parseClaudeStatusLine accepts utilization, like ${APP_NAME} tolerates schema drift`, () => {
  const reading = parseClaudeStatusLine({ five_hour: { utilization: 88 } });
  assert.ok(reading);
  assert.deepEqual(
    reading.buckets.map((b) => [b.label, b.usedPercent, b.resetTime]),
    [["5h", 88, null]],
  );
});

test("parseClaudeStatusLine keeps one window when the other is absent", () => {
  const reading = parseClaudeStatusLine({
    seven_day: { used_percentage: 12, resets_at: future() },
  });
  assert.ok(reading);
  assert.deepEqual(
    reading.buckets.map((b) => b.label),
    ["wk"],
  );
});

test("parseClaudeStatusLine shows an expired window as static 0% / 5h until new data", () => {
  const reading = parseClaudeStatusLine({ five_hour: { used_percentage: 90, resets_at: 1 } });
  assert.ok(reading);
  const [five] = reading.buckets;
  assert.deepEqual([five.usedPercent, five.resetTime, five.idleText], [0, null, "5h"]);
});

test("parseClaudeStatusLine reads resets_at in seconds, milliseconds or ISO", () => {
  const at = Math.floor((Date.now() + 3600_000) / 1000) * 1000;
  const iso = new Date(at).toISOString();
  for (const resets_at of [at / 1000, at, iso]) {
    const reading = parseClaudeStatusLine({ five_hour: { used_percentage: 5, resets_at } });
    assert.ok(reading);
    assert.equal(reading.buckets[0].resetTime, iso, String(resets_at));
  }
});

test("parseClaudeStatusLine returns null without usable windows", () => {
  assert.equal(parseClaudeStatusLine(null), null);
  assert.equal(parseClaudeStatusLine({}), null);
  assert.equal(parseClaudeStatusLine({ five_hour: {} }), null);
});

test("parseClaudeStatusLine clamps out-of-range percentages", () => {
  const reading = parseClaudeStatusLine({ five_hour: { used_percentage: 140 } });
  assert.ok(reading);
  assert.equal(reading.buckets[0].usedPercent, 100);
});

test("formatTokens keeps the bar short", () => {
  assert.equal(formatTokens(999), "999");
  assert.equal(formatTokens(1500), "2k");
  assert.equal(formatTokens(2400000), "2.4M");
});

test.concurrent("checkLocalUsage shows an expired codex window as 0% as static 0% / 5h", async () => {
  const now = Math.floor(Date.now() / 1000);
  const codex = JSON.stringify({
    primary: { window_minutes: 300, used_percent: 34, resets_at: now - 60 },
    secondary: { window_minutes: 10080, used_percent: 68, resets_at: now + 3600 },
  });
  const exec: ExecFn = async (_c, [, script]) => ({
    code: 0,
    stdout: script.includes(".codex") ? codex : "",
  });
  const codexReading = (await checkLocalUsage(exec)).find((r) => r.provider === "codex");
  assert.ok(codexReading);
  const [five, week] = codexReading.buckets;
  assert.equal(five.usedPercent, 0);
  assert.equal(five.resetTime, null);
  assert.equal(five.idleText, "5h");
  assert.equal(week.idleText, undefined);
  assert.equal(week.usedPercent, 68);
});

test.concurrent("Codex uses an older session until the newest has rate limits", async () => {
  const home = mkdtempSync(join(tmpdir(), "herdr-codex-"));
  try {
    const dir = join(home, ".codex/sessions/2026/11/21");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(home, ".codex/auth.json"), "{}");
    const older = join(dir, "older.jsonl");
    const newer = join(dir, "newer.jsonl");
    const limits = (used: number) =>
      JSON.stringify({ rate_limits: { primary: { window_minutes: 300, used_percent: used } } });
    writeFileSync(older, limits(23) + "\n");
    writeFileSync(newer, "{}\n");
    utimesSync(older, 1, 1);
    const exec = shellExec(home);
    const percentage = async () =>
      (await checkLocalUsage(exec, new Set(["codex"])))[0]?.buckets[0].usedPercent;
    assert.equal(await percentage(), 23);
    writeFileSync(newer, limits(45) + "\n");
    assert.equal(await percentage(), 45);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test.concurrent("opencode counts from the projected reset, not the 9:00 fallback or an extra day", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const boundary = now - 5 * HOUR - 17 * 60_000;
  const db = opencodeDb([
    freeLimit(boundary - 26 * HOUR, 2 * HOUR),
    freeUsage(boundary - 3 * HOUR, 3000),
    freeUsage(boundary - 1000, 5000),
    freeUsage(boundary, 400),
    freeUsage(boundary + 60_000, 200),
  ]);
  try {
    const reading = await db.reading();
    assert.equal(reading.text, "600 tokens", "only rows at or after the reset count");
    assert.equal(reading.resetTime, db.resetTime(boundary + DAY));
  } finally {
    rmSync(db.home, { recursive: true, force: true });
  }
});

test.concurrent("opencode steps the newest 429 back when its reset is still ahead", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const reset = now - 10 * 60_000 + 23 * HOUR + 50 * 60_000;
  const db = opencodeCannedDb([
    freeLimit(now - 10 * 60_000, 23 * HOUR + 50 * 60_000),
    freeUsage(reset - DAY - 60_000, 900),
    freeUsage(reset - DAY + 60_000, 250),
  ]);
  try {
    const reading = await db.reading();
    assert.equal(reading.text, "250 tokens", "the window starts 24h before the announced reset");
    assert.equal(reading.resetTime, db.resetTime(reset), "next reset is the first one after now");
  } finally {
    rmSync(db.home, { recursive: true, force: true });
  }
});

test.concurrent("opencode falls back to the most recent local 9:00 with no 429 at all", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const nine = lastNine(now);
  const db = opencodeCannedDb([
    freeUsage(nine - HOUR, 4000),
    freeUsage(nine + Math.floor((now - nine) / 2), 700),
  ]);
  try {
    const reading = await db.reading();
    assert.equal(reading.text, "700 tokens");
    assert.equal(reading.resetTime, db.resetTime(nine + DAY));
  } finally {
    rmSync(db.home, { recursive: true, force: true });
  }
});

test.concurrent("opencode counts compaction rows but not other row types", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const boundary = now - 2 * HOUR;
  const db = opencodeCannedDb([
    freeLimit(boundary - DAY, 0),
    freeUsage(boundary + HOUR, 2000),
    { ...freeUsage(boundary + HOUR, 500), type: "compaction" },
    { ...freeUsage(boundary + HOUR, 7000), type: "user" },
  ]);
  try {
    assert.equal((await db.reading()).text, "3k tokens", "2000 + 500 compaction, not the user row");
  } finally {
    rmSync(db.home, { recursive: true, force: true });
  }
});

test.concurrent("opencode reads inactive only for a reset window with no free-model use", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const boundary = now - 2 * HOUR;
  const used = opencodeCannedDb([
    freeLimit(boundary - 26 * HOUR, 2 * HOUR),
    freeUsage(boundary + 60_000, 5),
  ]);
  const fresh = opencodeCannedDb([freeLimit(boundary - 26 * HOUR, 2 * HOUR)]);
  const bare = opencodeCannedDb([]);
  try {
    assert.equal((await used.reading()).text, "5 tokens");
    const idle = await fresh.reading();
    assert.equal(idle.text, "inactive");
    assert.equal(
      idle.resetTime,
      fresh.resetTime(boundary + DAY),
      "the countdown still ends the window",
    );
    assert.equal((await bare.reading()).text, "0 tokens", "no 429 ever: the chip keeps its count");
  } finally {
    for (const db of [used, fresh, bare]) rmSync(db.home, { recursive: true, force: true });
  }
});

test.concurrent("checkLocalUsage skips providers whose CLI is not installed", async () => {
  const ran: string[] = [];
  const exec: ExecFn = async (_c, [, script]) => {
    ran.push(
      script.includes(".codex") ? "codex" : script.includes("opencode") ? "opencode" : "claude",
    );
    return { code: 0, stdout: "" };
  };
  await checkLocalUsage(exec, new Set(["opencode"]));
  assert.deepEqual(ran, ["opencode"]);
});

test.concurrent("the claude and codex probes publish sign-in rows when signed out", async () => {
  const home = mkdtempSync(join(tmpdir(), "herdr-login-"));
  const exec: ExecFn = (_c, args) =>
    new Promise<ExecResult>((resolve) =>
      execFile(
        "sh",
        args,
        { env: { ...process.env, HOME: home, PATH: `/usr/bin:/bin:${process.env.PATH}` } },
        (e, stdout) => resolve({ code: e ? 1 : 0, stdout }),
      ),
    );
  try {
    const rows = await checkLocalUsage(exec, new Set(["claude", "codex"]));
    assert.deepEqual(
      rows.map((r) => [r.provider, r.rowState, r.statusLabel]),
      [
        ["claude", "sign-in", "not signed in"],
        ["codex", "sign-in", "not signed in"],
      ],
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("a non-object claude status line keeps the legacy null reading", () => {
  assert.equal(parseClaudeStatusLine("live"), null);
  assert.equal(parseClaudeStatusLine(42), null);
});

test.concurrent("a claude API snapshot with object-shaped limits adds the per-model windows", async () => {
  const future = 4102444800;
  const stdout = JSON.stringify({
    live: null,
    api: {
      five_hour: { used_percentage: 10, resets_at: future },
      seven_day: { used_percentage: 20, resets_at: future },
      limits: {
        five_hour: { used_percentage: 1 },
        seven_day: { used_percentage: 2 },
        seven_day_fable: { used_percentage: 12, resets_at: future },
        seven_day_: { used_percentage: 3 },
        plain: { used_percentage: "x" },
      },
    },
  });
  const rows = await checkLocalUsage(
    async (_c, [, script]) => ({
      code: 0,
      stdout: script.includes("security") ? stdout : "",
    }),
    new Set(["claude"]),
  );
  assert.deepEqual(
    rows.map((r) => r.buckets.map((b) => [b.id, b.label, b.usedPercent, b.resetTime])),
    [
      [
        ["5h", "5h", 10, "2100-01-01T00:00:00.000Z"],
        ["7d", "wk", 20, "2100-01-01T00:00:00.000Z"],
        ["seven_day_fable", "Fable", 12, "2100-01-01T00:00:00.000Z"],
        ["seven_day_", "wk", 3, null],
      ],
    ],
  );
});

test.concurrent("live windows keep the API's per-model windows and skip them for bedrock", async () => {
  const future = 4102444800;
  const live = {
    five_hour: { used_percentage: 30, resets_at: future },
    seven_day: { used_percentage: 40, resets_at: future },
  };
  const arrayApi = {
    limits: [
      { kind: "session", percent: 1, resets_at: future },
      { kind: "weekly_all", percent: 2, resets_at: future },
      { kind: "model", percent: 5, resets_at: future, scope: { model: { display_name: "Fable" } } },
    ],
  };
  const objectApi = { limits: { seven_day_fable: { used_percentage: 12, resets_at: future } } };
  const check = (api: unknown) =>
    checkLocalUsage(
      async (_c, [, script]) => ({
        code: 0,
        stdout: script.includes("security") ? JSON.stringify({ live, api }) : "",
      }),
      new Set(["claude"]),
    );
  const [withArray] = await check(arrayApi);
  assert.deepEqual(
    withArray.buckets.map((b) => [b.id, b.label, b.usedPercent]),
    [
      ["5h", "5h", 30],
      ["7d", "wk", 40],
      ["model", "Fable", 5],
    ],
  );
  const [withBedrock] = await check({ bedrock: true, limits: {} });
  assert.deepEqual(
    withBedrock.buckets.map((b) => b.id),
    ["5h", "7d"],
  );
  const [withObject] = await check(objectApi);
  assert.deepEqual(
    withObject.buckets.map((b) => [b.id, b.label]),
    [
      ["5h", "5h"],
      ["7d", "wk"],
      ["seven_day_fable", "Fable"],
    ],
  );
});

test.concurrent("a check that throws or prints broken JSON reads as nothing signed in", async () => {
  const thrown = await checkLocalUsage(
    async () => {
      throw Error("no shell");
    },
    new Set(["claude"]),
  );
  assert.deepEqual(thrown, []);
  const broken = await checkLocalUsage(
    async () => ({ code: 0, stdout: "{bad" }),
    new Set(["claude"]),
  );
  assert.deepEqual(broken, []);
});

test.concurrent("Codex uses account usage and verifies the account again before redeeming a reset", async () => {
  const { readCodexResetOffer, redeemCodexResetCredit } =
    await import("@/app/apis/agents/codex-usage");
  const root = mkdtempSync(join(tmpdir(), "herdr-codex-"));
  try {
    mkdirSync(join(root, "codex"));
    const auth = join(root, "codex", "auth.json");
    const setAccount = (account_id: string) =>
      writeFileSync(auth, JSON.stringify({ tokens: { access_token: "test-token", account_id } }));
    setAccount("account-a");
    writeFileSync(
      join(root, "curl"),
      `#!/bin/sh
request="$*"
headers=$(cat)
printf '%s' "$headers" | grep -q 'Authorization: Bearer test-token' || exit 1
header_file=
while [ "$#" -gt 0 ]; do
  if [ "$1" = "-D" ]; then header_file=$2; shift 2; else shift; fi
done
[ -n "$header_file" ] && [ -f "$header_file" ] || exit 1
printf 'Retry-After: 1\n' > "$header_file"
case "$request" in
  */rate-limit-reset-credits/consume*)
    printf '%s' "$headers" | grep -q 'ChatGPT-Account-Id: account-a' || exit 1
    echo '{"code":"reset"}' ;;
  */rate-limit-reset-credits)
    echo '{"available_count":1}' ;;
  */usage)
    echo '{"plan_type":"plus","rate_limit":{"secondary_window":{"used_percent":23,"limit_window_seconds":604800}}}' ;;
esac
printf '200'
`,
      { mode: 0o700 },
    );
    const execute: ExecFn = (command, args) =>
      new Promise((resolve) => {
        execFile(
          command,
          args,
          {
            env: {
              ...process.env,
              CODEX_HOME: join(root, "codex"),
              HOME: root,
              PATH: `${root}:${process.env.PATH}`,
            },
          },
          (error, stdout) => resolve({ code: error ? 1 : 0, stdout }),
        );
      });
    const [reading] = await checkLocalUsage(execute, new Set(["codex"]));
    assert.equal(reading.buckets[0].usedPercent, 23);
    assert.equal(reading.buckets[0].windowMinutes, 10080);
    assert.equal(reading.planLabel, "Plus");
    const offer = await readCodexResetOffer(execute);
    assert.deepEqual(offer, {
      accountId: "account-a",
      count: 1,
      nextExpiresAt: null,
      cliHome: join(root, "codex"),
    });
    assert.ok(offer);
    assert.deepEqual(await redeemCodexResetCredit(offer, execute), {
      message: "Codex usage limits reset.",
      redeemed: true,
    });
    setAccount("account-b");
    assert.deepEqual(await redeemCodexResetCredit(offer, execute), {
      message: "The active Codex account changed. Open Usage again.",
      redeemed: false,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.concurrent.each([
  {
    provider: "claude",
    code: "expired",
    label: "Run Claude Code to renew its expired access token.",
    status: "error",
    rowState: "error",
  },
  {
    provider: "claude",
    code: "sign_in",
    label: "not signed in",
    status: "unavailable",
    rowState: "sign-in",
  },
  {
    provider: "codex",
    code: "token_expired",
    label: "Run Codex to refresh its expired access token.",
    status: "error",
    rowState: "error",
  },
])(
  "shows the $provider $code login state without carrying stale percentages",
  async ({ provider, code, label, status = "error", rowState = "error" }) => {
    const [reading] = await checkLocalUsage(
      async () => ({
        code: 0,
        stdout: JSON.stringify({
          code,
          live: { five_hour: { used_percentage: 50 } },
          primary: { window_minutes: 300, used_percent: 50 },
        }),
      }),
      new Set([provider]),
    );
    assert.equal(reading.label, label);
    assert.equal(reading.status, status);
    assert.equal(reading.rowState, rowState);
    assert.deepEqual(reading.buckets, []);
  },
);

test.each([
  ["no windows", {}],
  ["a window without a percentage", { five_hour: { resets_at: future() } }],
  ["non-object windows", { five_hour: "x", seven_day: 3 }],
])("a claude status line without usable windows yields nothing: %s", (_, input) => {
  assert.equal(parseClaudeStatusLine(input), null);
});

test("a claude status line reads both percentage shapes and clears expired windows", () => {
  const reading = parseClaudeStatusLine({
    five_hour: { utilization: 12, resets_at: future() },
    seven_day: { used_percentage: 40, resets_at: 1 },
  });
  assert.ok(reading);
  assert.deepEqual(
    reading.buckets.map((b) => [b.id, b.usedPercent]),
    [
      ["5h", 12],
      ["7d", 0],
    ],
  );
  assert.ok(reading.buckets[0].resetTime);
  assert.equal(reading.buckets[1].resetTime, null);
  assert.equal(reading.buckets[1].idleText, "7d");
});

test("an unparseable reset time leaves the claude window open", () => {
  const reading = parseClaudeStatusLine({
    five_hour: { used_percentage: 3, resets_at: "soon" },
  });
  assert.ok(reading);
  assert.equal(reading.buckets[0].resetTime, null);
  assert.equal(reading.buckets[0].usedPercent, 3);
});

test.each([
  ["blank input", ""],
  ["invalid json", "{"],
  ["an unknown code", '{"code":"mystery"}'],
])("codex usage that cannot be read yields nothing: %s", (_, text) => {
  assert.equal(parseCodexUsage(text), null);
});

test.for([
  ["token_expired", "error", "error"],
  ["sign_in", "unavailable", "sign-in"],
  ["no_credential", "unavailable", "sign-in"],
  ["api_key", "unavailable", "unavailable"],
])("codex failure %s is reported as %s", ([code, status, rowState]) => {
  const reading = parseCodexUsage(JSON.stringify({ code, source: "cache" }));
  assert.equal(reading?.status, status);
  assert.equal(reading?.rowState, rowState);
  assert.equal(reading?.buckets.length, 0);
});

test("a rate limited codex check reports a retry time only without cached windows", () => {
  const limited = parseCodexUsage(JSON.stringify({ code: "rate_limited", retryAfterSeconds: 60 }));
  assert.equal(limited?.status, "error");
  assert.equal(limited?.source, "http");
  assert.ok(limited?.retryAt);
  const cached = parseCodexUsage(
    JSON.stringify({
      code: "rate_limited",
      primary: { window_minutes: 300, used_percent: 5, resets_at: future() },
    }),
  );
  assert.equal(cached?.source, "cache");
  assert.equal(cached?.statusLabel, "Refresh failed — showing cached data");
  assert.equal(cached?.buckets[0].label, "5h");
});

test("codex windows are labelled by their length", () => {
  const reading = parseCodexUsage(
    JSON.stringify({
      planType: "plus",
      primary: { window_minutes: 10080, used_percent: 44, resets_at: String(future()) },
      secondary: { window_minutes: 90, used_percent: 1 },
    }),
  );
  assert.ok(reading);
  assert.deepEqual(
    reading.buckets.map((b) => [b.id, b.label, b.usedPercent]),
    [
      ["10080", "wk", 44],
      ["90", "90m", 1],
    ],
  );
  assert.equal(reading.planType, "plus");
  assert.ok(reading.updatedAt);
});

const probeClaude = async (payload: Record<string, unknown>): Promise<UsageReading[]> =>
  checkLocalUsage(
    async (_c, [, script]) => ({
      code: 0,
      stdout: script.includes("security") ? JSON.stringify(payload) : "",
    }),
    new Set(["claude"]),
  );

test.concurrent("claude extra usage reads money objects and legacy credits", async () => {
  const live = { five_hour: { used_percentage: 10 } };
  const [money] = await probeClaude({
    live,
    api: {
      spend: {
        used: { amount_minor: 1234, exponent: 2, currency: "EUR" },
        limit: { amount_minor: 2000, exponent: 2, currency: "CAD" },
        balance: { amount_minor: 100, exponent: 2, currency: "GBP" },
        percent: 50,
      },
    },
  });
  assert.deepEqual(money.extraUsage, {
    unit: "currency",
    spent: 12.34,
    spendLimit: 20,
    spentPercent: 50,
    balance: 1,
    currencyCode: "EUR",
  });
  const [legacy] = await probeClaude({
    live,
    api: { extra_usage: { used_credits: 123, monthly_limit: 500, decimal_places: 2 } },
  });
  assert.deepEqual(legacy.extraUsage, {
    unit: "currency",
    spent: 123,
    spendLimit: 500,
    spentPercent: 25,
    balance: 377,
    currencyCode: "USD",
  });
  const [fromLimit] = await probeClaude({
    live,
    api: { spend: { used: 1, limit: { money: 10, currency: "JPY" }, balance: 3 } },
  });
  assert.deepEqual(fromLimit.extraUsage, {
    unit: "currency",
    spent: 1,
    spendLimit: 10,
    spentPercent: 10,
    balance: 3,
    currencyCode: "JPY",
  });
  const [currency] = await probeClaude({
    live,
    api: { spend: { used: { amount_minor: 1, exponent: 0 }, currency: "CAD" } },
  });
  assert.equal(currency.extraUsage?.currencyCode, "CAD");
  const [none] = await probeClaude({ live, api: { limits: {} } });
  assert.equal(none.extraUsage, null);
});

test.concurrent.each([
  [
    "scope",
    {},
    "This Claude login does not allow reading usage.",
    "error",
    "Missing required scope",
  ],
  [
    "limited",
    {},
    "Claude usage is rate limited right now.",
    "error",
    "Claude usage is rate limited right now.",
  ],
  [
    "unavailable",
    {},
    "Claude usage could not be checked.",
    "error",
    "Claude usage could not be checked.",
  ],
  ["api_key", {}, "Usage unavailable", "unavailable", "Usage unavailable"],
  [
    "expired",
    { five_hour: { used_percentage: 20 } },
    "Run Claude Code to renew its expired access token.",
    "error",
    "Updates when Claude runs",
  ],
] as const)(
  "claude notice %s uses its own label",
  async (code, live, label, status, statusLabel) => {
    const [reading] = await probeClaude({ code, live });
    assert.equal(reading.label, label);
    assert.equal(reading.status, status);
    assert.equal(reading.statusLabel, statusLabel);
  },
);

test.concurrent("a temporary claude failure keeps cached windows and marks them stale", async () => {
  const api = { five_hour: { used_percentage: 30 } };
  const [reading] = await probeClaude({ code: "limited", api });
  assert.equal(reading.label, "Refresh failed — showing cached data");
  assert.equal(reading.stale, true);
  assert.equal(reading.buckets[0].usedPercent, 30);
  const [usable] = await probeClaude({
    code: "limited",
    live: { five_hour: { used_percentage: 30 } },
  });
  assert.equal(usable.status, "ok");
  assert.equal(usable.stale, undefined);
});

test.concurrent("codex prefers its recorded retry time and reads account usage failures", async () => {
  const reading = parseCodexUsage(
    JSON.stringify({
      code: "rate_limited",
      primary: { window_minutes: 300, used_percent: 5 },
      retryAt: "2026-12-10T00:00:00.000Z",
      retryAfterSeconds: 60,
    }),
  );
  assert.equal(reading?.retryAt, "2026-12-10T00:00:00.000Z");
  assert.equal(reading?.source, "cache");
  assert.equal(
    await readCodexUsageForAccount(
      async () => ({ code: 0, stdout: JSON.stringify({ code: "sign_in" }) }),
      "account-a",
    ).then((row) => row?.rowState),
    "sign-in",
  );
  assert.equal(
    await readCodexUsageForAccount(async () => ({ code: 1, stdout: "" }), "account-a"),
    null,
  );
  assert.equal(
    await readCodexUsageForAccount(async () => {
      throw new Error("no exec");
    }, "account-a"),
    null,
  );
});

test.concurrent("claude force refresh and empty snapshots stay empty", async () => {
  const scripts: string[] = [];
  const rows = await checkLocalUsage(
    async (_c, [, script]) => {
      scripts.push(script);
      return { code: 0, stdout: script.includes("security") ? "{}" : "" };
    },
    new Set(["claude"]),
    true,
  );
  assert.deepEqual(rows, []);
  assert.match(scripts[0], /\{ true; \}/);
  assert.deepEqual(await probeClaude({ api: { api: {} } }), []);
  assert.deepEqual(await probeClaude({}), []);
  assert.equal(
    await readCodexUsageForAccount(async () => ({ code: 0, stdout: "" }), "account-a"),
    null,
  );
});

test.concurrent("claude extra usage falls back for missing amounts and limit labels", async () => {
  const live = { five_hour: { used_percentage: 10 } };
  const [amounts] = await probeClaude({
    live,
    api: { spend: { used: { amount_minor: 1000 }, limit: { money: { amount_minor: 2000 } } } },
  });
  assert.equal(amounts.extraUsage?.spent, 10);
  assert.equal(amounts.extraUsage?.spendLimit, 20);
  assert.equal(amounts.extraUsage?.currencyCode, "USD");
  const [empty] = await probeClaude({ live, api: { spend: {} } });
  assert.equal(empty.extraUsage, null);
  const [limits] = await probeClaude({
    live,
    api: {
      limits: [
        { kind: "model", percent: 1 },
        { kind: "custom", percent: 2, scope: { model: { display_name: "Fable" } } },
      ],
    },
  });
  assert.deepEqual(
    limits.buckets.map((bucket) => bucket.label),
    ["5h", "model", "Fable"],
  );
  const [legacy] = await probeClaude({
    live,
    api: { extra_usage: { used_credits: 123, monthly_limit: 500 } },
  });
  assert.equal(legacy.extraUsage?.spent, 123);
  assert.equal(parseCodexUsage(JSON.stringify({ code: "rate_limited" }))?.retryAt, null);
});

test("claude status lines label monthly and unknown windows", () => {
  const reading = parseClaudeStatusLine({
    five_hour: { used_percentage: 1, resets_at: 1 },
    seven_day: { used_percentage: 2, resets_at: future() },
  });
  assert.ok(reading);
  assert.equal(reading.buckets[0].idleText, "5h");
  const codex = parseCodexUsage(
    JSON.stringify({
      primary: { window_minutes: 43200, used_percent: 3, resets_at: 1 },
      secondary: { window_minutes: 90, used_percent: 4 },
    }),
  );
  assert.ok(codex);
  assert.deepEqual(
    codex.buckets.map((bucket) => [bucket.kind, bucket.label, bucket.idleText]),
    [
      ["monthly", "30d", "30d"],
      ["weekly", "90m", undefined],
    ],
  );
});
