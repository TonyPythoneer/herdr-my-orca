import { parse as parseSfc } from "@vue/compiler-sfc";
import MagicString from "magic-string";
import { createUnplugin, type UnpluginInstance } from "unplugin";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import type { HerdrGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import {
  collectFileFacts,
  graphForRoot,
  type TagUse,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import { componentImportSpecifier } from "@/vite-plus/plugins/unplugin-herdr-components/declarations";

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

function insertionPoint(source: string, additions: string[]): { offset: number; text: string } {
  const { descriptor } = parseSfc(source);
  const scriptSetup = descriptor.scriptSetup;
  if (!scriptSetup) {
    return {
      offset: 0,
      text: `<script setup lang="ts">\n${additions.join("\n")}\n</script>\n`,
    };
  }
  const offset = scriptSetup.loc.start.offset;
  let text = `\n${additions.join("\n")}`;
  if (source[offset] !== "\n") {
    text += "\n";
  }
  return { offset, text };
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
    if (!isComponentTag(use.tag) || use.lazy || imported.has(use.tag) || queued.has(use.tag))
      continue;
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

export function componentImportInsertion(
  source: string,
  file: string,
  graph: HerdrGraph,
): { offset: number; text: string } | null {
  if (isLayoutFile(file)) return null;
  const sfc = parseHerdr(source, file);
  const facts = collectFileFacts(sfc);
  const imported = new Set(facts.imported.keys());
  const additions = missingComponentImports(facts.tagUses, imported, file, graph);
  return additions.length === 0 ? null : insertionPoint(source, additions);
}

export function injectComponentImports(source: string, file: string, graph: HerdrGraph): string {
  const insertion = componentImportInsertion(source, file, graph);
  return insertion === null
    ? source
    : source.slice(0, insertion.offset) + insertion.text + source.slice(insertion.offset);
}

const herdrComponents: UnpluginInstance<{ root: string }> = createUnplugin<{ root: string }>(
  (options = { root: "." }) => {
    const root = options.root;
    let testMode = false;
    return {
      name: "herdr:auto-import",
      enforce: "pre",
      vite: {
        configResolved(config) {
          testMode = config.mode === "test";
        },
      },
      transformInclude: (id: string) => normalizePath(id).endsWith(".herdr"),
      transform(code: string, id: string) {
        const file = normalizePath(id);
        if (isLayoutFile(file)) {
          return null;
        }
        const insertion = componentImportInsertion(code, file, graphForRoot(root));
        if (insertion === null) {
          return null;
        }
        const output = new MagicString(code);
        output.appendLeft(insertion.offset, insertion.text);
        if (testMode) return { code: output.toString() };
        return {
          code: output.toString(),
          map: output.generateMap({ hires: true, source: id, includeContent: true }),
        };
      },
    };
  },
);

export default herdrComponents;
