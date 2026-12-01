import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "vite-plus/test";
import { APP_DEFAULT, validateAppConfig } from "../../config/definitions/app.js";
import { loadManifests, ManifestError } from "../../vite-plus/tasks/deploy/build-manifests.js";

const writeEntries = (root: string, source: string, output = "mods/orca-demo/main.js"): void => {
  mkdirSync(dirname(join(root, source)), { recursive: true });
  writeFileSync(join(root, source), "export const value = 1;\n");
  writeFileSync(
    join(root, "src/build-entries.json"),
    JSON.stringify({
      entries: [
        {
          id: "orca-demo-main",
          source,
          output,
        },
      ],
    }),
  );
};

test("delivery inventory derives mod outputs from canonical build entries", () => {
  const root = mkdtempSync(join(tmpdir(), "source-delivery-inventory-"));
  try {
    writeEntries(root, "src/components/demo/main.ts");
    const defaults = loadManifests({ root, appConfig: APP_DEFAULT });
    const app = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
    const alternate = loadManifests({ root, appConfig: app });

    assert.deepEqual(defaults.entries.entries, [
      {
        id: "orca-demo-main",
        source: "src/components/demo/main.ts",
        output: "mods/orca-demo/main.js",
      },
    ]);
    assert.ok(defaults.table.has("mods/orca-demo/main.js"));
    assert.ok(alternate.table.has("mods/brain-demo/main.js"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("delivery inventory rejects traversal and non-source entry paths", () => {
  const root = mkdtempSync(join(tmpdir(), "source-delivery-invalid-"));
  try {
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(
      join(root, "src/build-entries.json"),
      JSON.stringify({
        entries: [
          {
            id: "orca-demo-main",
            source: "src/../README.md",
            output: "mods/orca-demo/main.js",
          },
        ],
      }),
    );
    assert.throws(() => loadManifests({ root }), ManifestError);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("optional native module outputs must match the selected product prefix", () => {
  const root = mkdtempSync(join(tmpdir(), "source-delivery-native-"));
  try {
    writeEntries(root, "src/components/demo/main.ts");
    mkdirSync(join(root, ".vite/product"), { recursive: true });
    writeFileSync(
      join(root, ".vite/product/module-outputs.json"),
      JSON.stringify({
        app_prefix: "orca",
        rows: [
          {
            source: "src/components/demo/main.ts",
            output: "mods/orca-demo/source.js",
            packId: "src/components/demo/main",
          },
        ],
      }),
    );
    assert.ok(
      loadManifests({ root, includePackGraph: true }).table.has("mods/orca-demo/source.js"),
    );
    const app = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
    assert.throws(
      () => loadManifests({ root, appConfig: app, includePackGraph: true }),
      ManifestError,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
