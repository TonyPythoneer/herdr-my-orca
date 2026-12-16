import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, test } from "vite-plus/test";
import {
  MOD__CORE_ID,
  MOD__DEVTOOLS_ID,
  MOD__DIFF_ID,
  MOD__HEADER_ID,
} from "@/settings/definitions/mod-ids";
import { writeFixtureFile, writeRoleTable } from "@/test/support/build-entries-fixture";
import {
  loadBuildEntries,
  loadSourceEntries,
  ROOT,
} from "@/vite-plus/tasks/deploy/build-manifests";

const cleanupsList: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanupsList.splice(0)) cleanup();
});

const DEMO = "src/app/demo.tsx";

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "build-entries-"));
  cleanupsList.push(() => rmSync(root, { recursive: true, force: true }));
  writeFixtureFile(root, DEMO, "export default class Demo {}\n");
  return root;
}

function roleSources(root: string): Record<string, string> {
  return Object.fromEntries(
    loadSourceEntries(root)
      .filter((entry) => entry.mod !== "MOD__CORE_ID" && entry.mod !== "MOD__DEVTOOLS_ID")
      .map((entry) => [entry.mod, entry.source]),
  );
}

it("derives each role output from main.herdr and keeps the fixed outputs", () => {
  const root = fixture();
  writeRoleTable(root, [{ mod: "MOD__HEADER_ID", source: DEMO }]);
  expect(loadSourceEntries(root)).toEqual([
    {
      mod: "MOD__HEADER_ID",
      file: "main.js",
      source: DEMO,
      output: `mods/${MOD__HEADER_ID}/main.js`,
      packName: `mods/${MOD__HEADER_ID}/main`,
    },
    {
      mod: "MOD__DEVTOOLS_ID",
      file: "main.js",
      source: "src/vite-plus/inject/devtools/native-devtools.ts",
      output: `mods/${MOD__DEVTOOLS_ID}/main.js`,
      packName: `mods/${MOD__DEVTOOLS_ID}/main`,
    },
    {
      mod: "MOD__CORE_ID",
      file: "pi-provider.js",
      source: "src/app/apis/agents/pi-model-provider-injection.ts",
      output: `mods/${MOD__CORE_ID}/pi-provider.js`,
      packName: `mods/${MOD__CORE_ID}/pi-provider`,
    },
    {
      mod: "MOD__CORE_ID",
      file: "main.js",
      source: "src/app/runtime/native-orca.ts",
      output: `mods/${MOD__CORE_ID}/main.js`,
      packName: `mods/${MOD__CORE_ID}/main`,
    },
  ]);
});

test.each([
  ["an unknown mod key", "MOD__MISSING_ID", /unknown build entry mod: MOD__MISSING_ID/],
  [
    "the same mod twice through duplicate fixed outputs",
    "MOD__CORE_ID",
    /duplicate build entry output/,
  ],
])("rejects main.herdr with %s", (_name, mod, error) => {
  const root = fixture();
  writeFixtureFile(root, DEMO, "export default class Demo {}\n");
  writeRoleTable(root, [{ mod, source: DEMO }]);
  expect(() => loadSourceEntries(root)).toThrow(error);
});

it("pairs each role with the component its tag names, not its position", () => {
  const root = fixture();
  writeFixtureFile(root, "src/app/other.tsx", "export default class Other {}\n");
  writeRoleTable(root, [
    { mod: "MOD__DIFF_ID", source: "src/app/other.tsx" },
    { mod: "MOD__HEADER_ID", source: DEMO },
  ]);
  expect(roleSources(root)).toEqual({
    MOD__DIFF_ID: "src/app/other.tsx",
    MOD__HEADER_ID: DEMO,
  });
});

it("resolves a role component that names a .herdr file", () => {
  const root = fixture();
  writeFixtureFile(root, "src/app/components/footer/keep-awake/KeepAwake.herdr", "<template />\n");
  writeRoleTable(root, [
    {
      mod: "MOD__HEADER_ID",
      source: "src/app/components/footer/keep-awake/KeepAwake.herdr",
    },
  ]);
  expect(roleSources(root)).toEqual({
    MOD__HEADER_ID: "src/app/components/footer/keep-awake/KeepAwake.herdr",
  });
});

it("the checkout builds exactly the core main.js and the pi-provider.js", () => {
  expect(loadBuildEntries().map(({ mod, file }) => [mod, file])).toEqual([
    ["MOD__CORE_ID", "pi-provider.js"],
    ["MOD__CORE_ID", "main.js"],
  ]);
});

it("the checkout registers every role the app layout places", () => {
  const placed = [
    ...readFileSync(join(ROOT, "src/app/layouts/main.herdr"), "utf8").matchAll(
      /MOD_IDS\.(MOD__[A-Z_]+_ID)/g,
    ),
    ...readFileSync(join(ROOT, "src/app/main.herdr"), "utf8").matchAll(
      /MOD_IDS\.(MOD__[A-Z_]+_ID)/g,
    ),
  ]
    .map((match) => match[1])
    .filter((id) => id !== "MOD__CORE_ID" && id !== "MOD__DEVTOOLS_ID");
  const registered = new Set(loadSourceEntries(ROOT).map((entry) => entry.mod));
  expect(placed.length).toBeGreaterThan(0);
  expect(placed.filter((id) => !registered.has(id))).toEqual([]);
});
