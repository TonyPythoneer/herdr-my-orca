import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it } from "vite-plus/test";
import viteConfig from "../../../vite.config.ts";
import { MOD__HEADER_ID } from "../../config/definitions/mod-ids.js";
import {
  loadBuildEntries,
  loadSourceEntries,
} from "../../vite-plus/tasks/deploy/build-manifests.ts";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function fixture(entries: unknown[], sources: string[] = ["src/declarative-ui/demo.ts"]): string {
  const root = mkdtempSync(join(tmpdir(), "build-entries-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  for (const source of sources) {
    mkdirSync(dirname(join(root, source)), { recursive: true });
    writeFileSync(join(root, source), "export {};\n");
  }
  mkdirSync(join(root, "src"), { recursive: true });
  writeFileSync(join(root, "src/build-entries.json"), JSON.stringify({ entries }));
  return root;
}

const row = {
  mod: "MOD__HEADER_ID",
  file: "main.js",
  source: "src/declarative-ui/demo.ts",
};

it("derives each entry output from its mod constant", () => {
  expect(loadSourceEntries(fixture([row]))).toEqual([
    {
      source: "src/declarative-ui/demo.ts",
      mod: "MOD__HEADER_ID",
      file: "main.js",
      output: `mods/${MOD__HEADER_ID}/main.js`,
      packName: `mods/${MOD__HEADER_ID}/main`,
    },
  ]);
});

it("rejects unknown mods, traversal file paths and non-TypeScript sources", () => {
  expect(() => loadBuildEntries(fixture([{ ...row, mod: "MOD__MISSING_ID" }]))).toThrow(
    /unknown build entry mod/,
  );
  expect(() => loadBuildEntries(fixture([{ ...row, file: "../main.js" }]))).toThrow(
    /mod-relative \.js path/,
  );
  expect(() =>
    loadBuildEntries(fixture([{ ...row, source: "src/declarative-ui/demo.js" }], [])),
  ).toThrow(/non-test src TypeScript file/);
});

it("groups every registered UI role in one core output and keeps the helper", () => {
  expect(loadBuildEntries().map(({ mod, file }) => [mod, file])).toEqual([
    ["MOD__CORE_ID", "pi-provider.js"],
    ["MOD__CORE_ID", "main.js"],
  ]);
  expect(() => loadBuildEntries(fixture([row]))).toThrow(
    /grouped roles require a core build entry/,
  );
});

it("caches bundle source maps with their JavaScript outputs", () => {
  const bundleTask = viteConfig.run?.tasks.bundle;
  expect(bundleTask).toMatchObject({
    cache: {
      output: loadBuildEntries().flatMap(({ output }) => [
        `.vite/typed/${output}`,
        `.vite/typed/${output}.map`,
      ]),
    },
  });
});
