import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, test } from "vite-plus/test";
import {
  MOD__CORE_ID,
  MOD__DEVTOOLS_ID,
  MOD__DIFF_ID,
  MOD__HEADER_ID,
} from "@/config/definitions/mod-ids";
import {
  writeFixedBuildSources,
  writeFixtureFile,
  writeRoleTable,
} from "@/test/support/build-entries-fixture";
import {
  loadBuildEntries,
  loadSourceEntries,
  ROOT,
} from "@/vite-plus/tasks/deploy/build-manifests";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const DEMO = "src/ui/demo.tsx";
const DEMO_IMPORT = 'import Demo from "@/ui/demo";\n';

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "build-entries-"));
  cleanups.push(() => rmSync(root, { recursive: true, force: true }));
  writeFixtureFile(root, DEMO, "export default class Demo {}\n");
  return root;
}

it("derives each role output from the roles table and keeps the fixed outputs", () => {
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
      source: "src/vite-plus/inject/devtools/native-devtools.tsx",
      output: `mods/${MOD__DEVTOOLS_ID}/main.js`,
      packName: `mods/${MOD__DEVTOOLS_ID}/main`,
    },
    {
      mod: "MOD__CORE_ID",
      file: "main.js",
      source: "src/ui/runtime/native-orca.ts",
      output: `mods/${MOD__CORE_ID}/main.js`,
      packName: `mods/${MOD__CORE_ID}/main`,
    },
    {
      mod: "MOD__CORE_ID",
      file: "pi-provider.js",
      source: "src/apis/agents/pi-provider.ts",
      output: `mods/${MOD__CORE_ID}/pi-provider.js`,
      packName: `mods/${MOD__CORE_ID}/pi-provider`,
    },
  ]);
});

test.each([
  [
    "an unknown mod key",
    `${DEMO_IMPORT}const roles = { [MOD__MISSING_ID]: Demo };`,
    /unknown build entry mod: MOD__MISSING_ID/,
  ],
  [
    "a plain, not computed, mod key",
    `${DEMO_IMPORT}const roles = { MOD__HEADER_ID: Demo };`,
    /roles table keys must be computed mod ids/,
  ],
  [
    "a view that is not imported",
    "const roles = { [MOD__HEADER_ID]: Demo };",
    /no default import: Demo/,
  ],
  [
    "an import whose file does not exist",
    'import Demo from "@/ui/absent";\nconst roles = { [MOD__HEADER_ID]: Demo };',
    /missing role view for import @\/ui\/absent/,
  ],
  [
    "the same mod twice",
    `${DEMO_IMPORT}const roles = { [MOD__HEADER_ID]: Demo, [MOD__HEADER_ID]: Demo };`,
    /duplicate build entry output/,
  ],
  [
    "a named import instead of a default import",
    `import { Demo } from "@/ui/demo";\nconst roles = { [MOD__HEADER_ID]: Demo };`,
    /no default import: Demo/,
  ],
  [
    "a spread entry",
    `${DEMO_IMPORT}const roles = { ...other, [MOD__HEADER_ID]: Demo };`,
    /roles table keys must be computed mod ids/,
  ],
  [
    "a member expression as the view",
    `import * as Ns from "@/ui/demo";\nconst roles = { [MOD__HEADER_ID]: Ns.Demo };`,
    /no default import: undefined/,
  ],
  [
    "an import that is not from the @/ alias",
    'import Demo from "gpui-kit";\nconst roles = { [MOD__HEADER_ID]: Demo };',
    /role view import must use the @\/ alias: gpui-kit/,
  ],
  ["no roles table", "export const other = {};", /must declare the roles table/],
])("rejects a roles table with %s", (_name, nativeOrca, error) => {
  const root = fixture();
  writeFixtureFile(root, "src/ui/runtime/native-orca.ts", nativeOrca);
  writeFixedBuildSources(root);
  expect(() => loadSourceEntries(root)).toThrow(error);
});

it("pairs each role with the view its own import names, not its position", () => {
  const root = fixture();
  writeFixtureFile(root, "src/ui/other.tsx", "export default class Other {}\n");
  writeFixtureFile(
    root,
    "src/ui/runtime/native-orca.ts",
    'import First from "@/ui/demo";\nimport Second from "@/ui/other";\nconst roles = { [MOD__HEADER_ID]: Second, [MOD__DIFF_ID]: First };\nexport default roles;\n',
  );
  writeFixedBuildSources(root);
  const sources = Object.fromEntries(
    loadSourceEntries(root)
      .filter((entry) => entry.mod !== "MOD__CORE_ID" && entry.mod !== "MOD__DEVTOOLS_ID")
      .map((entry) => [entry.mod, entry.source]),
  );
  expect(sources).toEqual({ MOD__HEADER_ID: "src/ui/other.tsx", MOD__DIFF_ID: DEMO });
});

it("resolves a role view import that names a .herdr file", () => {
  const root = fixture();
  writeFixtureFile(root, "src/app/components/footer/keep-awake/KeepAwake.herdr", "<template />\n");
  writeFixtureFile(
    root,
    "src/ui/runtime/native-orca.ts",
    'import KeepAwake from "@/app/components/footer/keep-awake/KeepAwake.herdr";\nconst roles = { [MOD__HEADER_ID]: KeepAwake };\nexport default roles;\n',
  );
  writeFixedBuildSources(root);
  const sources = Object.fromEntries(
    loadSourceEntries(root)
      .filter((entry) => entry.mod !== "MOD__CORE_ID" && entry.mod !== "MOD__DEVTOOLS_ID")
      .map((entry) => [entry.mod, entry.source]),
  );
  expect(sources).toEqual({
    MOD__HEADER_ID: "src/app/components/footer/keep-awake/KeepAwake.herdr",
  });
});

it("the checkout builds exactly the core main.js and the pi-provider.js", () => {
  expect(loadBuildEntries().map(({ mod, file }) => [mod, file])).toEqual([
    ["MOD__CORE_ID", "main.js"],
    ["MOD__CORE_ID", "pi-provider.js"],
  ]);
});

it("the checkout registers every role the app layout places", () => {
  const placed = [
    ...readFileSync(join(ROOT, "src/app.tsx"), "utf8").matchAll(/MOD_IDS\.(MOD__[A-Z_]+_ID)/g),
  ]
    .map((match) => match[1])
    .filter((id) => id !== "MOD__CORE_ID" && id !== "MOD__DEVTOOLS_ID");
  const registered = new Set(loadSourceEntries(ROOT).map((entry) => entry.mod));
  expect(placed.length).toBeGreaterThan(0);
  expect(placed.filter((id) => !registered.has(id))).toEqual([]);
});
