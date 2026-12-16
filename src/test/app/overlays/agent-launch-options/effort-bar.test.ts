import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { effortBarSegments } from "@/app/overlays/agent-launch-options/effort-bar";

test.each([
  {
    name: "no efforts",
    efforts: [] as string[],
    selected: "high",
    expected: [] as unknown[],
  },
  {
    name: "five efforts span end to end with midpoint click zones",
    efforts: ["minimal", "low", "medium", "high", "max"],
    selected: "medium",
    expected: [
      {
        effort: "minimal",
        label: "Min",
        selected: false,
        solo: false,
        pointPct: 0,
        zoneLeftPct: 0,
        zoneWidthPct: 12.5,
      },
      {
        effort: "low",
        label: "Low",
        selected: false,
        solo: false,
        pointPct: 25,
        zoneLeftPct: 12.5,
        zoneWidthPct: 25,
      },
      {
        effort: "medium",
        label: "Med",
        selected: true,
        solo: false,
        pointPct: 50,
        zoneLeftPct: 37.5,
        zoneWidthPct: 25,
      },
      {
        effort: "high",
        label: "High",
        selected: false,
        solo: false,
        pointPct: 75,
        zoneLeftPct: 62.5,
        zoneWidthPct: 25,
      },
      {
        effort: "max",
        label: "Max",
        selected: false,
        solo: false,
        pointPct: 100,
        zoneLeftPct: 87.5,
        zoneWidthPct: 12.5,
      },
    ],
  },
  {
    name: "two efforts zones split at the middle",
    efforts: ["low", "ultra"],
    selected: null,
    expected: [
      {
        effort: "low",
        label: "Low",
        selected: false,
        solo: false,
        pointPct: 0,
        zoneLeftPct: 0,
        zoneWidthPct: 50,
      },
      {
        effort: "ultra",
        label: "Ultra",
        selected: false,
        solo: false,
        pointPct: 100,
        zoneLeftPct: 50,
        zoneWidthPct: 50,
      },
    ],
  },
  {
    name: "a single effort sits at the center as one zone",
    efforts: ["high"],
    selected: "high",
    expected: [
      {
        effort: "high",
        label: "High",
        selected: true,
        solo: true,
        pointPct: 50,
        zoneLeftPct: 0,
        zoneWidthPct: 100,
      },
    ],
  },
  {
    name: "eight efforts keep fractional endpoint zones",
    efforts: ["", "off", "minimal", "low", "medium", "high", "xhigh", "max"],
    selected: "off",
    expected: [
      {
        effort: "",
        label: "Default",
        selected: false,
        solo: false,
        pointPct: 0,
        zoneLeftPct: 0,
        zoneWidthPct: 7.1429,
      },
      {
        effort: "off",
        label: "Off",
        selected: true,
        solo: false,
        pointPct: 14.2857,
        zoneLeftPct: 7.1429,
        zoneWidthPct: 14.2857,
      },
    ],
  },
])("effort bar segments: $name", ({ efforts, selected, expected }) => {
  const actual = effortBarSegments(efforts, selected);
  if (expected.length === 2 && efforts.length === 8) {
    assert.deepEqual(actual.slice(0, 2), expected);
    assert.equal(actual.length, 8);
    assert.equal(actual[7].pointPct, 100);
    assert.ok(Math.abs(actual[7].zoneLeftPct + actual[7].zoneWidthPct - 100) < 1e-9);
  } else {
    assert.deepEqual(actual, expected);
  }
});
