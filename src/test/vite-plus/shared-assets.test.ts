import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditSharedAssets } from "../../vite-plus/tasks/check/shared-assets.js";

it("reports exact SVG duplicates and same-name different contents in shipped mods only", () => {
  const root = mkdtempSync(join(tmpdir(), "shared-assets-"));
  try {
    mkdirSync(join(root, "mods/a"), { recursive: true });
    mkdirSync(join(root, "mods/b"), { recursive: true });
    writeFileSync(join(root, "mods/a/icon.svg"), "<svg/>");
    writeFileSync(join(root, "mods/b/icon.svg"), "<svg/>");
    writeFileSync(join(root, "mods/b/other.svg"), "<g/>");
    writeFileSync(join(root, "mods/b/notes.txt"), "ignored");
    const report = auditSharedAssets(root);
    assert.equal(report.svg_files, 3);
    assert.equal(report.unique_contents, 2);
    assert.deepEqual(
      report.duplicate_groups.map((group) => group.paths),
      [["mods/a/icon.svg", "mods/b/icon.svg"]],
    );
    assert.equal(report.potential_saved_bytes, 6);
    assert.deepEqual(report.same_name_different_contents, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
