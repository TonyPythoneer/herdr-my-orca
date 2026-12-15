import { BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY } from "@/settings/definitions/bottom-status-bar-state";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { reconcilePendingCodexReset } from "@/app/components/footer/status-bar/codex-reset-sync";
import { readCodexResetJournal } from "@/app/stores/usage/codex-reset-journal";
import type { CodexResetOffer } from "@/app/apis/agents/codex-usage";
import {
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

test("a spent offer confirms the redemption without retrying", async () => {
  resetCodexResetSyncState(state, {
    accountId: "account-a",
    cliHome: "/codex",
    offerId: "offer-1",
    count: 2,
  });
  await seedCodexResetEntry({ countBefore: 3 });
  await reconcilePendingCodexReset();
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.attempts.length, 0);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
});

test("a changed offer id leaves the pending entry alone", async () => {
  resetCodexResetSyncState(state, {
    accountId: "account-a",
    cliHome: "/codex",
    offerId: "offer-2",
    count: 1,
  });
  await seedCodexResetEntry();
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "pending");
  assert.equal(state.attempts.length, 0);
});

test("a confirmed pending redemption publishes the fresh reset", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry();
  state.redeemResult = { message: "reset", redeemed: true, uncertain: undefined };
  await reconcilePendingCodexReset();
  assert.equal(state.attempts.length, 1);
  assert.deepEqual(await readCodexResetJournal(), []);
  assert.equal(state.shared.has(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY), true);
});

test("an uncertain pending redemption stays uncertain", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry();
  state.redeemResult = { message: "maybe", redeemed: false, uncertain: true };
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "uncertain");
});

test("a declined pending redemption stays pending", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry();
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "pending");
});

test("a throwing pending redemption is marked uncertain", async () => {
  resetCodexResetSyncState(state);
  await seedCodexResetEntry();
  state.redeemThrows = true;
  await reconcilePendingCodexReset();
  const [entry] = await readCodexResetJournal();
  assert.equal(entry.state, "uncertain");
});
