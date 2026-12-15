import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithOxc, type Plugin } from "vite-plus";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { compileComponent } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import type { SfcSource } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import {
  parseHerdr,
  type HerdrSfc,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { graphForRoot } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
import {
  APP_MAIN,
  LAYOUT_MAIN,
  type HerdrGraph,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { compileMain } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/main";
import {
  appSelection,
  composeLayout,
  hasCompositionMarkers,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/compose-layout";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";

export type HerdrAppFrameworkCompilerOptions = {
  root: string;
  profile: BuildProfile;
};

let arityCache: ReadonlyMap<string, number> | undefined;

function methodArity(): ReadonlyMap<string, number> {
  if (!arityCache) {
    const file = fileURLToPath(new URL("../../../app/runtime/method-arity.json", import.meta.url));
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

type CompileDeps = {
  root: string;
  profile: BuildProfile;
  getGraph: () => HerdrGraph;
  testMode: () => boolean;
};

function compileOne(
  sfc: HerdrSfc,
  path: string,
  deps: CompileDeps,
): {
  compiled: { code: string; map: unknown; sources?: SfcSource[] };
} {
  const { root, profile, getGraph } = deps;
  if (isLayoutPath(path)) {
    let composed = sfc;
    const appPath = join(root, APP_MAIN);
    if (hasCompositionMarkers(sfc) && existsSync(appPath)) {
      const appSfc = parseHerdr(readFileSync(appPath, "utf8"), APP_MAIN);
      composed = composeLayout(appSfc, sfc);
    }
    return {
      compiled: compileLayout(composed, { profile, arity: methodArity() }),
    };
  }
  if (path === APP_MAIN) {
    const selection = appSelection(sfc);
    let layoutPath = LAYOUT_MAIN;
    if (selection) {
      layoutPath = `src/app/layouts/${selection.name}.herdr`;
      if (!existsSync(join(root, layoutPath))) {
        throw new HerdrCompileError(
          sfc.file,
          selection.element.loc.start.line,
          selection.element.loc.start.column,
          `<app layout="${selection.name}"> selects missing layout file ${layoutPath}`,
        );
      }
    }
    const layout = parseHerdr(readFileSync(join(root, layoutPath), "utf8"), layoutPath);
    return { compiled: compileMain(sfc, layout, getGraph(), root) };
  }
  const kind = getGraph().views.has(sfc.name) ? "view" : "function";
  return {
    compiled: compileComponent(sfc, { kind, profile, arity: methodArity() }),
  };
}

async function transformHerdr(code: string, id: string, deps: CompileDeps) {
  if (!isHerdrId(id)) return null;
  const path = sourceRelativePath(deps.root, id);
  const sfc = parseHerdr(code, path);
  const { compiled } = compileOne(sfc, path, deps);
  const stripped = await transformWithOxc(compiled.code, path, {
    lang: "ts",
    sourcemap: !deps.testMode(),
  });
  return deps.testMode() ? { code: stripped.code } : { code: stripped.code, map: stripped.map };
}

export default function herdrAppFrameworkCompiler({
  root,
  profile,
}: HerdrAppFrameworkCompilerOptions): Plugin {
  let testMode = false;
  const deps: CompileDeps = {
    root,
    profile,
    getGraph: () => graphForRoot(root),
    testMode: () => testMode,
  };
  return {
    name: "orca:herdr-compiler",
    enforce: "pre",
    configResolved(config) {
      testMode = config.mode === "test";
    },
    transform: {
      filter: { id: /\.herdr(?:[?#].*)?$/ },
      handler: (code: string, id: string) => transformHerdr(code, id, deps),
    },
  };
}
