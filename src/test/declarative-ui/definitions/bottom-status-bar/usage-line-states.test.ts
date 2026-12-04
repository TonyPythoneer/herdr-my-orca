import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  chooseUsageRowLayout,
  USAGE_LINE_COPY,
  usageEmptyDismissedFrom,
  writeUsageEmptyDismissal,
  type UsageChipFacts,
  type UsageRowWidths,
} from "../../../../declarative-ui/definitions/bottom-status-bar/usage-line-states.js";

const copyRows = [
  ["usage", "Usage"],
  ["used", "Used"],
  ["remaining", "Remaining"],
  ["refresh", "Refresh rate limits"],
  ["configure", "Configure usage tracking"],
  ["title", "Agent usage limits"],
  ["description", "Connect your AI provider accounts to see their usage in real time."],
  ["supports", "Supports:"],
  ["claude", "Claude"],
  ["openai", "OpenAI"],
  ["opencode", "OpenCode"],
  ["connect", "Connect an account"],
  ["hide", "Hide from status bar"],
  ["pending", "···"],
  ["unavailable", "--"],
  ["separator", "·"],
] as const;

test.for(copyRows)("usage-line copy %s is exact", ([key, expected]) =>
  assert.equal(USAGE_LINE_COPY[key], expected),
);

test.each([
  [null, false],
  ['{"usageEmptyDismissed":true}', true],
  ['{"usageEmptyDismissed":false}', false],
  ["invalid", false],
] as const)("empty-state dismissal reads %s as %s", (text, expected) => {
  assert.equal(usageEmptyDismissedFrom(text), expected);
});

test("empty-state dismissal preserves other settings and survives reload", async () => {
  let stored = '{"density":"compact"}';
  assert.equal(
    await writeUsageEmptyDismissal(stored, async (text) => {
      stored = text;
    }),
    true,
  );
  assert.deepEqual(JSON.parse(stored), { density: "compact", usageEmptyDismissed: true });
  assert.equal(usageEmptyDismissedFrom(stored), true);
});

test("empty-state dismissal does not overwrite malformed settings", async () => {
  let writes = 0;
  assert.equal(
    await writeUsageEmptyDismissal("invalid", async () => {
      writes += 1;
    }),
    false,
  );
  assert.equal(writes, 0);
});

const chips: UsageChipFacts[] = [
  { provider: "a", urgent: false, percentage: [true, true, true] },
  { provider: "b", urgent: false, percentage: [true, true, true] },
  { provider: "c", urgent: false, percentage: [true, true, true] },
  { provider: "d", urgent: false, percentage: [true, true, true] },
];

const levelWidths = (available: number): UsageRowWidths => ({
  available,
  chipGap: 4,
  unitLabelWidth: 12,
  moreChipWidth: 18,
  chips: {
    a: [30, 20, 10],
    b: [30, 20, 10],
    c: [30, 20, 10],
    d: [30, 20, 10],
  },
});

test.each([
  [156, 0],
  [116, 1],
  [76, 2],
] as const)("usage row picks the roomiest level that fits at %spx", (available, level) => {
  assert.deepEqual(chooseUsageRowLayout(levelWidths(available), chips), { level, collapsed: [] });
});

test("overflow removes calm providers from the roster end before urgent providers", () => {
  const widths: UsageRowWidths = {
    available: 66,
    chipGap: 4,
    unitLabelWidth: 12,
    moreChipWidth: 18,
    chips: {
      calm1: [40, 30, 15],
      urgent: [40, 30, 15],
      calm2: [40, 30, 15],
      calm3: [40, 30, 15],
    },
  };
  const facts: UsageChipFacts[] = [
    { provider: "calm1", urgent: false, percentage: [true, true, true] },
    { provider: "urgent", urgent: true, percentage: [true, true, true] },
    { provider: "calm2", urgent: false, percentage: [true, true, true] },
    { provider: "calm3", urgent: false, percentage: [true, true, true] },
  ];
  const result = chooseUsageRowLayout(widths, facts);
  assert.equal(result.level, 2);
  assert.deepEqual(result.collapsed, ["calm3", "calm2", "calm1"]);
});

test("overflow keeps the only urgent provider even when no chips fit", () => {
  const widths: UsageRowWidths = {
    available: 20,
    chipGap: 4,
    unitLabelWidth: 12,
    moreChipWidth: 18,
    chips: { urgent: [40, 30, 15], calm: [40, 30, 15] },
  };
  const facts: UsageChipFacts[] = [
    { provider: "urgent", urgent: true, percentage: [true, true, true] },
    { provider: "calm", urgent: false, percentage: [true, true, true] },
  ];
  assert.deepEqual(chooseUsageRowLayout(widths, facts), { level: 2, collapsed: ["calm"] });
});
