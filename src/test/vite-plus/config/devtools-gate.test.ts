import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { devtoolsActive, devtoolsMarkerPath } from "@/vite-plus/config/devtools-gate";

test.each([
  ["no marker", undefined, undefined, false],
  ["malformed marker", "{", undefined, false],
  ["dead pid", '{"pid":123,"port":9910,"startedAt":0}', () => false, false],
  ["live pid", JSON.stringify({ pid: process.pid, port: 9910, startedAt: 0 }), undefined, true],
] as const)("devtoolsActive: %s", (_label, marker, isAlive, expected) => {
  const root = mkdtempSync(join(tmpdir(), "herdr-gate-"));
  try {
    if (marker !== undefined) {
      const path = devtoolsMarkerPath(root);
      mkdirSync(join(path, ".."), { recursive: true });
      writeFileSync(path, marker);
    }
    expect(devtoolsActive(root, isAlive)).toBe(expected);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
