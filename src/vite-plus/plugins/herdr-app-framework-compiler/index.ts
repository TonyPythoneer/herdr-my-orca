import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithOxc, type Plugin } from "vite-plus";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { compileComponent } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import {
  APP_MAIN,
  LAYOUT_MAIN,
  type HerdrGraph,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { compileMain } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/main";

export type HerdrAppFrameworkCompilerOptions = { root: string; profile: BuildProfile };

let arityCache: ReadonlyMap<string, number> | undefined;

function methodArity(): ReadonlyMap<string, number> {
  if (!arityCache) {
    const file = fileURLToPath(
      new URL("../../compiler/native-jsx/method-arity.json", import.meta.url),
    );
    const entries = JSON.parse(readFileSync(file, "utf8")) as Record<string, number>;
    arityCache = new Map(Object.entries(entries));
  }
  return arityCache;
}

function normalizePath(file: string): string {
  return file.split("?")[0]!.replace(/\\/g, "/");
}

function sourceRelativePath(root: string, id: string): string {
  const file = normalizePath(id);
  if (isAbsolute(file)) {
    return relative(root, file).split(sep).join("/");
  }
  return file;
}

function isHerdrId(id: string): boolean {
  return normalizePath(id).endsWith(".herdr");
}

function isLayoutPath(path: string): boolean {
  return path.startsWith("src/app/layouts/") && path.endsWith(".herdr");
}

function graphFor(root: string): HerdrGraph {
  const files = discoverHerdr(root);
  return buildGraph(files, (path) => readFileSync(join(root, path), "utf8"));
}

export default function herdrAppFrameworkCompiler({
  root,
  profile,
}: HerdrAppFrameworkCompilerOptions): Plugin {
  let graph: HerdrGraph | undefined;
  const getGraph = (): HerdrGraph => {
    graph ??= graphFor(root);
    return graph;
  };
  return {
    name: "orca:herdr-compiler",
    enforce: "pre",
    transform: {
      filter: { id: /\.herdr(?:[?#].*)?$/ },
      async handler(code: string, id: string) {
        if (!isHerdrId(id)) {
          return null;
        }
        const path = sourceRelativePath(root, id);
        const sfc = parseHerdr(code, path);
        let compiled: { code: string; map: unknown };
        if (isLayoutPath(path)) {
          compiled = compileLayout(sfc, { profile, arity: methodArity() });
        } else if (path === APP_MAIN) {
          const layout = parseHerdr(readFileSync(join(root, LAYOUT_MAIN), "utf8"), LAYOUT_MAIN);
          compiled = compileMain(sfc, layout, getGraph());
        } else {
          const currentGraph = getGraph();
          const kind = currentGraph.views.has(sfc.name) ? "view" : "function";
          compiled = compileComponent(sfc, { kind, profile, arity: methodArity() });
        }
        const stripped = await transformWithOxc(compiled.code, path, {
          lang: "ts",
          sourcemap: true,
        });
        return { code: stripped.code, map: stripped.map };
      },
    },
  };
}
