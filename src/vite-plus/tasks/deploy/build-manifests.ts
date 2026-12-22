import assert from "node:assert/strict";
import { lstatSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as MOD_IDS from "@/settings/definitions/mod-ids";
import { isCoreRole } from "@/settings/definitions/core-mod-roles";
import { mainEntries } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/main";
import { DEVTOOLS_ENTRY } from "@/vite-plus/config/build-profile";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
export const HOST_MODULES = ["herdr", "gpui-kit", "gpui-base"];

export type BuildEntry = {
  source: string;
  mod: string;
  file: string;
  output: string;
  packName: string;
};

type RawBuildEntry = { mod?: unknown; file?: unknown; source?: unknown };

function isPlainRelativePath(path: string): boolean {
  return !path.split("/").some((part) => part === "" || part === "." || part === "..");
}

function buildEntry(root: string, row: RawBuildEntry): BuildEntry {
  assert.ok(
    typeof row.mod === "string" && row.mod in MOD_IDS,
    `unknown build entry mod: ${row.mod}`,
  );
  assert.ok(
    typeof row.file === "string" &&
      /^[\w.-]+(?:\/[\w.-]+)*\.js$/.test(row.file) &&
      isPlainRelativePath(row.file),
    `build entry file must be a mod-relative .js path: ${row.file}`,
  );
  assert.ok(
    typeof row.source === "string" &&
      /^src\/(?:[\w.-]+\/)*[\w.-]+\.(?:tsx?|herdr)$/.test(row.source) &&
      isPlainRelativePath(row.source) &&
      !row.source.split("/").includes("test"),
    `build entry source must be a non-test src TypeScript file: ${row.source}`,
  );
  assert.ok(
    lstatSync(resolve(root, row.source)).isFile(),
    `missing build entry source: ${row.source}`,
  );
  const modId = MOD_IDS[row.mod as keyof typeof MOD_IDS];
  const output = `mods/${modId}/${row.file}`;
  return {
    source: row.source,
    mod: row.mod,
    file: row.file,
    output,
    packName: output.replace(/\.js$/, ""),
  };
}

export function loadSourceEntries(root = ROOT): BuildEntry[] {
  const rows = mainEntries(root);
  const coreIndex = rows.findIndex((row) => row.mod === "MOD__CORE_ID");
  rows.splice(coreIndex < 0 ? rows.length : coreIndex, 0, { ...DEVTOOLS_ENTRY });
  const entries = rows.map((row) => buildEntry(root, row));
  const outputs = entries.map(({ output }) => output.toLowerCase());
  assert.equal(new Set(outputs).size, outputs.length, "duplicate build entry output");
  return entries;
}

export function isGroupedEntry({ output, file }: BuildEntry): boolean {
  return file === "main.js" && isCoreRole(output.split("/")[1]);
}

export function loadBuildEntries(root = ROOT): BuildEntry[] {
  const entries = loadSourceEntries(root);
  return entries.filter((entry) => !isGroupedEntry(entry));
}
