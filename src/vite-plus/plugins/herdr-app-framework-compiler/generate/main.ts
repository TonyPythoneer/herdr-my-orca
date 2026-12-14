import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { NodeTypes, type ElementNode, type SourceLocation } from "@vue/compiler-core";
import MagicString from "magic-string";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  parseHerdr,
  type HerdrSfc,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { readDirectives } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/template";
import { parseOxc, type OxcNode } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { LAZY_ATTRIBUTE } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/layout";
import {
  APP_MAIN,
  LAYOUT_MAIN,
  type HerdrGraph,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { componentImportSpecifier } from "@/vite-plus/plugins/unplugin-herdr-components/declarations";
import type { NativeJsxMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import {
  composeLayout,
  hasCompositionMarkers,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/compose-layout";

type RawBinding = {
  tag: string;
  roleExpr: string;
  loc: SourceLocation;
  file: string;
  lazy: boolean;
};
type ResolvedBinding = {
  tag: string;
  roleExpr: string;
  roleName: string;
  source: string;
  lazy: boolean;
};
type Entry = { mod: string; file: string; source: string };
export type MainEntry = Entry;

function failAt(file: string, loc: SourceLocation, text: string): never {
  throw new HerdrCompileError(file, loc.start.line, loc.start.column, text);
}

function collectElements(node: unknown, found: ElementNode[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, found);
    return;
  }
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  if (record.type === NodeTypes.ELEMENT) {
    found.push(node as unknown as ElementNode);
  }
  for (const child of Object.values(record)) collectElements(child, found);
}

function elementsOf(sfc: HerdrSfc): ElementNode[] {
  const found: ElementNode[] = [];
  collectElements(sfc.template.children, found);
  return found;
}

function collectRoleBindings(sfc: HerdrSfc): RawBinding[] {
  const bindings: RawBinding[] = [];
  for (const element of elementsOf(sfc)) {
    if (!/^[A-Z]/.test(element.tag)) continue;
    const role = readDirectives(element, sfc.file).find(
      (directive) => directive.kind === "bind" && directive.name === "role",
    );
    if (role && role.kind === "bind") {
      bindings.push({
        tag: element.tag,
        roleExpr: role.expression,
        loc: element.loc,
        file: sfc.file,
        lazy: element.props.some(
          (prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === LAZY_ATTRIBUTE,
        ),
      });
    }
  }
  return bindings;
}

function dedupeBindings(bindings: RawBinding[]): RawBinding[] {
  const byExpr = new Map<string, RawBinding>();
  const result: RawBinding[] = [];
  for (const binding of bindings) {
    const existing = byExpr.get(binding.roleExpr);
    if (existing && existing.tag !== binding.tag) {
      failAt(binding.file, binding.loc, `duplicate role ${binding.roleExpr}`);
    }
    if (existing && existing.lazy !== binding.lazy) {
      failAt(binding.file, binding.loc, `${binding.tag} is lazy in one place and eager in another`);
    }
    if (!existing) {
      byExpr.set(binding.roleExpr, binding);
      result.push(binding);
    }
  }
  return result;
}

function roleConstantName(roleExpr: string, binding: RawBinding): string {
  const match = /^(?:MOD_IDS\.)?([A-Za-z0-9_]+)$/.exec(roleExpr.trim());
  if (!match) {
    failAt(binding.file, binding.loc, `invalid role expression ${roleExpr}`);
  }
  return match[1]!;
}

function isMacroStatement(statement: OxcNode): boolean {
  if (statement.type !== "VariableDeclaration") {
    return false;
  }
  const declarations = (statement.declarations as OxcNode[] | undefined) ?? [];
  if (declarations.length !== 1) {
    return false;
  }
  const init = declarations[0]!.init as OxcNode | undefined;
  if (!init || init.type !== "CallExpression") {
    return false;
  }
  const callee = init.callee as OxcNode | undefined;
  return (
    !!callee &&
    callee.type === "Identifier" &&
    (callee.name === "defineProps" || callee.name === "defineEmits")
  );
}

type ScriptInfo = { imports: Map<string, string>; statements: string[] };

function recordImport(statement: OxcNode, imports: Map<string, string>): void {
  if (statement.type !== "ImportDeclaration") return;
  const source = (statement.source as { value?: unknown } | undefined)?.value;
  if (typeof source !== "string") return;
  for (const specifier of (statement.specifiers as OxcNode[] | undefined) ?? []) {
    if (specifier.type !== "ImportDefaultSpecifier") continue;
    const local = specifier.local as { name?: unknown } | undefined;
    if (typeof local?.name === "string") imports.set(local.name, source);
  }
}

function scriptInfo(sfc: HerdrSfc): ScriptInfo {
  const imports = new Map<string, string>();
  if (!sfc.script) {
    return { imports, statements: [] };
  }
  const content = sfc.script.content;
  const parsed = parseOxc(content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const body = (parsed.program.body as OxcNode[] | undefined) ?? [];
  const statements: string[] = [];
  for (const statement of body) {
    recordImport(statement, imports);
    if (!isMacroStatement(statement)) {
      statements.push(content.slice(statement.start, statement.end));
    }
  }
  return { imports, statements };
}

function aliasToSourcePath(specifier: string, fromFile: string): string {
  if (specifier.startsWith("@/")) {
    return `src/${specifier.slice("@/".length)}`;
  }
  if (!specifier.startsWith(".")) {
    return specifier;
  }
  const directory = fromFile.split("/").slice(0, -1);
  const segments = [...directory];
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }
  return segments.join("/");
}

function resolveSource(specifier: string, fromFile: string, root: string): string | undefined {
  const base = aliasToSourcePath(specifier, fromFile);
  if (base.endsWith(".herdr") || base.endsWith(".ts") || base.endsWith(".tsx")) {
    return existsSync(join(root, base)) ? base : undefined;
  }
  for (const candidate of [`${base}.ts`, `${base}.tsx`]) {
    if (existsSync(join(root, candidate))) {
      return candidate;
    }
  }
  return undefined;
}

function resolveBinding(
  binding: RawBinding,
  info: ScriptInfo,
  graph: HerdrGraph,
  synthesized: string[],
  root: string,
): ResolvedBinding {
  const roleName = roleConstantName(binding.roleExpr, binding);
  const specifier = info.imports.get(binding.tag);
  if (specifier) {
    if (binding.lazy) {
      failAt(
        binding.file,
        binding.loc,
        `lazy role ${binding.tag} must not be imported in main.herdr`,
      );
    }
    const source = resolveSource(specifier, binding.file, root);
    if (!source) {
      failAt(binding.file, binding.loc, `cannot resolve source for ${binding.tag}`);
    }
    return { tag: binding.tag, roleExpr: binding.roleExpr, roleName, source, lazy: binding.lazy };
  }
  const graphEntry = graph.byName.get(binding.tag);
  if (graphEntry) {
    if (!binding.lazy) {
      synthesized.push(
        `import ${binding.tag} from "${componentImportSpecifier(graphEntry.path)}";`,
      );
    }
    return {
      tag: binding.tag,
      roleExpr: binding.roleExpr,
      roleName,
      source: graphEntry.path,
      lazy: binding.lazy,
    };
  }
  failAt(binding.file, binding.loc, `${binding.tag} is not imported in main.herdr`);
}

function staticAttribute(element: ElementNode, name: string): string | undefined {
  const attribute = element.props.find(
    (prop) => prop.type === NodeTypes.ATTRIBUTE && prop.name === name,
  );
  return attribute && attribute.type === NodeTypes.ATTRIBUTE ? attribute.value?.content : undefined;
}

function entryElements(sfc: HerdrSfc): Entry[] {
  const entries: Entry[] = [];
  for (const element of elementsOf(sfc)) {
    if (element.tag !== "entry") continue;
    const mod = staticAttribute(element, "mod");
    const file = staticAttribute(element, "file");
    const source = staticAttribute(element, "source");
    if (!mod || !file || !source) {
      failAt(sfc.file, element.loc, "entry needs mod, file and source attributes");
    }
    entries.push({ mod, file, source });
  }
  return entries;
}

type MainEntriesCache = { fingerprint: string; entries: Entry[] };

const mainEntriesCache = new Map<string, MainEntriesCache>();

function fingerprintOf(root: string, paths: readonly string[]): string {
  const hash = createHash("sha256");
  for (const path of paths) {
    hash.update(path);
    hash.update("\0");
    hash.update(readFileSync(join(root, path)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function mainEntries(root: string): MainEntry[] {
  const files = discoverHerdr(root);
  const fingerprint = fingerprintOf(
    root,
    files.map((file) => file.path),
  );
  const cached = mainEntriesCache.get(root);
  if (cached?.fingerprint === fingerprint) return cached.entries.map((entry) => ({ ...entry }));
  const graph = buildGraph(files, (path) => readFileSync(join(root, path), "utf8"));
  const sfc = parseHerdr(readFileSync(join(root, APP_MAIN), "utf8"), APP_MAIN);
  const parsedLayout = parseHerdr(readFileSync(join(root, LAYOUT_MAIN), "utf8"), LAYOUT_MAIN);
  const layout = hasCompositionMarkers(parsedLayout)
    ? composeLayout(sfc, parsedLayout)
    : parsedLayout;
  const info = scriptInfo(sfc);
  const bindings = dedupeBindings([...collectRoleBindings(layout), ...collectRoleBindings(sfc)]);
  const synthesized: string[] = [];
  const entries: Entry[] = [];
  for (const binding of bindings) {
    const resolved = resolveBinding(binding, info, graph, synthesized, root);
    entries.push({ mod: resolved.roleName, file: "main.js", source: resolved.source });
  }
  entries.push(...entryElements(sfc));
  mainEntriesCache.set(root, { fingerprint, entries });
  return entries.map((entry) => ({ ...entry }));
}

export function compileMain(
  sfc: HerdrSfc,
  layout: HerdrSfc,
  graph: HerdrGraph,
  root: string = process.cwd(),
): { code: string; map: NativeJsxMap } {
  if (hasCompositionMarkers(layout)) composeLayout(sfc, layout);
  const info = scriptInfo(sfc);
  const bindings = dedupeBindings([...collectRoleBindings(layout), ...collectRoleBindings(sfc)]);
  const synthesized: string[] = [];
  const rolesLines: string[] = [];
  const lazyLines: string[] = [];
  const entries: Entry[] = [];
  for (const binding of bindings) {
    const resolved = resolveBinding(binding, info, graph, synthesized, root);
    if (resolved.lazy) {
      lazyLines.push(
        `  [${resolved.roleExpr}]: () => import(${JSON.stringify(componentImportSpecifier(resolved.source))})`,
      );
    } else {
      rolesLines.push(`  [${resolved.roleExpr}]: ${resolved.tag}`);
    }
    entries.push({ mod: resolved.roleName, file: "main.js", source: resolved.source });
  }
  entries.push(...entryElements(sfc));
  const entryLines = entries.map(
    (entry) =>
      `  { mod: ${JSON.stringify(entry.mod)}, file: ${JSON.stringify(entry.file)}, source: ${JSON.stringify(entry.source)} }`,
  );
  const rolesText =
    rolesLines.length > 0
      ? `export const roles = {\n${rolesLines.join(",\n")}\n};`
      : "export const roles = {};";
  const lazyText =
    lazyLines.length > 0
      ? `export const lazyRoles = {\n${lazyLines.join(",\n")}\n};`
      : "export const lazyRoles = {};";
  const entriesText =
    entryLines.length > 0
      ? `export const entries = [\n${entryLines.join(",\n")}\n];`
      : "export const entries = [];";
  const code = [...synthesized, ...info.statements, rolesText, lazyText, entriesText].join("\n");
  const map = new MagicString(code).generateMap({
    source: sfc.file,
    hires: "boundary",
    includeContent: true,
  }) as NativeJsxMap;
  return { code, map };
}
