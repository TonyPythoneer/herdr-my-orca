import { setAgentSwitches } from "@/app/stores/agent/switches";
import {
  updateCodexResetJournal,
  type CodexResetJournalEntry,
} from "@/app/stores/usage/codex-reset-journal";
import type { CodexResetOffer } from "@/app/apis/agents/codex-usage";
import type { UsageReading } from "@/app/stores/usage/usage";

export type CodexResetSyncState = {
  files: Map<string, string>;
  offer: CodexResetOffer | null;
  redeemResult: { message: string; redeemed: boolean; uncertain: boolean | undefined };
  redeemThrows: boolean;
  attempts: string[];
  usageReads: number;
  onUsageRead: (() => void) | null;
  onJournalRead: (() => void) | null;
  shared: Map<string, unknown>;
  runs: string[];
  reading: UsageReading | null;
  journalReads: number;
};

export const baselineBuckets = (): UsageReading["buckets"] => [
  { windowMinutes: 10_080, usedPercent: 70, resetTime: "2026-12-10T00:00:00Z" },
];

export const freshReading = (): UsageReading => ({
  provider: "codex",
  status: "ok",
  label: "",
  cliHome: "/codex",
  updatedAt: new Date().toISOString(),
  buckets: [{ windowMinutes: 10_080, usedPercent: 0, resetTime: "2026-12-17T00:00:00Z" }],
});

export function resetCodexResetSyncState(
  state: CodexResetSyncState,
  offer: CodexResetOffer | null = {
    accountId: "account-a",
    cliHome: "/codex",
    offerId: "offer-1",
    count: 1,
  },
): void {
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

export async function seedCodexResetEntry(
  overrides: Partial<CodexResetJournalEntry> = {},
): Promise<void> {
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
