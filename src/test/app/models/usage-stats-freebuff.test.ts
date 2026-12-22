import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  emptyFreebuffLedger,
  mergeFreebuffImport,
  parseFreebuffLedger,
  parseFreebuffLedgerValue,
  parseFreebuffUsage,
  sameFreebuffLedger,
  type FreebuffLedger,
} from "@/app/models/usage-stats-freebuff";
import type { UsageRow } from "@/app/models/usage-stats";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-13T12:00:00");
const day = (offsetDays: number): number =>
  Math.floor(new Date(2026, 11, 13 + offsetDays).getTime() / HOUR);
const row = (offsetDays: number, tokens: number): UsageRow => [
  day(offsetDays),
  "freebuff",
  `freebuff-2026-12-${String(13 + offsetDays).padStart(2, "0")}`,
  0,
  0,
  0,
  tokens,
];
const doc = (rows: unknown[]): string =>
  JSON.stringify({ version: 1, agent: "freebuff", exportedAt: NOW, rows });
const ledger = (rows: UsageRow[], importSig = "sig1"): FreebuffLedger => ({
  version: 1,
  agent: "freebuff",
  exportedAt: NOW,
  importSig,
  rows,
});

test.for([
  [
    "valid 3 days",
    doc([row(-2, 300), row(-1, 200), row(0, 100)]),
    [row(-2, 300), row(-1, 200), row(0, 100)],
  ],
  ["wrong version", JSON.stringify({ version: 2, agent: "freebuff", rows: [row(0, 100)] }), []],
  ["wrong agent", JSON.stringify({ version: 1, agent: "claude", rows: [row(0, 100)] }), []],
  ["short row", doc([[day(0), "freebuff"]]), []],
  ["negative tokens", doc([[day(0), "freebuff", "s", 0, 0, 0, -1]]), []],
  ["non-finite hour", doc([["x", "freebuff", "s", 0, 0, 0, 1]]), []],
  ["garbage", "not json", []],
  ["null text", null, []],
  [
    "model forced and duplicate day keeps last",
    doc([
      [day(0), "other-model", "s-old", 0, 0, 0, 999],
      [day(0), "freebuff", "s-new", 0, 0, 0, 100],
    ]),
    [[day(0), "freebuff", "s-new", 0, 0, 0, 100]],
  ],
  [
    "mixed valid and invalid keeps valid only",
    doc([row(0, 100), "bad", [day(-1), "freebuff", "s", 0, 0, 0, "x"]]),
    [row(0, 100)],
  ],
] as const)("parseFreebuffUsage: %s", ([, text, expected]) => {
  assert.deepEqual(parseFreebuffUsage(text), expected);
});

test.for([
  [
    "same importSig keeps ledger unchanged",
    ledger([row(-1, 200)]),
    doc([row(-1, 999)]),
    "sig1",
    ledger([row(-1, 200)]),
  ],
  [
    "latest manual import replaces an older day value",
    ledger([row(-10, 100)]),
    doc([row(-10, 999)]),
    "sig2",
    { ...ledger([row(-10, 999)]), importSig: "sig2" },
  ],
  [
    "today row is replaced not added",
    ledger([row(0, 100)]),
    doc([row(0, 500)]),
    "sig2",
    { ...ledger([row(0, 500)]), importSig: "sig2" },
  ],
  [
    "yesterday row is replaced",
    ledger([row(-1, 200)]),
    doc([row(-1, 300)]),
    "sig2",
    { ...ledger([row(-1, 300)]), importSig: "sig2" },
  ],
  ["missing inbox keeps ledger", ledger([row(-1, 200)]), null, "sig2", ledger([row(-1, 200)])],
  ["invalid inbox keeps ledger", ledger([row(-1, 200)]), "garbage", "sig2", ledger([row(-1, 200)])],
  [
    "day missing from export is kept",
    ledger([row(-5, 50), row(-1, 200)]),
    doc([row(-1, 200)]),
    "sig2",
    { ...ledger([row(-5, 50), row(-1, 200)]), importSig: "sig2" },
  ],
  [
    "new old day is inserted",
    ledger([row(-1, 200)]),
    doc([row(-20, 700), row(-1, 200)]),
    "sig2",
    { ...ledger([row(-20, 700), row(-1, 200)]), importSig: "sig2" },
  ],
  [
    "row older than retention is dropped",
    ledger([row(-1, 200), row(-100, 900)]),
    doc([row(-1, 200)]),
    "sig2",
    { ...ledger([row(-1, 200)]), importSig: "sig2" },
  ],
  [
    "equal tokens still update signature only",
    ledger([row(0, 100)]),
    doc([row(0, 100)]),
    "sig2",
    { ...ledger([row(0, 100)]), importSig: "sig2" },
  ],
] as const)("mergeFreebuffImport: %s", ([, before, text, sig, expected]) => {
  assert.deepEqual(
    mergeFreebuffImport(before, {
      incomingText: text,
      importSig: sig,
      now: NOW,
      retentionDays: 90,
    }),
    expected,
  );
});

test("the same signature returns the identical ledger object", () => {
  const before = ledger([row(-1, 200)]);
  assert.equal(
    mergeFreebuffImport(before, {
      incomingText: doc([row(-1, 999)]),
      importSig: "sig1",
      now: NOW,
      retentionDays: 90,
    }),
    before,
  );
});

test("an empty ledger parses from garbage and from a stored ledger", () => {
  assert.deepEqual(parseFreebuffLedger(null), emptyFreebuffLedger());
  assert.deepEqual(parseFreebuffLedger("broken"), emptyFreebuffLedger());
  const stored = ledger([row(-1, 200)]);
  assert.deepEqual(parseFreebuffLedger(JSON.stringify(stored)), stored);
});

test("a ledger object parses directly and compares structurally", () => {
  const stored = ledger([row(-1, 200)]);
  assert.deepEqual(parseFreebuffLedgerValue(stored), stored);
  assert.equal(parseFreebuffLedgerValue({ ...stored, version: 2 }), undefined);
  assert.equal(sameFreebuffLedger(stored, { ...stored }), true);
  assert.equal(sameFreebuffLedger(stored, null), false);
});
