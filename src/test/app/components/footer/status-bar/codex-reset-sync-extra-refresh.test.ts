import { BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY } from "@/settings/definitions/bottom-status-bar-state";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { setAgentSwitches } from "@/app/stores/agent/switches";
import {
  reconcilePendingCodexReset,
  redeemAndSyncCodexUsage,
} from "@/app/components/footer/status-bar/codex-reset-sync";
import { readCodexResetJournal } from "@/app/stores/usage/codex-reset-journal";
import type { CodexResetOffer } from "@/app/apis/agents/codex-usage";
import {
  freshReading,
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

test("a future confirmation time skips usage reads until the retries pass", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry({
    state: "redeemed",
    confirmedAt: new Date(Date.now() + 60_000).toISOString(),
  });
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 0);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
});

test("an agent disabled during the refresh stops the publish", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry({ state: "redeemed", confirmedAt: new Date().toISOString() });
  state.onUsageRead = () => setAgentSwitches(new Set(["codex"]));
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 1);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), false);
});

test("a changed offer during the refresh stops the publish", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry({ state: "redeemed", confirmedAt: new Date().toISOString() });
  state.onUsageRead = () => {
    state.offer = { accountId: "account-b", cliHome: "/codex", offerId: "offer-1", count: 1 };
  };
  await reconcilePendingCodexReset();
  assert.equal(state.usageReads, 1);
  assert.equal((await readCodexResetJournal())[0].state, "redeemed");
});

test("a non-ok reading never reconciles the reset", async () => {
  resetCodexResetSyncState(state);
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
  resetCodexResetSyncState(state);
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
