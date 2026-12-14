import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { setAgentSwitches } from "@/app/stores/agent/switches";
import { redeemAndSyncCodexUsage } from "@/app/components/footer/status-bar/codex-reset-sync";
import { readCodexResetJournal } from "@/app/stores/usage/codex-reset-journal";
import type { CodexResetOffer } from "@/app/apis/agents/codex-usage";
import {
  baselineBuckets,
  resetCodexResetSyncState,
  seedCodexResetEntry,
  type CodexResetSyncState,
} from "@/test/support/codex-reset-sync-harness";

const state = vi.hoisted((): CodexResetSyncState => ({
  files: new Map<string, string>(),
  offer: null,
  redeemResult: { message: "", redeemed: false, uncertain: false },
  redeemThrows: false,
  attempts: [],
  usageReads: 0,
  onUsageRead: null,
  onJournalRead: null,
  shared: new Map<string, unknown>(),
  runs: [],
  reading: null,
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

test("an offer without an id falls back to its expiry identity", async () => {
  resetCodexResetSyncState(state, { accountId: "account-a", cliHome: "/codex", count: 2 });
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
  resetCodexResetSyncState(state, {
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
  resetCodexResetSyncState(state, { accountId: "account-a", count: 1 });
  const result = await redeemAndSyncCodexUsage(
    { accountId: "account-a", count: 1 },
    null,
    async () => undefined,
  );
  assert.match(result.message, /changed/);
  assert.equal(state.attempts.length, 0);
});

test("a disabled Codex agent holds the reset until it is enabled", async () => {
  resetCodexResetSyncState(state);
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
  resetCodexResetSyncState(state);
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
  resetCodexResetSyncState(state);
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
  resetCodexResetSyncState(state);
  await seedCodexResetEntry({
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
  resetCodexResetSyncState(state);
  await seedCodexResetEntry();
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
