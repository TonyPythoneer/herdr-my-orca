import { FREEBUFF__AGENT_KEY } from "@/settings/definitions/usage-stats-storage";
import type { UsageRow } from "@/app/models/usage-stats";

export type FreebuffLedger = {
  version: 1;
  agent: typeof FREEBUFF__AGENT_KEY;
  exportedAt: number;
  importSig: string;
  rows: UsageRow[];
};

export const emptyFreebuffLedger = (): FreebuffLedger => ({
  version: 1,
  agent: FREEBUFF__AGENT_KEY,
  exportedAt: 0,
  importSig: "",
  rows: [],
});

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function parseRow(value: unknown): UsageRow | null {
  if (!Array.isArray(value) || value.length !== 7) return null;
  if (
    !isCount(value[0]) ||
    !isCount(value[3]) ||
    !isCount(value[4]) ||
    !isCount(value[5]) ||
    !isCount(value[6])
  )
    return null;
  return [
    Math.floor(value[0]),
    FREEBUFF__AGENT_KEY,
    typeof value[2] === "string" && value[2] ? value[2] : `${FREEBUFF__AGENT_KEY}-${value[0]}`,
    value[3],
    value[4],
    value[5],
    value[6],
  ];
}

function parseDocument(
  text: string | null | undefined,
): { exportedAt: number; rows: UsageRow[] } | null {
  try {
    const value = JSON.parse(text ?? "") as Partial<{
      version: number;
      agent: string;
      exportedAt: unknown;
      rows: unknown;
    }> | null;
    if (value?.version !== 1 || value.agent !== FREEBUFF__AGENT_KEY || !Array.isArray(value.rows))
      return null;
    return {
      exportedAt:
        typeof value.exportedAt === "number" && Number.isFinite(value.exportedAt)
          ? value.exportedAt
          : 0,
      rows: value.rows.flatMap((row) => {
        const parsed = parseRow(row);
        return parsed ? [parsed] : [];
      }),
    };
  } catch {
    return null;
  }
}

export function parseFreebuffUsage(text: string | null | undefined): UsageRow[] {
  return [...byDay(parseDocument(text)?.rows ?? []).values()];
}

export function parseFreebuffLedgerValue(value: unknown): FreebuffLedger | undefined {
  const ledger = value as Partial<FreebuffLedger> | null;
  if (
    !ledger ||
    ledger.version !== 1 ||
    ledger.agent !== FREEBUFF__AGENT_KEY ||
    !Array.isArray(ledger.rows)
  )
    return undefined;
  return {
    version: 1,
    agent: FREEBUFF__AGENT_KEY,
    exportedAt:
      typeof ledger.exportedAt === "number" && Number.isFinite(ledger.exportedAt)
        ? ledger.exportedAt
        : 0,
    importSig: typeof ledger.importSig === "string" ? ledger.importSig : "",
    rows: ledger.rows.flatMap((row) => {
      const parsed = parseRow(row);
      return parsed ? [parsed] : [];
    }),
  };
}

export function parseFreebuffLedger(text: string | null | undefined): FreebuffLedger {
  try {
    return parseFreebuffLedgerValue(JSON.parse(text ?? "")) ?? emptyFreebuffLedger();
  } catch {
    return emptyFreebuffLedger();
  }
}

export function sameFreebuffLedger(
  left: FreebuffLedger | null | undefined,
  right: FreebuffLedger | null | undefined,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}

const byDay = (rows: readonly UsageRow[]): Map<number, UsageRow> => {
  const days = new Map<number, UsageRow>();
  for (const row of rows) days.set(row[0], row);
  return days;
};

export type FreebuffMergeOptions = {
  incomingText: string | null | undefined;
  importSig: string;
  now: number;
  retentionDays: number;
};

function withinRetention(row: UsageRow, now: number, retentionDays: number): boolean {
  return row[0] * 3_600_000 >= now - retentionDays * 86_400_000;
}

function acceptRow(
  merged: Map<number, UsageRow>,
  dayValue: number,
  row: UsageRow,
  now: number,
  retentionDays: number,
): void {
  if (!withinRetention(row, now, retentionDays)) return;
  const existing = merged.get(dayValue);
  if (existing && existing[6] === row[6]) return;
  merged.set(dayValue, row);
}

export function mergeFreebuffImport(
  ledger: FreebuffLedger,
  options: FreebuffMergeOptions,
): FreebuffLedger {
  const kept = ledger.rows.filter((row) =>
    withinRetention(row, options.now, options.retentionDays),
  );
  const { incomingText, importSig } = options;
  if (!incomingText || !importSig || importSig === ledger.importSig) {
    return kept.length === ledger.rows.length ? ledger : { ...ledger, rows: kept };
  }
  const incoming = parseDocument(incomingText);
  if (!incoming || incoming.rows.length === 0) return { ...ledger, rows: kept };
  const merged = byDay(kept);
  for (const [dayValue, row] of byDay(incoming.rows))
    acceptRow(merged, dayValue, row, options.now, options.retentionDays);
  const rows = [...merged.values()].sort((a, b) => a[0] - b[0]);
  const next: FreebuffLedger = {
    version: 1,
    agent: FREEBUFF__AGENT_KEY,
    exportedAt: incoming.exportedAt,
    importSig,
    rows,
  };
  return JSON.stringify(next) === JSON.stringify(ledger) ? ledger : next;
}
