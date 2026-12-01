import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { it } from "vite-plus/test";
import { validateAppConfig } from "../../config/definitions/app.js";
import { ORCA_LAYOUT } from "../../config/layouts/orca.js";
import { THEMES } from "../../config/themes/index.js";
import {
  assertKeyReferences,
  assertLayoutReferences,
} from "../../../src/vite-plus/tasks/deploy/static-config.ts";
import { validateConfig } from "../../../src/vite-plus/tasks/check/check-config-core.ts";

function fixture(
  output = "mods/orca-header/main.js",
  source = "src/components/header/native-tab-bar.ts",
) {
  const root = mkdtempSync(join(tmpdir(), "source-config-validation-"));
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, dirname(source)), { recursive: true });
  writeFileSync(join(root, source), "export const entry = true;\n");
  writeFileSync(
    join(root, "src/build-entries.json"),
    JSON.stringify({ entries: [{ id: "orca-header-main", source, output }] }),
  );
  return root;
}

it("validates generated config and module references without tracked delivery files", () => {
  const root = fixture();
  try {
    const result = validateConfig({ root });
    assert.deepEqual(result.errors, []);
    assert.equal(result.layoutCount, 1);
    assert.equal(result.modCount, 24);
    assert.ok(result.parsedCount > result.modCount);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("derives validation outputs for an alternate app prefix", () => {
  const root = fixture();
  try {
    const appConfig = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
    const result = validateConfig({ root, appConfig });
    assert.deepEqual(result.errors, []);
    assert.equal(result.modCount, 24);
    assert.equal(result.layoutCount, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it("rejects build entries without a generated mod manifest or canonical source path", () => {
  const unknownMod = fixture("mods/orca-unknown/main.js");
  try {
    const result = validateConfig({ root: unknownMod });
    assert.deepEqual(result.errors, ["mods/orca-unknown/main.js: missing generated mod manifest"]);
  } finally {
    rmSync(unknownMod, { recursive: true, force: true });
  }

  const invalidSource = fixture("mods/orca-header/main.js", "src/../README.md");
  try {
    const result = validateConfig({ root: invalidSource });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /src\/build-entries\.json/);
  } finally {
    rmSync(invalidSource, { recursive: true, force: true });
  }
});

it("rejects invalid generated layout, theme, and shortcut references", () => {
  const appConfig = validateAppConfig({ app_name: "Orca", app_prefix: "orca" });
  assert.throws(
    () =>
      assertLayoutReferences(
        { ...ORCA_LAYOUT, theme: "orca-missing" },
        appConfig,
        new Set(Object.keys(THEMES)),
      ),
    /unknown layout theme: orca-missing/,
  );
  assert.throws(
    () =>
      assertLayoutReferences(
        {
          ...ORCA_LAYOUT,
          children: [
            { ...ORCA_LAYOUT.children[0], content: { mod: "orca-missing" } },
            ...ORCA_LAYOUT.children.slice(1),
          ],
        },
        appConfig,
        new Set(Object.keys(THEMES)),
      ),
    /unknown layout mod: orca-missing/,
  );
  assert.throws(
    () => assertKeyReferences({ "layout:orca": { "ctrl+x": "orca-missing.open" } }, appConfig),
    /unknown shortcut mod command: orca-missing.open/,
  );
});

it("runs the source CLI against the checkout and retains its reporting behavior", async () => {
  const { result, reportResult, updateExitCode } =
    await import("../../../src/vite-plus/tasks/check/check-config.ts");
  assert.deepEqual(result.errors, []);
  assert.ok(result.parsedCount > 0);
  assert.ok(result.modCount > 0);
  assert.ok(result.layoutCount > 0);
  const errors: string[] = [];
  reportResult(
    { errors: ["invalid config"], parsedCount: 1, modCount: 0, layoutCount: 0 },
    { onError: (message) => errors.push(message) },
  );
  assert.deepEqual(errors, ["invalid config"]);
  const exit = { exitCode: 0 };
  updateExitCode({ errors: ["invalid config"], parsedCount: 1, modCount: 0, layoutCount: 0 }, exit);
  updateExitCode(result, exit);
  assert.equal(exit.exitCode, 1);
});
