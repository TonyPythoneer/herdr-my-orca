import { appHome } from "herdr";
import { readSettingsText, writeSettingsText } from "@/app/storage/disk/agent-settings";
import type { UsageBucket, UsageReading } from "@/app/stores/usage/usage";

export const CODEX_RESET_JOURNAL_PATH = `${appHome()}/codex-reset-journal.json`;

export type CodexResetJournalState = "pending" | "uncertain" | "redeemed" | "reconciled";
export type CodexResetJournalEntry = {
  accountId: string;
  cliHome: string;
  offerId: string;
  attemptId: string;
  countBefore: number;
  state: CodexResetJournalState;
  baseline: Pick<UsageBucket, "windowMinutes" | "usedPercent" | "resetTime">[];
  createdAt: string;
  confirmedAt?: string;
  reconciledReading?: UsageReading;
};
type Journal = { version: 1; entries: CodexResetJournalEntry[] };

let writes = Promise.resolve();

function emptyJournal(): Journal {
  return { version: 1, entries: [] };
}

function parseJournal(text: string | null | undefined): Journal {
  if (!text) return emptyJournal();
  const value: unknown = JSON.parse(text);
  if (
    typeof value !== "object" ||
    value === null ||
    (value as Journal).version !== 1 ||
    !Array.isArray((value as Journal).entries)
  )
    throw new Error("Codex reset journal has an unsupported format.");
  const entries = (value as Journal).entries;
  if (
    entries.some(
      (entry) =>
        !entry ||
        typeof entry.accountId !== "string" ||
        typeof entry.cliHome !== "string" ||
        typeof entry.offerId !== "string" ||
        typeof entry.attemptId !== "string" ||
        !Number.isSafeInteger(entry.countBefore) ||
        !["pending", "uncertain", "redeemed", "reconciled"].includes(entry.state) ||
        !Array.isArray(entry.baseline),
    )
  )
    throw new Error("Codex reset journal contains an invalid entry.");
  return { version: 1, entries };
}

export function codexResetJournalKey(
  entry: Pick<CodexResetJournalEntry, "accountId" | "cliHome" | "offerId">,
): string {
  return JSON.stringify([entry.accountId, entry.cliHome, entry.offerId]);
}

export async function readCodexResetJournal(): Promise<CodexResetJournalEntry[]> {
  return parseJournal(await readSettingsText(CODEX_RESET_JOURNAL_PATH, null)).entries;
}

export function updateCodexResetJournal(
  update: (entries: CodexResetJournalEntry[]) => CodexResetJournalEntry[],
): Promise<CodexResetJournalEntry[]> {
  const write = writes.then(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const previous = await readSettingsText(CODEX_RESET_JOURNAL_PATH, null);
      const entries = update(parseJournal(previous).entries);
      const next = JSON.stringify({ version: 1, entries });
      try {
        await writeSettingsText(CODEX_RESET_JOURNAL_PATH, next, previous);
        return entries;
      } catch (error) {
        if (attempt === 2) throw error;
      }
    }
    throw new Error("Could not update Codex reset journal.");
  });
  writes = write.then(
    () => undefined,
    () => undefined,
  );
  return write;
}
