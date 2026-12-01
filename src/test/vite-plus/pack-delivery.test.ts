import { describe, expect, it } from "vite-plus/test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  exactInstallFiles,
  isDirectEntry,
  isHostPath,
  promoteVerifiedDelivery,
  selectTypedOutputs,
  walk,
} from "../../vite-plus/tasks/deploy/pack-delivery.ts";

describe("delivery inventory", () => {
  it("selects only typed build outputs", () => {
    const table = new Map([
      ["mods/demo/main.js", { source: "src/components/demo/main.ts" }],
      ["mods/demo/main.test.js", { source: "src/test/components/demo/main.test.ts" }],
      ["mods/legacy/main.js", { source: "mods/legacy/main.js" }],
    ]);
    expect([...selectTypedOutputs(table).keys()]).toEqual(["mods/demo/main.js"]);
  });

  it("keeps only host delivery paths", () => {
    for (const path of [
      "mods/demo/main.js",
      "mods/demo/mod.json",
      "layouts/orca.svg",
      "themes/orca.json",
      "settings.json",
    ])
      expect(isHostPath(path)).toBe(true);
    for (const path of [
      "mods/demo/source.ts",
      "mods/demo/main.test.js",
      "mods/demo/report.json",
      ".vite/typed/main.js",
      "layouts/report.json",
    ])
      expect(isHostPath(path)).toBe(false);
  });

  it("deduplicates and sorts the final inventory", () => {
    expect(exactInstallFiles(["mods/b/main.js", "settings.json", "mods/b/main.js"])).toEqual([
      "mods/b/main.js",
      "settings.json",
    ]);
  });

  it("preserves the existing distribution when candidate verification fails", () => {
    const root = mkdtempSync(join(tmpdir(), "delivery-promote-"));
    try {
      const target = join(root, "dist");
      const candidate = join(root, "candidate");
      mkdirSync(target);
      mkdirSync(candidate);
      writeFileSync(join(target, "good.js"), "good");
      writeFileSync(join(candidate, "bad.js"), "bad");

      expect(() =>
        promoteVerifiedDelivery(candidate, target, () => {
          throw new Error("invalid candidate");
        }),
      ).toThrow("invalid candidate");
      expect(readFileSync(join(target, "good.js"), "utf8")).toBe("good");
      expect(readFileSync(join(candidate, "bad.js"), "utf8")).toBe("bad");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("does not resolve a missing argv path in the direct-entry guard", () => {
    expect(isDirectEntry("/missing/pack-delivery.ts", "/missing/pack-delivery.ts")).toBe(false);
    expect(isDirectEntry(undefined, "/missing/pack-delivery.ts")).toBe(false);
  });

  it("walks nested delivery directories and returns files only", () => {
    const root = mkdtempSync(join(tmpdir(), "pack-delivery-walk-"));
    try {
      mkdirSync(join(root, "mods/demo"), { recursive: true });
      writeFileSync(join(root, "settings.json"), "{}");
      writeFileSync(join(root, "mods/demo/main.js"), "");
      expect(
        walk(root)
          .map((path) => path.slice(root.length + 1))
          .sort(),
      ).toEqual(["mods/demo/main.js", "settings.json"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
