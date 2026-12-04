import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "../../../../src/config/definitions/bottom-status-bar-state.js";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  isAgentEnabled,
  setAgentSwitches,
} from "../../../../src/composables/bottom-status-bar/agent-switches.js";
import {
  reconcilePendingCodexReset,
  redeemAndSyncCodexUsage,
} from "../../../../src/composables/bottom-status-bar/codex-reset-sync.js";
import {
  readCodexResetJournal,
  updateCodexResetJournal,
} from "../../../../src/services/usage/codex-reset-journal.js";
import type { CodexResetOffer } from "../../../../src/services/usage/codex-usage.js";
import type { UsageReading } from "../../../../src/services/usage/usage.js";

const state = vi.hoisted(() => ({
  files: new Map<string, string>(),
  offer: { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
  redeemResult: {
    message: "Could not confirm",
    redeemed: false,
    uncertain: true as boolean | undefined,
  },
  redeemHandler: null as
    | ((index: number) => Promise<{ message: string; redeemed: boolean; uncertain?: boolean }>)
    | null,
  attempts: [] as string[],
  journalReadGate: null as Promise<void> | null,
  journalReadGateRelease: null as (() => void) | null,
  journalReads: 0,
  reads: 0,
  usageReads: 0,
  shared: new Map<string, unknown>(),
  runs: [] as string[],
  reading: null as UsageReading | null,
}));

vi.mock("herdr", () => ({
  appHome: () => "/app",
  exec: async () => ({ code: 0, stdout: "" }),
  readTextFile: async (path: string) => {
    const text = state.files.get(path) ?? null;
    if (path.endsWith("/codex-reset-journal.json") && state.journalReadGate) {
      state.journalReads++;
      if (state.journalReads === 2) state.journalReadGateRelease?.();
      await state.journalReadGate;
    }
    return text;
  },
  writeTextFile: async (path: string, text: string, expected: string | null) => {
    const current = state.files.get(path) ?? null;
    if (current !== expected) throw new Error("concurrent file update");
    state.files.set(path, text);
    return null;
  },
  run: (command: string) => state.runs.push(command),
  setShared: (key: string, value: unknown) => state.shared.set(key, value),
  shared: (key: string) => state.shared.get(key),
  knownAgents: async () => [],
}));

vi.mock("../../../../src/services/usage/codex-usage.js", () => ({
  readCodexResetOffer: async () => {
    state.reads++;
    return { ...state.offer };
  },
  redeemCodexResetCredit: async (_offer: CodexResetOffer, _exec: unknown, attemptId: string) => {
    const index = state.attempts.length;
    state.attempts.push(attemptId);
    if (state.redeemHandler) return state.redeemHandler(index);
    return { ...state.redeemResult };
  },
}));

vi.mock("../../../../src/services/usage/local-usage.js", () => ({
  readCodexUsageForAccount: async () => {
    state.usageReads++;
    return state.reading ? { ...state.reading, updatedAt: new Date().toISOString() } : null;
  },
}));

import { CODEX_RESET_JOURNAL_PATH } from "../../../../src/services/usage/codex-reset-journal.js";

const baseline = (): UsageReading => ({
  provider: "codex",
  status: "ok",
  label: "",
  buckets: [{ windowMinutes: 10_080, usedPercent: 70, resetTime: "2026-12-10T00:00:00Z" }],
});

function resetState() {
  state.files.clear();
  state.offer = { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 };
  state.redeemResult = { message: "Could not confirm", redeemed: false, uncertain: true };
  state.redeemHandler = null;
  state.attempts = [];
  state.journalReadGate = null;
  state.journalReadGateRelease = null;
  state.journalReads = 0;
  state.reads = 0;
  state.usageReads = 0;
  state.shared.clear();
  state.runs = [];
  state.reading = {
    provider: "codex",
    status: "ok",
    label: "",
    cliHome: "/codex",
    updatedAt: new Date().toISOString(),
    buckets: [{ windowMinutes: 10_080, usedPercent: 0, resetTime: "2026-12-17T00:00:00Z" }],
  };
  setAgentSwitches(new Set());
}

test("uncertain redemption reuses the attempt after restart and publishes only fresh matching usage", async () => {
  resetState();
  const offer: CodexResetOffer = { ...state.offer };
  const first = await redeemAndSyncCodexUsage(offer, baseline(), async () => undefined);
  assert.match(first.message, /reconciled before another attempt/);
  const [pending] = await readCodexResetJournal();
  assert.equal(pending.state, "uncertain");
  assert.equal(state.attempts.length, 1);

  state.offer = { ...state.offer, count: 0 };
  state.shared.set(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY, [
    { provider: "claude", status: "ok", label: "", buckets: [] },
  ]);
  await reconcilePendingCodexReset();
  assert.equal(state.attempts.length, 1, "count drop confirms the original spend without retry");
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.get(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY) !== undefined, true);
  assert.equal(
    (state.shared.get(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY) as UsageReading[])
      .map((row) => row.provider)
      .sort()
      .join(","),
    "claude,codex",
  );
  assert.equal(state.runs.length, 1);
  assert.equal(isAgentEnabled("codex"), true);
  assert.ok(state.files.has(CODEX_RESET_JOURNAL_PATH));
});

test("a changed account or CLI home cannot start a reset transaction", async () => {
  resetState();
  state.offer = { ...state.offer, accountId: "account-b" };
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    baseline(),
    async () => undefined,
  );
  assert.match(result.message, /changed/);
  assert.equal(state.attempts.length, 0);
  assert.deepEqual(await readCodexResetJournal(), []);
});

test("an unchanged offer retries with the same idempotency key", async () => {
  resetState();
  await redeemAndSyncCodexUsage({ ...state.offer }, baseline(), async () => undefined);
  const firstAttempt = state.attempts[0];
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  await reconcilePendingCodexReset();
  assert.equal(state.attempts.length, 2);
  assert.equal(state.attempts[1], firstAttempt);
  assert.deepEqual(await readCodexResetJournal(), []);
});

test("a disabled Codex agent holds the journal without reading usage", async () => {
  resetState();
  await updateCodexResetJournal((entries) => [
    ...entries,
    {
      accountId: "account-a",
      cliHome: "/codex",
      offerId: "offer-1",
      attemptId: "stable-attempt",
      countBefore: 1,
      state: "redeemed",
      baseline: baseline().buckets,
      createdAt: new Date().toISOString(),
      confirmedAt: new Date().toISOString(),
    },
  ]);
  setAgentSwitches(new Set(["codex"]));
  await reconcilePendingCodexReset();
  assert.equal(state.reads, 0);
  assert.equal(state.usageReads, 0);
  assert.equal(state.attempts.length, 0);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
  setAgentSwitches(new Set());
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 1, "the first enabled pass reconciles after restart");
  assert.deepEqual(await readCodexResetJournal(), []);
});

test("a changed reset time without lower usage does not reconcile the reset", async () => {
  resetState();
  state.reading = {
    ...baseline(),
    cliHome: "/codex",
    buckets: [{ windowMinutes: 10_080, usedPercent: 70, resetTime: "2026-12-17T00:00:00Z" }],
  };
  await updateCodexResetJournal((entries) => [
    ...entries,
    {
      accountId: "account-a",
      cliHome: "/codex",
      offerId: "offer-1",
      attemptId: "stable-attempt",
      countBefore: 1,
      state: "redeemed",
      baseline: baseline().buckets,
      createdAt: new Date().toISOString(),
      confirmedAt: new Date().toISOString(),
    },
  ]);

  await reconcilePendingCodexReset();

  assert.equal((await readCodexResetJournal())[0]?.state, "redeemed");
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), false);
});

test("a newly visible Codex window confirms reset visibility", async () => {
  resetState();
  const before = baseline();
  state.reading = {
    ...before,
    cliHome: "/codex",
    buckets: [
      ...before.buckets,
      { windowMinutes: 300, usedPercent: 25, resetTime: "2026-12-04T00:00:00Z" },
    ],
  };
  await updateCodexResetJournal((entries) => [
    ...entries,
    {
      accountId: "account-a",
      cliHome: "/codex",
      offerId: "offer-1",
      attemptId: "stable-attempt",
      countBefore: 1,
      state: "redeemed",
      baseline: before.buckets,
      createdAt: new Date().toISOString(),
      confirmedAt: new Date().toISOString(),
    },
  ]);

  await reconcilePendingCodexReset();

  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
});

test("independent sync instances reuse one attempt for the same offer", async () => {
  resetState();
  let releaseReads!: () => void;
  state.journalReadGate = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });
  state.journalReadGateRelease = releaseReads;
  await vi.resetModules();
  const secondSync =
    await import("../../../../src/composables/bottom-status-bar/codex-reset-sync.js");
  const offer: CodexResetOffer = { ...state.offer };

  await Promise.all([
    redeemAndSyncCodexUsage(offer, baseline(), async () => undefined),
    secondSync.redeemAndSyncCodexUsage(offer, baseline(), async () => undefined),
  ]);

  assert.equal(state.attempts.length, 2);
  assert.equal(state.attempts[0], state.attempts[1]);
  const entries = await readCodexResetJournal();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].attemptId, state.attempts[0]);
});

test("a stale uncertain result cannot replace the attempt or downgrade redeemed state", async () => {
  resetState();
  const attempt: CodexResetOffer = { ...state.offer };
  await updateCodexResetJournal((entries) => [
    ...entries,
    {
      accountId: attempt.accountId,
      cliHome: attempt.cliHome ?? "",
      offerId: attempt.offerId ?? "",
      attemptId: "stable-attempt",
      countBefore: attempt.count,
      state: "pending",
      baseline: baseline().buckets,
      createdAt: new Date().toISOString(),
    },
  ]);
  let started!: () => void;
  const redeemStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  let releaseRedeem!: () => void;
  const finishRedeem = new Promise<void>((resolve) => {
    releaseRedeem = resolve;
  });
  state.redeemHandler = async (index) => {
    if (index === 0) {
      started();
      await finishRedeem;
      return { message: "Could not confirm", redeemed: false, uncertain: true };
    }
    return { message: "reset", redeemed: true };
  };
  state.reading = {
    ...baseline(),
    cliHome: "/codex",
    updatedAt: new Date().toISOString(),
  };

  const first = redeemAndSyncCodexUsage(attempt, baseline(), async () => undefined);
  await redeemStarted;
  await updateCodexResetJournal((entries) =>
    entries.map((entry) =>
      entry.attemptId === "stable-attempt"
        ? { ...entry, state: "redeemed", confirmedAt: new Date().toISOString() }
        : entry,
    ),
  );
  releaseRedeem();
  await first;

  const [persisted] = await readCodexResetJournal();
  assert.equal(persisted.attemptId, "stable-attempt");
  assert.equal(persisted.state, "redeemed");
});
