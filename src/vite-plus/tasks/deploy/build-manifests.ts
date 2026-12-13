import assert from "node:assert/strict";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync } from "vite-plus";
import * as MOD_IDS from "@/config/definitions/mod-ids";
import { isCoreRole } from "@/config/definitions/core-mod-roles";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../");
const ROLE_TABLE_SOURCES = [
  "src/ui/runtime/native-orca.ts",
  "src/vite-plus/inject/entries/debug.ts",
];
const FIXED_ENTRIES: readonly RawBuildEntry[] = [
  { mod: "MOD__CORE_ID", file: "main.js", source: "src/ui/runtime/native-orca.ts" },
  { mod: "MOD__CORE_ID", file: "pi-provider.js", source: "src/apis/agents/pi-provider.ts" },
];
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

type AstNode = { type: string; [key: string]: unknown };

function astNode(value: unknown): AstNode | undefined {
  return typeof value === "object" && value !== null && "type" in value
    ? (value as AstNode)
    : undefined;
}

function sourceFile(root: string, specifier: string): string {
  assert.ok(specifier.startsWith("@/"), `role view import must use the @/ alias: ${specifier}`);
  const base = `src/${specifier.slice("@/".length)}`;
  const exact = base.endsWith(".herdr") ? base : undefined;
  const file =
    (exact && existsSync(resolve(root, exact)) ? exact : undefined) ??
    [`${base}.ts`, `${base}.tsx`, `${base}.herdr`].find((candidate) =>
      existsSync(resolve(root, candidate)),
    );
  assert.ok(file, `missing role view for import ${specifier}`);
  return file;
}

function defaultImports(program: { body: unknown[] }): Map<string, string> {
  const imports = new Map<string, string>();
  for (const statement of program.body as AstNode[]) {
    if (statement.type !== "ImportDeclaration") continue;
    const source = astNode(statement.source)?.value;
    if (typeof source !== "string") continue;
    for (const specifier of statement.specifiers as AstNode[]) {
      if (specifier.type !== "ImportDefaultSpecifier") continue;
      imports.set(String(astNode(specifier.local)?.name), source);
    }
  }
  return imports;
}

function rolesTable(program: { body: unknown[] }, file: string): AstNode {
  for (const statement of program.body as AstNode[]) {
    const declaration =
      statement.type === "ExportNamedDeclaration" ? astNode(statement.declaration) : statement;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations as AstNode[]) {
      if (astNode(declarator.id)?.name !== "roles") continue;
      const init = astNode(declarator.init);
      if (init?.type === "ObjectExpression") return init;
    }
  }
  throw new Error(`${file} must declare the roles table`);
}

function roleRow(root: string, imports: Map<string, string>, property: AstNode): RawBuildEntry {
  const key = astNode(property.key);
  const value = astNode(property.value);
  assert.ok(
    property.type === "Property" && property.computed === true && key?.type === "Identifier",
    "roles table keys must be computed mod ids",
  );
  const specifier = imports.get(String(value?.name));
  assert.ok(specifier, `roles table value has no default import: ${String(value?.name)}`);
  return { mod: String(key.name), file: "main.js", source: sourceFile(root, specifier) };
}

function roleRows(root: string, file: string): RawBuildEntry[] {
  const path = resolve(root, file);
  const { program } = parseSync(path, readFileSync(path, "utf8"));
  const imports = defaultImports(program);
  return (rolesTable(program, file).properties as AstNode[]).map((property) =>
    roleRow(root, imports, property),
  );
}

export function loadSourceEntries(root = ROOT): BuildEntry[] {
  const rows = [...ROLE_TABLE_SOURCES.flatMap((file) => roleRows(root, file)), ...FIXED_ENTRIES];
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
