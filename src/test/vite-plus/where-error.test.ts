import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, it } from "vite-plus/test";
import { fileURLToPath } from "node:url";
import { loadBuildEntries } from "../../../src/vite-plus/tasks/deploy/build-manifests.ts";
import { locate } from "../../../src/vite-plus/tasks/diagnostics/where-error.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const SCRIPT = join(ROOT, "src/vite-plus/tasks/diagnostics/where-error.ts");
const VPX = process.env.VPX_BIN ?? join(ROOT, "node_modules/.bin/vpx");
const SOURCE = "src/declarative-ui/definitions/demo/main.ts";
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "where-error-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "src/declarative-ui/definitions/demo"), { recursive: true });
  writeFileSync(join(root, SOURCE), "export {};\n");
  writeFileSync(
    join(root, "src/build-entries.json"),
    JSON.stringify({ entries: [{ mod: "MOD__ORCA_HEADER_ID", file: "main.js", source: SOURCE }] }),
  );
  return root;
}

function outputTable(root: string): Map<string, { source: string }> {
  return new Map(loadBuildEntries(root).map(({ output, source }) => [output, { source }]));
}

it("CLI reads frames from stdin and reports missing frames", async () => {
  const root = fixture();
  const { spawnSync } = await import("node:child_process");
  const env = { ...process.env, ORCA_UI_ROOT: root };
  const result = spawnSync(VPX, [SCRIPT], {
    cwd: ROOT,
    input: "at render (/tmp/mods/orca-header/main.js:4:2)",
    encoding: "utf8",
    env,
  });
  assert.equal(result.status, 0);
  assert.match(result.stdout, new RegExp(`^${SOURCE.replaceAll(".", "\\.")}$`, "m"));
  const noFrame = spawnSync(VPX, [SCRIPT, "no frame"], { cwd: ROOT, encoding: "utf8", env });
  assert.equal(noFrame.status, 1);
  assert.match(noFrame.stderr, /no mods\/<mod>/);
});

it("CLI reports invalid build entries", async () => {
  const root = fixture();
  writeFileSync(join(root, "src/build-entries.json"), "{ bad json");
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(VPX, [SCRIPT, "mods/orca-header/main.js:1"], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, ORCA_UI_ROOT: root },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /^src\/build-entries\.json:/);
});

it("maps generated entries to their canonical source and leaves other frames unresolved", () => {
  const [entry, unknown] = locate(
    "at render (/tmp/mods/orca-header/main.js?v=1:40:37)\nat other (/tmp/mods/orca-header/nested/view.js:8)",
    outputTable(fixture()),
  );
  assert.equal(entry.edit, SOURCE);
  assert.equal(entry.kind, "entry");
  assert.equal(entry.frame, "mods/orca-header/main.js:40:37");
  assert.match(entry.note, /generated entry from src\/declarative-ui\/definitions\/demo\/main\.ts/);
  assert.equal(unknown.kind, "unknown");
  assert.equal(unknown.note, "unmapped build output");
});

it("leaves unmapped outputs and traversal frames unresolved", () => {
  const [unknown, traversal] = locate(
    "at a (/x/mods/orca-header/other.js:1)\nat b (/x/mods/orca-header/../../etc/passwd:5)",
    outputTable(fixture()),
  );
  assert.equal(unknown.kind, "unknown");
  assert.equal(unknown.note, "unmapped build output");
  assert.equal(traversal.kind, "unknown");
  assert.equal(traversal.note, "unmapped build output");
});
