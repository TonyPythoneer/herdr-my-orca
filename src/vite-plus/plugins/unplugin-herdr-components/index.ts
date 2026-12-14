import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseOxc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { NodeTypes, type ElementNode, type SourceLocation } from "@vue/compiler-core";
import { parse as parseSfc } from "@vue/compiler-sfc";
import { createUnplugin, type UnpluginInstance } from "unplugin";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import type { HerdrGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import { componentImportSpecifier } from "@/vite-plus/plugins/unplugin-herdr-components/declarations";

type TagUse = { tag: string; loc: SourceLocation };

function normalizePath(file: string): string {
  return file.split("?")[0]!.replace(/\\/g, "/");
}

function isLayoutFile(file: string): boolean {
  const parts = normalizePath(file)
    .split("/")
    .filter((part) => part !== "");
  for (let index = 0; index + 2 < parts.length; index += 1) {
    if (parts[index] === "src" && parts[index + 1] === "app" && parts[index + 2] === "layouts") {
      return true;
    }
  }
  return false;
}

const NOT_COMPONENTS = new Set(["HerdrPage", "TerminalPanel"]);

function isComponentTag(tag: string): boolean {
  return /^[A-Z]/.test(tag) && !(tag in NATIVE_TAGS) && !NOT_COMPONENTS.has(tag);
}

function collectTags(node: unknown, found: TagUse[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectTags(child, found);
    return;
  }
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  if (record.type === NodeTypes.ELEMENT) {
    const element = node as unknown as ElementNode;
    found.push({ tag: element.tag, loc: element.loc });
  }
  for (const child of Object.values(record)) collectTags(child, found);
}

function importedNames(content: string | null): Set<string> {
  const names = new Set<string>();
  if (!content) return names;
  const parsed = parseOxc(content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const body = (parsed.program.body ?? []) as unknown as Array<Record<string, unknown>>;
  for (const statement of body) {
    if (statement.type !== "ImportDeclaration" || !Array.isArray(statement.specifiers)) continue;
    for (const specifier of statement.specifiers as Array<Record<string, unknown>>) {
      const local = specifier.local as Record<string, unknown> | undefined;
      if (typeof local?.name === "string") names.add(local.name);
    }
  }
  return names;
}

function scriptJsxTags(content: string | null, baseLine = 1): TagUse[] {
  const found: TagUse[] = [];
  if (!content) return found;
  const parsed = parseOxc(content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const walk = (node: unknown): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    const record = node as Record<string, unknown>;
    if (record.type === "JSXOpeningElement") {
      const name = record.name as Record<string, unknown> | undefined;
      if (name?.type === "JSXIdentifier" && typeof name.name === "string") {
        const start = typeof name.start === "number" ? name.start : 0;
        const before = content.slice(0, start);
        const line = baseLine + before.split("\n").length - 1;
        const column = start - before.lastIndexOf("\n");
        found.push({
          tag: name.name,
          loc: {
            source: content,
            start: { offset: start, line, column },
            end: {
              offset: typeof name.end === "number" ? name.end : start,
              line,
              column: column + name.name.length,
            },
          } as TagUse["loc"],
        });
      }
    }
    for (const child of Object.values(record)) walk(child);
  };
  walk(parsed.program);
  return found;
}

function insertImports(source: string, additions: string[]): string {
  const { descriptor } = parseSfc(source);
  const scriptSetup = descriptor.scriptSetup;
  if (!scriptSetup) {
    return `<script setup lang="ts">\n${additions.join("\n")}\n</script>\n${source}`;
  }
  const offset = scriptSetup.loc.start.offset;
  let insertion = `\n${additions.join("\n")}`;
  if (source[offset] !== "\n") {
    insertion += "\n";
  }
  return source.slice(0, offset) + insertion + source.slice(offset);
}

function missingComponentImports(
  uses: TagUse[],
  imported: ReadonlySet<string>,
  file: string,
  graph: HerdrGraph,
): string[] {
  const additions: string[] = [];
  const queued = new Set<string>();
  for (const use of uses) {
    if (!isComponentTag(use.tag) || imported.has(use.tag) || queued.has(use.tag)) continue;
    const entry = graph.byName.get(use.tag);
    if (!entry) {
      throw new HerdrCompileError(
        file,
        use.loc.start.line,
        use.loc.start.column,
        `unknown Component ${use.tag}`,
      );
    }
    queued.add(use.tag);
    additions.push(`import ${use.tag} from "${componentImportSpecifier(entry.path)}";`);
  }
  return additions;
}

export function injectComponentImports(source: string, file: string, graph: HerdrGraph): string {
  if (isLayoutFile(file)) return source;
  const sfc = parseHerdr(source, file);
  const uses: TagUse[] = [];
  collectTags(sfc.template.children, uses);
  uses.push(...scriptJsxTags(sfc.script?.content ?? null, sfc.script?.line ?? 1));
  const imported = importedNames(sfc.script?.content ?? null);
  const additions = missingComponentImports(uses, imported, file, graph);
  return additions.length === 0 ? source : insertImports(source, additions);
}

const herdrComponents: UnpluginInstance<{ root: string }> = createUnplugin<{ root: string }>(
  (options = { root: "." }) => {
    const root = options.root;
    let graph: HerdrGraph | undefined;
    const graphFor = (): HerdrGraph => {
      graph ??= buildGraph(discoverHerdr(root), (path) => readFileSync(join(root, path), "utf8"));
      return graph;
    };
    return {
      name: "herdr:auto-import",
      enforce: "pre",
      transformInclude: (id: string) => normalizePath(id).endsWith(".herdr"),
      transform(code: string, id: string) {
        const file = normalizePath(id);
        if (isLayoutFile(file)) {
          return code;
        }
        return injectComponentImports(code, file, graphFor());
      },
    };
  },
);

export default herdrComponents;
