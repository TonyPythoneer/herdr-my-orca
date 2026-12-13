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

function isComponentTag(tag: string): boolean {
  return /^[A-Z]/.test(tag) && !(tag in NATIVE_TAGS);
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

export function injectComponentImports(source: string, file: string, graph: HerdrGraph): string {
  if (isLayoutFile(file)) {
    return source;
  }
  const sfc = parseHerdr(source, file);
  const uses: TagUse[] = [];
  collectTags(sfc.template.children, uses);
  const imported = importedNames(sfc.script?.content ?? null);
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
  if (additions.length === 0) {
    return source;
  }
  return insertImports(source, additions);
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
