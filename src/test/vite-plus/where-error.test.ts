import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, it } from "vite-plus/test";
import { fileURLToPath } from "node:url";
import { loadManifests } from "../../../src/vite-plus/tasks/deploy/build-manifests.ts";
import { locate } from "../../../src/vite-plus/tasks/diagnostics/where-error.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const SCRIPT = join(ROOT, "src/vite-plus/tasks/diagnostics/where-error.ts");
const VPX = process.env.VPX_BIN ?? join(ROOT, "node_modules/.bin/vpx");
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "where-error-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "src/components/demo"), { recursive: true });
  writeFileSync(join(root, "src/components/demo/main.ts"), "export {};\n");
  writeFileSync(join(root, "src/components/demo/view.ts"), "export {};\n");
  writeFileSync(
    join(root, "src/build-entries.json"),
    JSON.stringify({
      entries: [
        {
          id: "demo-main",
          source: "src/components/demo/main.ts",
          output: "mods/orca-demo/main.js",
        },
      ],
    }),
  );
  mkdirSync(join(root, ".vite/product"), { recursive: true });
  writeFileSync(
    join(root, ".vite/product/module-outputs.json"),
    JSON.stringify({
      app_prefix: "orca",
      rows: [
        {
          source: "src/components/demo/view.ts",
          output: "mods/orca-demo/nested/view.js",
          packId: "demo/view",
        },
      ],
    }),
  );
  return root;
}

it("maps generated entries and nested module frames to their canonical source", () => {
  const root = fixture();
  const table = loadManifests({ root, includePackGraph: true }).table;
  const [entry, nested] = locate(
    "at render (/tmp/mods/orca-demo/main.js?v=1:40:37)\nat nested (/tmp/mods/orca-demo/nested/view.js:8)",
    table,
  );
  assert.equal(entry.edit, "src/components/demo/main.ts");
  assert.equal(entry.kind, "entry");
  assert.equal(entry.frame, "mods/orca-demo/main.js:40:37");
  assert.match(entry.note, /generated entry from src\/components\/demo\/main\.ts/);
  assert.equal(nested.edit, "src/components/demo/view.ts");
  assert.equal(nested.frame, "mods/orca-demo/nested/view.js:8");
});

it("leaves unmapped outputs and traversal frames unresolved", () => {
  const table = loadManifests({ root: fixture() }).table;
  const [unknown, traversal] = locate(
    "at a (/x/mods/orca-demo/other.js:1)\nat b (/x/mods/orca-demo/../../etc/passwd:5)",
    table,
  );
  assert.equal(unknown.kind, "unknown");
  assert.equal(unknown.note, "unmapped build output");
  assert.equal(traversal.kind, "unknown");
  assert.equal(traversal.note, "unmapped build output");
});

it("CLI reads frames from stdin and reports missing frames", async () => {
  const root = fixture();
  const { spawnSync } = await import("node:child_process");
  const env = { ...process.env, ORCA_UI_ROOT: root };
  const result = spawnSync(VPX, [SCRIPT], {
    cwd: ROOT,
    input: "at render (/tmp/mods/orca-demo/main.js:4:2)",
    encoding: "utf8",
    env,
  });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^src\/components\/demo\/main\.ts$/m);
  const nested = spawnSync(VPX, [SCRIPT], {
    cwd: ROOT,
    input: "at nested (/tmp/mods/orca-demo/nested/view.js:8:2)",
    encoding: "utf8",
    env,
  });
  assert.equal(nested.status, 0);
  assert.match(nested.stdout, /^src\/components\/demo\/view\.ts$/m);
  const noFrame = spawnSync(VPX, [SCRIPT, "no frame"], {
    cwd: ROOT,
    encoding: "utf8",
    env,
  });
  assert.equal(noFrame.status, 1);
  assert.match(noFrame.stderr, /no mods\/<mod>/);
});

it("CLI reports invalid source-derived entries", async () => {
  const root = fixture();
  writeFileSync(join(root, "src/build-entries.json"), "{ bad json");
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(VPX, [SCRIPT, "mods/orca-demo/main.js:1"], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, ORCA_UI_ROOT: root },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /^src\/build-entries\.json:/);
});
