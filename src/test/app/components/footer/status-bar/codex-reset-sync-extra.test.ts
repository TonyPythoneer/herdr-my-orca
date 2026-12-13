import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "@/settings/definitions/bottom-status-bar-state";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { setAgentSwitches } from "@/app/stores/agent/switches";
import {
  reconcilePendingCodexReset,
  redeemAndSyncCodexUsage,
} from "@/app/components/footer/status-bar/codex-reset-sync";
import {
  readCodexResetJournal,
  updateCodexResetJournal,
  CODEX_RESET_JOURNAL_PATH,
  type CodexResetJournalEntry,
} from "@/app/stores/usage/codex-reset-journal";
import type { CodexResetOffer } from "@/app/apis/agents/codex-usage";
import type { UsageReading } from "@/app/stores/usage/usage";

const state = vi.hoisted(() => ({
  files: new Map<string, string>(),
  offer: null as CodexResetOffer | null,
  redeemResult: { message: "", redeemed: false, uncertain: false as boolean | undefined },
  redeemThrows: false,
  attempts: [] as string[],
  usageReads: 0,
  onUsageRead: null as (() => void) | null,
  onJournalRead: null as (() => void) | null,
  shared: new Map<string, unknown>(),
  runs: [] as string[],
  reading: null as UsageReading | null,
  journalReads: 0,
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/app",
  exec: async () => ({ code: 0, stdout: "" }),
  readTextFile: async (path: string) => {
    const text = state.files.get(path) ?? null;
    if (path.endsWith("/codex-reset-journal.json") && state.onJournalRead) {
      state.journalReads++;
      state.onJournalRead();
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

vi.mock("@/app/apis/agents/codex-usage.js", () => ({
  readCodexResetOffer: async () => (state.offer ? { ...state.offer } : null),
  redeemCodexResetCredit: async (_offer: CodexResetOffer, _exec: unknown, attemptId: string) => {
    state.attempts.push(attemptId);
    if (state.redeemThrows) throw new Error("redeem unavailable");
    return { ...state.redeemResult };
  },
}));

vi.mock("@/app/apis/agents/local-usage.js", () => ({
  readCodexUsageForAccount: async () => {
    state.usageReads++;
    state.onUsageRead?.();
    return state.reading ? { ...state.reading, updatedAt: new Date().toISOString() } : null;
  },
}));

const baselineBuckets = (): UsageReading["buckets"] => [
  { windowMinutes: 10_080, usedPercent: 70, resetTime: "2026-12-10T00:00:00Z" },
];

const freshReading = (): UsageReading => ({
  provider: "codex",
  status: "ok",
  label: "",
  cliHome: "/codex",
  updatedAt: new Date().toISOString(),
  buckets: [{ windowMinutes: 10_080, usedPercent: 0, resetTime: "2026-12-17T00:00:00Z" }],
});

function resetState(
  offer: CodexResetOffer | null = {
    accountId: "account-a",
    cliHome: "/codex",
    offerId: "offer-1",
    count: 1,
  },
) {
  state.files.clear();
  state.offer = offer;
  state.redeemResult = { message: "", redeemed: false, uncertain: false };
  state.redeemThrows = false;
  state.attempts = [];
  state.usageReads = 0;
  state.onUsageRead = null;
  state.onJournalRead = null;
  state.journalReads = 0;
  state.shared.clear();
  state.runs = [];
  state.reading = freshReading();
  setAgentSwitches(new Set());
}

async function seedEntry(overrides: Partial<CodexResetJournalEntry> = {}): Promise<void> {
  await updateCodexResetJournal((entries) => [
    ...entries,
    {
      accountId: "account-a",
      cliHome: "/codex",
      offerId: "offer-1",
      attemptId: "seed-attempt",
      countBefore: 1,
      state: "pending",
      baseline: baselineBuckets(),
      createdAt: new Date().toISOString(),
      ...overrides,
    },
  ]);
}

test("an offer without an id falls back to its expiry identity", async () => {
  resetState({ accountId: "account-a", cliHome: "/codex", count: 2 });
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", count: 2 },
    { provider: "codex", status: "ok", label: "", buckets: baselineBuckets() },
    async () => undefined,
  );
  assert.match(result.message, /limits reset/);
  assert.equal(state.attempts.length, 1);
  assert.deepEqual(await readCodexResetJournal(), []);
});

test("an offer expiry identity uses the no-expiry marker without a date", async () => {
  resetState({
    accountId: "account-a",
    cliHome: "/codex",
    nextExpiresAt: "2027-01-01T00:00:00Z",
    count: 1,
  });
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", nextExpiresAt: "2027-01-01T00:00:00Z", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /limits reset/);
  const [entry] = await readCodexResetJournal();
  assert.equal(entry, undefined);
  void result;
});

test("an offer without a CLI home cannot start a reset", async () => {
  resetState({ accountId: "account-a", count: 1 });
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /changed/);
  assert.equal(state.attempts.length, 0);
});

test("a disabled Codex agent holds the reset until it is enabled", async () => {
  resetState();
  setAgentSwitches(new Set(["codex"]));
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /switched off/);
  assert.equal(state.attempts.length, 0);
});

test("a declined redemption removes the journal entry", async () => {
  resetState();
  state.redeemResult = { message: "not now", redeemed: false, uncertain: false };
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.equal(result.message, "not now");
  assert.deepEqual(await readCodexResetJournal(), []);
});

test("a throwing redemption keeps an uncertain journal entry", async () => {
  resetState();
  state.redeemThrows = true;
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /reconciled before another attempt/);
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "uncertain");
});

test("an already redeemed entry reconciles without redeeming again", async () => {
  resetState();
  await seedEntry({
    state: "redeemed",
    confirmedAt: new Date().toISOString(),
  });
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /limits reset/);
  assert.ok(result.reading);
  assert.equal(state.attempts.length, 0);
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.runs.length, 1);
});

test("an agent switched off during the lookup holds a pending entry", async () => {
  resetState();
  await seedEntry();
  state.onJournalRead = () => setAgentSwitches(new Set(["codex"]));
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /switched off/);
  assert.equal(state.attempts.length, 0);
  assert.equal((await readCodexResetJournal())[0].state, "pending");
});

test("a corrupt journal is swallowed by the reconciliation loop", async () => {
  resetState();
  state.files.set(CODEX_RESET_JOURNAL_PATH, "not a journal");
  await reconcilePendingCodexReset();
  state.files.set(CODEX_RESET_JOURNAL_PATH, JSON.stringify({ version: 1, entries: [] }));
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 0);
});

test("a reconciled entry without a reading is dropped from the journal", async () => {
  resetState();
  await seedEntry({ state: "reconciled" });
  await reconcilePendingCodexReset();
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), false);
  assert.equal(state.usageReads, 0);
});

test("a reconciled entry with a reading republishes it", async () => {
  resetState();
  await seedEntry({
    state: "reconciled",
    reconciledReading: freshReading(),
  });
  await reconcilePendingCodexReset();
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
  assert.equal(state.runs.length, 1);
});

test("a reconciled entry waits while Codex is disabled", async () => {
  resetState();
  await seedEntry({ state: "reconciled", reconciledReading: freshReading() });
  setAgentSwitches(new Set(["codex"]));
  await reconcilePendingCodexReset();
  assert.equal((await readCodexResetJournal())[0].state, "reconciled");
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), false);
});

test("a pending entry from another account is left untouched", async () => {
  resetState({ accountId: "account-b", cliHome: "/codex", offerId: "offer-1", count: 1 });
  await seedEntry();
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "pending");
  assert.equal(state.attempts.length, 0);
});

test("a spent offer confirms the redemption without retrying", async () => {
  resetState({ accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 2 });
  await seedEntry({ countBefore: 3 });
  await reconcilePendingCodexReset();
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.attempts.length, 0);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
});

test("a changed offer id leaves the pending entry alone", async () => {
  resetState({ accountId: "account-a", cliHome: "/codex", offerId: "offer-2", count: 1 });
  await seedEntry();
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "pending");
  assert.equal(state.attempts.length, 0);
});

test("a confirmed pending redemption publishes the fresh reset", async () => {
  resetState();
  await seedEntry();
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  await reconcilePendingCodexReset();
  assert.equal(state.attempts.length, 1);
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
});

test("an uncertain pending redemption stays uncertain", async () => {
  resetState();
  await seedEntry();
  state.redeemResult = { message: "maybe", redeemed: false, uncertain: true };
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "uncertain");
});

test("a declined pending redemption stays pending", async () => {
  resetState();
  await seedEntry();
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "pending");
});

test("a throwing pending redemption is marked uncertain", async () => {
  resetState();
  await seedEntry();
  state.redeemThrows = true;
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "uncertain");
});

test("a future confirmation time skips usage reads until the retries pass", async () => {
  resetState();
  await seedEntry({
    state: "redeemed",
    confirmedAt: new Date(Date.now() + 60_000).toISOString(),
  });
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 0);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
});

test("an agent disabled during the refresh stops the publish", async () => {
  resetState();
  await seedEntry({ state: "redeemed", confirmedAt: new Date().toISOString() });
  state.onUsageRead = () => setAgentSwitches(new Set(["codex"]));
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 1);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), false);
});

test("a changed offer during the refresh stops the publish", async () => {
  resetState();
  await seedEntry({ state: "redeemed", confirmedAt: new Date().toISOString() });
  state.onUsageRead = () => {
    state.offer = { accountId: "account-b", cliHome: "/codex", offerId: "offer-1", count: 1 };
  };
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 1);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
});

test("a non-ok reading never reconciles the reset", async () => {
  resetState();
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  state.reading = { ...freshReading(), status: "error" };
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /Waiting for Codex usage to sync/);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
  assert.equal(state.usageReads, 4);
});

test("a missing reading leaves the reset waiting for sync", async () => {
  resetState();
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  state.reading = null;
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", cliHome: "/codex", offerId: "offer-1", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /Waiting for Codex usage to sync/);
  assert.equal(state.usageReads, 4);
});
