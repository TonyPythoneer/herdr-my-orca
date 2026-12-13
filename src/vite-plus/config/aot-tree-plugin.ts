import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Plugin } from "vite-plus";

export const AOT_TREE_PLACEHOLDER = "__ORCA_AOT_TREE_JSON__";

export type AotTreeData = {
  buildId: string;
  layout: unknown;
  callsites: Record<string, string>;
  components?: Record<string, string>;
};

const CALLSITE = /"((?:[^"\\]|\\.)*)", "(src\/[^"\\]+#L\d+:C\d+)"/g;

export function collectAotCallsites(code: string): Record<string, string> {
  const callsites: Record<string, string> = {};
  for (const match of code.matchAll(CALLSITE)) {
    const name = match[1];
    const sourceId = match[2];
    if (name === undefined || sourceId === undefined) continue;
    if (Object.hasOwn(callsites, sourceId)) continue;
    callsites[sourceId] = name;
  }
  return callsites;
}

const COMPONENT_EXPORT = /export (?:function|const) (O[A-Z]\w*)/g;

export function collectAotComponents(root: string): Record<string, string> {
  const directory = join(root, "src/app/components");
  const components: Record<string, string> = {};
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".tsx")) continue;
    const path = join(entry.parentPath, entry.name);
    const file = relative(root, path).split(sep).join("/");
    for (const match of readFileSync(path, "utf8").matchAll(COMPONENT_EXPORT))
      if (match[1]) components[match[1]] = file;
  }
  return components;
}

export function injectAotTree(code: string, tree: AotTreeData): string {
  const placeholder = `"${AOT_TREE_PLACEHOLDER}"`;
  const parts = code.split(placeholder);
  const count = parts.length - 1;
  if (count !== 1) throw new Error(`AOT tree placeholder must appear exactly once, found ${count}`);
  return parts.join(JSON.stringify(JSON.stringify(tree)));
}

export function aotTreePlugin(options: {
  layoutFile: string | undefined;
  buildId: string;
  root: string;
}): Plugin {
  return {
    name: "orca:aot-tree",
    renderChunk(code: string) {
      if (!code.includes(`"${AOT_TREE_PLACEHOLDER}"`)) return null;
      if (options.layoutFile === undefined)
        throw new Error("ORCA_AOT_LAYOUT_FILE is not set for the debug build");
      const layout: unknown = JSON.parse(readFileSync(options.layoutFile, "utf8"));
      return {
        code: injectAotTree(code, {
          buildId: options.buildId,
          layout,
          callsites: collectAotCallsites(code),
          components: collectAotComponents(options.root),
        }),
        map: null,
      };
    },
  };
}
