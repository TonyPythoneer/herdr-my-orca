import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const DEBUG_ENTRY = "src/vite-plus/inject/entries/debug.ts";
const DEBUG_ROLES =
  'import NativeDevtools from "@/vite-plus/inject/devtools/native-devtools";\n' +
  'import { MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";\n' +
  "export const roles = { [MOD__DEVTOOLS_ID]: NativeDevtools };\n";

export function writeFixtureFile(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

export function writeFixedBuildSources(root: string): void {
  writeFixtureFile(root, "src/app/apis/agents/pi-model-provider-injection.ts", "export {};\n");
  writeFixtureFile(root, "src/vite-plus/inject/devtools/native-devtools.ts", "export {};\n");
  writeFixtureFile(root, DEBUG_ENTRY, DEBUG_ROLES);
}

function herdrName(source: string): string {
  const base = source.split("/").pop() ?? source;
  const stem = base.replace(/\.(?:tsx?|herdr)$/, "");
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

export function writeRoleTable(
  root: string,
  roles: readonly { mod: string; source: string }[],
): void {
  const imports = roles.map(
    ({ source }) =>
      `import ${herdrName(source)} from "@/${source.slice("src/".length).replace(/\.tsx?$/, "")}";`,
  );
  const tags = roles.map(({ mod, source }) => `  <${herdrName(source)} :role="MOD_IDS.${mod}" />`);
  const script = ['import * as MOD_IDS from "@/settings/definitions/mod-ids";', ...imports].join(
    "\n",
  );
  writeFixtureFile(
    root,
    "src/app/main.herdr",
    `<script setup lang="ts">\n${script}\n</script>\n<template>\n<app layout="main">\n<template #main>\n${tags.join("\n")}\n</template>\n` +
      `  <entry mod="MOD__DEVTOOLS_ID" file="main.js" source="src/vite-plus/inject/devtools/native-devtools.ts" />\n` +
      `  <entry mod="MOD__CORE_ID" file="pi-provider.js" source="src/app/apis/agents/pi-model-provider-injection.ts" />\n` +
      `  <entry mod="MOD__CORE_ID" file="main.js" source="src/app/runtime/native-orca.ts" />\n` +
      `</app>\n</template>\n`,
  );
  writeFixtureFile(
    root,
    "src/app/layouts/main.herdr",
    '<template>\n<app-layout name="main">\n<column id="root"><slot name="main" /></column>\n</app-layout>\n</template>\n',
  );
  writeFixtureFile(root, "src/app/runtime/native-orca.ts", "export {};\n");
  writeFixedBuildSources(root);
}
