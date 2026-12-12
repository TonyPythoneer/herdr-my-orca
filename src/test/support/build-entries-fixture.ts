import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const DEBUG_ENTRY = "src/vite-plus/inject/entries/debug.ts";
const DEBUG_ROLES =
  'import NativeDevtools from "@/vite-plus/inject/devtools/native-devtools";\n' +
  'import { MOD__DEVTOOLS_ID } from "@/config/definitions/mod-ids";\n' +
  "export const roles = { [MOD__DEVTOOLS_ID]: NativeDevtools };\n";

export function writeFixtureFile(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export function writeFixedBuildSources(root: string): void {
  writeFixtureFile(root, "src/apis/agents/pi-provider.ts", "export {};\n");
  writeFixtureFile(root, "src/vite-plus/inject/devtools/native-devtools.tsx", "export {};\n");
  writeFixtureFile(root, DEBUG_ENTRY, DEBUG_ROLES);
}

export function writeRoleTable(
  root: string,
  roles: readonly { mod: string; source: string }[],
): void {
  const imports = roles.map(
    ({ source }, index) =>
      `import Role${index} from "@/${source.slice("src/".length).replace(/\.tsx?$/, "")}";`,
  );
  const rows = roles.map(({ mod }, index) => `  [${mod}]: Role${index},`);
  writeFixtureFile(
    root,
    "src/ui/runtime/native-orca.ts",
    `${imports.join("\n")}\nconst roles = {\n${rows.join("\n")}\n};\nexport default roles;\n`,
  );
  writeFixedBuildSources(root);
}
