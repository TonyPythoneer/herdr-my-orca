import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithOxc, type Plugin } from "vite-plus";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { compileComponent } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/component";
import { compileLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/generate/layout";
import type { NativeJsxSource } from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import {
  parseHerdr,
  type HerdrSfc,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";
import { buildGraph } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/graph";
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
import type {
  EncodedMap,
  NodeSourceMap,
  StageTiming,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  createRecorder,
  NOOP_RECORDER,
  type TransformRecorder,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/recorder";
import type { InspectionSession } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/session";

export type HerdrAppFrameworkCompilerOptions = {
  root: string;
  profile: BuildProfile;
  inspection?: InspectionSession;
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

function graphFor(root: string): HerdrGraph {
  const files = discoverHerdr(root);
  return buildGraph(files, (path) => readFileSync(join(root, path), "utf8"));
}

type VueNodeLike = {
  type?: unknown;
  loc?: { start: { offset: number }; end: { offset: number } };
};

function walkTemplate(node: unknown, visit: (node: VueNodeLike) => void, seen: Set<object>): void {
  if (!node || typeof node !== "object" || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    for (const item of node) walkTemplate(item, visit, seen);
    return;
  }
  if ("type" in node) visit(node as VueNodeLike);
  for (const child of Object.values(node as Record<string, unknown>)) {
    walkTemplate(child, visit, seen);
  }
}

function encodedMap(map: unknown): EncodedMap {
  const raw = (map ?? {}) as Partial<EncodedMap>;
  return {
    version: 3,
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    names: Array.isArray(raw.names) ? raw.names : [],
    mappings: typeof raw.mappings === "string" ? raw.mappings : "",
    sourcesContent: raw.sourcesContent,
    file: raw.file,
  };
}

function recordStage(
  recorder: TransformRecorder,
  pass: string,
  code: string,
  template: unknown,
): void {
  walkTemplate(
    template,
    (node) => {
      const nodeId = recorder.idOf(node as object);
      if (nodeId === undefined) return;
      const span = {
        start: node.loc?.start.offset ?? 0,
        end: node.loc?.end.offset ?? 0,
      };
      recorder.record({
        pass,
        nodeId,
        op: "replace",
        span,
        before: code.slice(span.start, Math.max(span.start, span.end)),
        after: "",
      });
    },
    new Set<object>(),
  );
}

function diagnosticFrom(error: HerdrCompileError, file: string) {
  const match = /^.+?:(\d+):(\d+)\s+([\s\S]*)$/.exec(error.message);
  return {
    rule: "compile",
    message: match?.[3] ?? error.message,
    file,
    line: match ? Number(match[1]) : 1,
    column: match ? Number(match[2]) : 1,
  };
}

type CompileDeps = {
  root: string;
  profile: BuildProfile;
  getGraph: () => HerdrGraph;
};

const VIRTUAL_TAGS = new Set(["template", "slot"]);

function nodeSourcesOf(
  ast: { id: number; kind: string; tag?: string; children: unknown[] } | undefined,
  sources: NativeJsxSource[] | undefined,
): NodeSourceMap[] | undefined {
  if (!ast || !sources) return undefined;
  const elements: Array<{ id: number; tag: string }> = [];
  const walk = (node: { id: number; kind: string; tag?: string; children: unknown[] }): void => {
    if (node.kind === "ELEMENT" && node.tag && !VIRTUAL_TAGS.has(node.tag)) {
      elements.push({ id: node.id, tag: node.tag });
    }
    for (const child of node.children as Array<{
      id: number;
      kind: string;
      tag?: string;
      children: unknown[];
    }>) {
      walk(child);
    }
  };
  walk(ast as { id: number; kind: string; tag?: string; children: unknown[] });
  const templated = sources.filter((source) => source.inTemplate === true);
  const pool = templated.length > 0 ? templated : sources;
  if (pool.length === 0) return undefined;
  const out: NodeSourceMap[] = [];
  const limit = Math.min(elements.length, pool.length);
  for (let index = 0; index < limit; index += 1) {
    out.push({ nodeId: elements[index]!.id, sourceId: pool[index]!.id });
  }
  return out.length > 0 ? out : undefined;
}

function compileOne(
  sfc: HerdrSfc,
  path: string,
  deps: CompileDeps,
): {
  compiled: { code: string; map: unknown; sources?: NativeJsxSource[] };
  lowerPass: string;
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
      lowerPass: "lower-layout",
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
    return { compiled: compileMain(sfc, layout, getGraph(), root), lowerPass: "compile-main" };
  }
  const kind = getGraph().views.has(sfc.name) ? "view" : "function";
  return {
    compiled: compileComponent(sfc, { kind, profile, arity: methodArity() }),
    lowerPass: "lower-template",
  };
}

function recordStages(
  recorder: TransformRecorder,
  lowerPass: string,
  code: string,
  sfc: HerdrSfc,
): void {
  if (!recorder.enabled) return;
  recordStage(recorder, lowerPass, code, sfc.template);
  recordStage(recorder, "native-jsx", code, sfc.template);
  if (sfc.script) {
    recorder.record({
      pass: "script",
      op: "edit",
      span: { start: 0, end: 0 },
      before: "",
      after: "<script>",
    });
  }
}

async function transformHerdr(
  code: string,
  id: string,
  deps: CompileDeps,
  inspection: InspectionSession | undefined,
) {
  if (!isHerdrId(id)) return null;
  const path = sourceRelativePath(deps.root, id);
  const recorder = inspection ? createRecorder() : NOOP_RECORDER;
  try {
    const parseStarted = performance.now();
    const sfc = parseHerdr(code, path);
    const parseMs = performance.now() - parseStarted;
    const ast = recorder.enabled ? recorder.assignIds(sfc.template) : undefined;
    const compileStarted = performance.now();
    const { compiled, lowerPass } = compileOne(sfc, path, deps);
    const compileMs = performance.now() - compileStarted;
    recordStages(recorder, lowerPass, code, sfc);
    const oxcStarted = performance.now();
    const stripped = await transformWithOxc(compiled.code, path, {
      lang: "ts",
      sourcemap: true,
    });
    const oxcMs = performance.now() - oxcStarted;
    if (inspection && recorder.enabled) {
      const finished = recorder.finish();
      const timings: StageTiming[] = [
        { stage: "parse", ms: parseMs },
        { stage: "compile", ms: compileMs },
        { stage: "oxc", ms: oxcMs },
      ];
      const nodeSources = nodeSourcesOf(ast, compiled.sources);
      inspection.add({
        id: path,
        source: path,
        ast,
        ...(nodeSources ? { nodeSources } : {}),
        transforms: finished.transforms,
        truncated: finished.truncated,
        timings,
        generated: { code: compiled.code, map: encodedMap(compiled.map) },
        diagnostics: [],
      });
    }
    return { code: stripped.code, map: stripped.map };
  } catch (error) {
    if (inspection && error instanceof HerdrCompileError) {
      inspection.diagnostics([diagnosticFrom(error, path)]);
    }
    throw error;
  }
}

export default function herdrAppFrameworkCompiler({
  root,
  profile,
  inspection,
}: HerdrAppFrameworkCompilerOptions): Plugin {
  let graph: HerdrGraph | undefined;
  const deps: CompileDeps = {
    root,
    profile,
    getGraph: () => {
      graph ??= graphFor(root);
      return graph;
    },
  };
  return {
    name: "orca:herdr-compiler",
    enforce: "pre",
    transform: {
      filter: { id: /\.herdr(?:[?#].*)?$/ },
      handler: (code: string, id: string) => transformHerdr(code, id, deps, inspection),
    },
  };
}
