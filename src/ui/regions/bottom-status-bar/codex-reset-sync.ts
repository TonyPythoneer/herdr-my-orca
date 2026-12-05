import { exec, setShared, shared } from "herdr";
import { run } from "../../../apis/native/herdr/core-routing.js";
import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "../../../config/definitions/bottom-status-bar-state.js";
import { MOD__BOTTOM_STATUS_BAR_ID } from "../../../config/definitions/mod-ids.js";
import {
  USAGE__CODEX_RESET_REFRESH_DELAY_MS,
  USAGE__CODEX_RESET_REFRESH_RETRIES,
  USAGE__SESSION_WINDOW_MINUTES,
  USAGE__WEEKLY_WINDOW_MINUTES,
} from "../../../config/system-settings/usage-policy.js";
import { isAgentEnabled } from "../../../stores/agent/switches.js";
import {
  codexResetJournalKey,
  readCodexResetJournal,
  updateCodexResetJournal,
  type CodexResetJournalEntry,
} from "../../../stores/usage/codex-reset-journal.js";
import {
  readCodexResetOffer,
  redeemCodexResetCredit,
  type CodexResetOffer,
} from "../../../apis/agents/codex-usage.js";
import { readCodexUsageForAccount } from "../../../apis/agents/local-usage.js";
import type { UsageReading } from "../../../stores/usage/usage.js";

const resultMessage = "Reset credit redeemed. Waiting for Codex usage to sync.";
const uncertainMessage =
  "Could not confirm the reset. It will be reconciled before another attempt.";
const resetJournalStateOrder = { pending: 0, uncertain: 1, redeemed: 2, reconciled: 3 } as const;
let reconciliation: Promise<void> | null = null;

function offerId(offer: CodexResetOffer): string {
  return offer.offerId ?? `${offer.nextExpiresAt ?? "no-expiry"}:${offer.count}`;
}

function offerHome(offer: CodexResetOffer): string {
  return offer.cliHome ?? "";
}

function matchesOffer(left: CodexResetOffer, right: CodexResetOffer): boolean {
  return (
    left.accountId === right.accountId &&
    offerHome(left) !== "" &&
    offerHome(left) === offerHome(right) &&
    offerId(left) === offerId(right) &&
    left.count === right.count
  );
}

function baseline(reading: UsageReading | null): CodexResetJournalEntry["baseline"] {
  return (reading?.buckets ?? []).map(({ windowMinutes, usedPercent, resetTime }) => ({
    windowMinutes,
    usedPercent,
    resetTime,
  }));
}

function previousReading(entry: CodexResetJournalEntry): UsageReading {
  return {
    provider: "codex",
    status: "ok",
    label: "",
    buckets: entry.baseline,
  };
}

function reflectsReset(fresh: UsageReading | null, previous: UsageReading | null): boolean {
  if (fresh?.status !== "ok") return false;
  const old = previous?.buckets ?? [];
  return [USAGE__SESSION_WINDOW_MINUTES, USAGE__WEEKLY_WINDOW_MINUTES].some((minutes) => {
    const after = fresh.buckets.find((window) => window.windowMinutes === minutes);
    const before = old.find((window) => window.windowMinutes === minutes);
    return Boolean(after && (!before || after.usedPercent < before.usedPercent));
  });
}

async function storeEntry(entry: CodexResetJournalEntry): Promise<CodexResetJournalEntry> {
  const updatedEntries = await updateCodexResetJournal((entries) => {
    const key = codexResetJournalKey(entry);
    const index = entries.findIndex((item) => codexResetJournalKey(item) === key);
    if (index < 0) return [...entries, entry];
    const existing = entries[index];
    if (resetJournalStateOrder[existing.state] >= resetJournalStateOrder[entry.state])
      return entries;
    const next = [...entries];
    next[index] = {
      ...existing,
      ...entry,
      attemptId: existing.attemptId,
      countBefore: existing.countBefore,
      baseline: existing.baseline,
      createdAt: existing.createdAt,
    };
    return next;
  });
  const persisted = updatedEntries.find(
    (item) => codexResetJournalKey(item) === codexResetJournalKey(entry),
  );
  if (!persisted) throw new Error("Codex reset attempt was not persisted.");
  return persisted;
}

async function removeEntry(entry: CodexResetJournalEntry): Promise<void> {
  await updateCodexResetJournal((entries) =>
    entries.filter(
      (item) =>
        codexResetJournalKey(item) !== codexResetJournalKey(entry) ||
        item.attemptId !== entry.attemptId ||
        resetJournalStateOrder[item.state] > resetJournalStateOrder[entry.state],
    ),
  );
}

async function publishReading(entry: CodexResetJournalEntry, reading: UsageReading): Promise<void> {
  const reconciled = { ...entry, state: "reconciled" as const, reconciledReading: reading };
  const persisted = await storeEntry(reconciled);
  const publishedReading = persisted.reconciledReading ?? reading;
  setShared(BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY, { ...publishedReading, detail: true });
  const readings = (shared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY) ?? []) as UsageReading[];
  setShared(BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY, [
    ...readings.filter((item) => item.provider !== "codex"),
    publishedReading,
  ]);
  run(`${MOD__BOTTOM_STATUS_BAR_ID}.sync-codex-reset`);
  await removeEntry(persisted);
}

async function newEntry(
  offer: CodexResetOffer,
  previous: UsageReading | null,
): Promise<CodexResetJournalEntry> {
  const entry: CodexResetJournalEntry = {
    accountId: offer.accountId,
    cliHome: offerHome(offer),
    offerId: offerId(offer),
    attemptId: crypto.randomUUID(),
    countBefore: offer.count,
    state: "pending",
    baseline: baseline(previous),
    createdAt: new Date().toISOString(),
  };
  if (!entry.cliHome) throw new Error("Codex home could not be verified before reset.");
  return storeEntry(entry);
}

async function recordRedeemed(entry: CodexResetJournalEntry): Promise<CodexResetJournalEntry> {
  const redeemed = { ...entry, state: "redeemed" as const, confirmedAt: new Date().toISOString() };
  return storeEntry(redeemed);
}

async function resolvePendingEntry(
  entry: CodexResetJournalEntry,
): Promise<CodexResetJournalEntry | null> {
  const current = await readCodexResetOffer();
  if (current?.accountId !== entry.accountId || offerHome(current) !== entry.cliHome) return null;
  if (current.count < entry.countBefore) return recordRedeemed(entry);
  if (offerId(current) !== entry.offerId) return null;
  try {
    const result = await redeemCodexResetCredit(
      { ...current, offerId: entry.offerId },
      exec,
      entry.attemptId,
    );
    if (result.redeemed) return recordRedeemed(entry);
    if (result.uncertain) return storeEntry({ ...entry, state: "uncertain" });
    return null;
  } catch {
    return storeEntry({ ...entry, state: "uncertain" });
  }
}

function isFreshResetReading(
  reading: UsageReading | null,
  entry: CodexResetJournalEntry,
  startedAt: number,
): reading is UsageReading {
  return Boolean(
    reading?.cliHome === entry.cliHome &&
    reading.updatedAt &&
    Date.parse(reading.updatedAt) >= startedAt &&
    reflectsReset(reading, previousReading(entry)),
  );
}

async function refreshAndPublish(
  entry: CodexResetJournalEntry,
  sleep: (ms: number) => Promise<void>,
): Promise<UsageReading | null> {
  for (let attempt = 0; attempt <= USAGE__CODEX_RESET_REFRESH_RETRIES; attempt++) {
    if (attempt > 0) await sleep(USAGE__CODEX_RESET_REFRESH_DELAY_MS);
    const fetchStartedAt = Date.now();
    if (entry.confirmedAt && fetchStartedAt < Date.parse(entry.confirmedAt)) continue;
    const fresh = await readCodexUsageForAccount(exec, entry.accountId);
    if (!isAgentEnabled("codex")) return null;
    const active = await readCodexResetOffer();
    if (active?.accountId !== entry.accountId || offerHome(active) !== entry.cliHome) return null;
    if (isFreshResetReading(fresh, entry, fetchStartedAt)) {
      await publishReading(entry, fresh);
      return fresh;
    }
  }
  return null;
}

async function reconcileEntry(
  initial: CodexResetJournalEntry,
  sleep: (ms: number) => Promise<void>,
): Promise<UsageReading | null> {
  if (initial.state === "reconciled") {
    if (!isAgentEnabled("codex")) return null;
    if (initial.reconciledReading) await publishReading(initial, initial.reconciledReading);
    else await removeEntry(initial);
    return initial.reconciledReading ?? null;
  }
  const entry =
    initial.state === "pending" || initial.state === "uncertain"
      ? await resolvePendingEntry(initial)
      : initial;
  if (!entry || entry.state !== "redeemed" || !isAgentEnabled("codex")) return null;
  return refreshAndPublish(entry, sleep);
}

export function reconcilePendingCodexReset(): Promise<void> {
  if (!isAgentEnabled("codex")) return Promise.resolve();
  reconciliation ??= (async () => {
    for (const entry of await readCodexResetJournal())
      await reconcileEntry(entry, (ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  })()
    .catch(() => undefined)
    .finally(() => {
      reconciliation = null;
    });
  return reconciliation;
}

export async function redeemAndSyncCodexUsage(
  offer: CodexResetOffer,
  previous: UsageReading | null,
  sleep: (ms: number) => Promise<void>,
): Promise<{ message: string; reading?: UsageReading }> {
  if (!isAgentEnabled("codex"))
    return { message: "Codex is switched off. The reset will wait until it is enabled." };
  const current = await readCodexResetOffer();
  if (!current || !matchesOffer(offer, current))
    return { message: "The active Codex account or reset offer changed. Open Usage again." };
  let entry = (await readCodexResetJournal()).find(
    (candidate) =>
      codexResetJournalKey(candidate) ===
      codexResetJournalKey({
        accountId: current.accountId,
        cliHome: offerHome(current),
        offerId: offerId(current),
      }),
  );
  if (!entry) entry = await newEntry(current, previous);
  if (resetJournalStateOrder[entry.state] >= resetJournalStateOrder.redeemed) {
    const reading = await reconcileEntry(entry, sleep);
    return reading ? { message: "Codex usage limits reset.", reading } : { message: resultMessage };
  }
  if (!isAgentEnabled("codex"))
    return { message: "Codex is switched off. The reset will wait until it is enabled." };
  try {
    const result = await redeemCodexResetCredit(current, exec, entry.attemptId);
    if (result.uncertain) {
      await storeEntry({ ...entry, state: "uncertain" });
      return { message: uncertainMessage };
    }
    if (!result.redeemed) {
      await removeEntry(entry);
      return { message: result.message };
    }
    entry = await recordRedeemed(entry);
  } catch {
    await storeEntry({ ...entry, state: "uncertain" });
    return { message: uncertainMessage };
  }
  const reading = await reconcileEntry(entry, sleep);
  return reading ? { message: "Codex usage limits reset.", reading } : { message: resultMessage };
}
