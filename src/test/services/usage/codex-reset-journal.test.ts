import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";

const state = vi.hoisted(() => ({ files: new Map<string, string>() }));

vi.mock("../../stubs/herdr.ts", () => ({
  appHome: () => "/app",
  readTextFile: async (path: string) => state.files.get(path) ?? null,
  writeTextFile: async (path: string, text: string, expected: string | null) => {
    const current = state.files.get(path) ?? null;
    if (current !== expected) throw new Error("concurrent file update");
    state.files.set(path, text);
    return null;
  },
}));

import {
  CODEX_RESET_JOURNAL_PATH,
  readCodexResetJournal,
  updateCodexResetJournal,
} from "../../../stores/usage/codex-reset-journal.js";

test("parallel journal updates preserve both durable attempts", async () => {
  state.files.clear();
  const entry = (accountId: string) => ({
    accountId,
    cliHome: "/codex",
    offerId: "offer-1",
    attemptId: `attempt-${accountId}`,
    countBefore: 1,
    state: "pending" as const,
    baseline: [],
    createdAt: "2026-12-03T00:00:00.000Z",
  });
  await Promise.all(
    ["account-a", "account-b"].map((accountId) =>
      updateCodexResetJournal((entries) => [...entries, entry(accountId)]),
    ),
  );
  assert.deepEqual((await readCodexResetJournal()).map(({ accountId }) => accountId).sort(), [
    "account-a",
    "account-b",
  ]);
  assert.ok(state.files.has(CODEX_RESET_JOURNAL_PATH));
});

test("an invalid journal is preserved and rejected rather than overwritten", async () => {
  state.files.set(CODEX_RESET_JOURNAL_PATH, "not-json");
  await assert.rejects(readCodexResetJournal(), SyntaxError);
  await assert.rejects(
    updateCodexResetJournal((entries) => entries),
    SyntaxError,
  );
  assert.equal(state.files.get(CODEX_RESET_JOURNAL_PATH), "not-json");
});
