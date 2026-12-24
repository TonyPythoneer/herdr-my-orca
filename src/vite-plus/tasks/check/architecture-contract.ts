import {
  isNode,
  parseOrThrow,
  walk,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

const runtimeLayers = ["app", "ui", "models", "stores", "storage", "services", "apis", "config"];
const sourceLayers = [...runtimeLayers, "types", "test", "vite-plus", "devtools"];
const uiLibraries = ["gpui-kit", "gpui-base"];
const nativeElementFactories = new Set(
  Object.values(NATIVE_TAGS).map(({ factory }) => factory.split(".")[0]!),
);
const nonUiLayers = ["app", "models", "stores", "storage", "services", "config"];
const PYTHON_COMMAND_LITERAL = /(["'`])python3?\1/;
const PYTHON_SHELL_INVOCATION = /\bpython3?\s+-[cI]\b/;
const genericDirectories = [
  "shared",
  "common",
  "helpers",
  "utils",
  "features",
  "containers",
  "misc",
];

const valueImportRules = [
  {
    rule: "app-imports-runtime-state",
    from: ["app"],
    to: ["stores", "storage", "services", "apis"],
  },
  { rule: "app-imports-native-ui", from: ["app"], to: ["ui"] },
  {
    rule: "config-imports-runtime",
    from: ["config"],
    to: ["app", "ui", "models", "stores", "storage", "services", "apis"],
  },
  {
    rule: "runtime-imports-tooling",
    from: runtimeLayers,
    to: ["types", "test", "vite-plus"],
  },
  {
    rule: "models-import-implementation",
    from: ["models"],
    to: ["ui", "stores", "storage", "services", "apis"],
  },
  { rule: "stores-import-ui", from: ["stores"], to: ["app", "ui"] },
  { rule: "storage-import-state", from: ["storage"], to: ["app", "ui", "stores", "services"] },
  { rule: "services-import-ui", from: ["services"], to: ["app", "ui"] },
  {
    rule: "apis-import-application",
    from: ["apis"],
    to: ["app", "ui", "stores", "storage", "services"],
  },
  { rule: "ui-import-storage", from: ["ui"], to: ["storage"] },
];

type Module = { specifier: string; typeOnly: boolean; importedValues?: string[] };
type Visit = { index: number; low: number };
type ArchitectureDependencies = {
  runtimeGraph: Map<string, string[]>;
  sourceGraph: Map<string, string[]>;
  uiImports: Map<string, string[]>;
};

export type ArchitectureReport = {
  errors: string[];
  fileCount: number;
  runtimeEdgeCount: number;
};

export type CachedHerdrScript =
  | { source: string; script: string | undefined }
  | { source: string; error: HerdrCompileError };

export type ContractParseCache = Map<string, CachedHerdrScript>;

const stringLiteral = (value: unknown): string | undefined =>
  isNode(value) && typeof value.value === "string" ? value.value : undefined;

const appUiFolders = new Set(["components", "pages", "overlays", "assets"]);
const appLayerFolders = new Set(["apis", "models", "services", "storage", "stores"]);

const appLayerOf = (next: string | undefined): string | undefined => {
  if (next === "layouts") return "app";
  if (next === "main.herdr" || (next && appUiFolders.has(next))) return "ui";
  if (next && appLayerFolders.has(next)) return next;
  return undefined;
};

const layerOf = (path: string): string | undefined => {
  const [top, layer, next] = path.split("/");
  if (top !== "src") return undefined;
  if (layer === "app.tsx") return "app";
  if (layer === "settings") return "config";
  if (layer === "app") return appLayerOf(next);
  return sourceLayers.includes(layer ?? "") ? layer : undefined;
};

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

function isTypeOnly(
  declarationKind: unknown,
  specifiers: unknown,
  kindKey: "importKind" | "exportKind",
): boolean {
  if (declarationKind === "type") return true;
  return (
    Array.isArray(specifiers) &&
    specifiers.length > 0 &&
    specifiers.every((specifier) => isNode(specifier) && specifier[kindKey] === "type")
  );
}

const sourced = (value: unknown, typeOnly: boolean): Module | undefined => {
  const specifier = stringLiteral(value);
  return specifier === undefined ? undefined : { specifier, typeOnly };
};

function importModule(node: OxcNode): Module | undefined {
  const module = sourced(node.source, isTypeOnly(node.importKind, node.specifiers, "importKind"));
  if (!module || !Array.isArray(node.specifiers)) return module;
  module.importedValues = node.specifiers.flatMap((specifier) => {
    if (
      !isNode(specifier) ||
      specifier.type !== "ImportSpecifier" ||
      specifier.importKind === "type"
    )
      return [];
    const name = importedName(specifier.imported);
    return name ? [name] : [];
  });
  return module;
}

function importedName(value: unknown): string | undefined {
  if (!isNode(value)) return;
  if (typeof value.name === "string") return value.name;
  if (typeof value.value === "string") return value.value;
}

function moduleOf(node: OxcNode): Module | undefined {
  switch (node.type) {
    case "ImportDeclaration":
      return importModule(node);
    case "ExportNamedDeclaration":
      return sourced(node.source, isTypeOnly(node.exportKind, node.specifiers, "exportKind"));
    case "ExportAllDeclaration":
      return sourced(node.source, node.exportKind === "type");
    case "ImportExpression":
      return sourced(node.source, false);
    case "TSImportType":
      return sourced(node.argument, true);
    default:
      return undefined;
  }
}

function modulesOf(text: string, typescript: boolean): Module[] {
  const parsed = parseOrThrow(text, "ts");
  const found: Module[] = [];
  walk(parsed.program, (node) => {
    const module = moduleOf(node);
    if (module) found.push(module);
  });
  return found;
}

function resolveSource(
  from: string,
  specifier: string,
  files: Map<string, string>,
): string | undefined {
  let base: string | undefined;
  if (specifier.startsWith("@/")) base = posix.normalize(posix.join("src", specifier.slice(2)));
  else if (specifier.startsWith("."))
    base = posix.normalize(posix.join(posix.dirname(from), specifier));
  if (!base || !base.startsWith("src/")) return undefined;
  const stem = base.replace(/\.(js|ts|tsx)$/, "");
  return [`${stem}.ts`, `${stem}.tsx`, `${stem}/index.ts`, `${stem}/index.tsx`, base].find(
    (candidate) => files.has(candidate),
  );
}

function stronglyConnectedCycles(graph: Map<string, string[]>): string[][] {
  let nextIndex = 0;
  const stack: string[] = [];
  const onStack = new Set<string>();
  const visits = new Map<string, Visit>();
  const cycles: string[][] = [];

  const relax = (current: Visit, low: number): void => {
    current.low = Math.min(current.low, low);
  };

  const popComponent = (node: string): string[] => {
    const component: string[] = [];
    for (let member = stack.pop(); member !== undefined; member = stack.pop()) {
      onStack.delete(member);
      component.push(member);
      if (member === node) break;
    }
    return component.sort();
  };

  const visit = (node: string): Visit => {
    const current: Visit = { index: nextIndex, low: nextIndex };
    nextIndex += 1;
    visits.set(node, current);
    stack.push(node);
    onStack.add(node);
    const successors = graph.get(node) ?? [];
    for (const target of successors) {
      const seen = visits.get(target);
      if (seen === undefined) relax(current, visit(target).low);
      else if (onStack.has(target)) relax(current, seen.index);
    }
    if (current.low === current.index) {
      const component = popComponent(node);
      if (component.length > 1 || successors.includes(node)) cycles.push(component);
    }
    return current;
  };

  for (const node of graph.keys()) if (!visits.has(node)) visit(node);
  return cycles;
}

function checkExternalImport(
  path: string,
  layer: string | undefined,
  specifier: string,
  errors: string[],
): void {
  if (layer && nonUiLayers.includes(layer) && uiLibraries.includes(specifier))
    errors.push(`non-ui-layer-renders: ${path}: value import of ${specifier}`);
}

const SHARED_CONTROL_FILES = new Set([
  "src/app/components/button.tsx",
  "src/app/components/Switch.herdr",
  "src/app/components/dropdown-menu.tsx",
  "src/app/components/select-menu.tsx",
]);

function isUiPrimitiveProductImport(path: string, target: string, targetLayer: string): boolean {
  if (!SHARED_CONTROL_FILES.has(path)) return false;
  if (target.startsWith("src/app/"))
    return !target.startsWith("src/app/components/") && !target.startsWith("src/app/runtime/");
  return ["stores", "storage", "services", "apis"].includes(targetLayer);
}

function checkProductImport(path: string, layer: string, target: string, errors: string[]): void {
  if (runtimeLayers.includes(layer) && target.startsWith("src/devtools/"))
    errors.push(`product-imports-inject: ${path}: imports ${target}`);
}

const devtoolsComponentForbiddenTargets = [
  "src/devtools/services/",
  "src/devtools/runtime/",
  "src/app/stores/",
  "src/app/services/",
  "src/app/storage/",
];

function checkDevtoolsComponentImport(path: string, target: string, errors: string[]): void {
  if (!path.startsWith("src/devtools/components/")) return;
  if (target === "src/app/stores/shared-state.ts") return;
  if (devtoolsComponentForbiddenTargets.some((prefix) => target.startsWith(prefix)))
    errors.push(`devtools-components-imports-host: ${path}: imports ${target}`);
}

const STYLES_RUNTIME = ["src/app/runtime/styles.ts", "src/app/runtime/style-properties.ts"];

function checkStylesPurity(path: string, target: string, errors: string[]): void {
  if (!path.endsWith(".styles.ts")) return;
  if (target.startsWith("src/settings/ui-settings/")) return;
  if (STYLES_RUNTIME.includes(target)) return;
  errors.push(`styles-purity: ${path}: imports ${target}`);
}

function checkResolvedImport(
  path: string,
  layer: string | undefined,
  target: string,
  errors: string[],
  runtimeGraph: Map<string, string[]>,
): number {
  const targetLayer = layerOf(target);
  if (!layer || !targetLayer) return 0;
  checkStylesPurity(path, target, errors);
  checkProductImport(path, layer, target, errors);
  checkDevtoolsComponentImport(path, target, errors);
  if (isUiPrimitiveProductImport(path, target, targetLayer))
    errors.push(`ui-primitives-import-product: ${path}: imports ${target}`);
  for (const { rule, from, to } of valueImportRules)
    if (
      from.includes(layer) &&
      to.includes(targetLayer) &&
      !(path === "src/settings/layouts/main.ts" && target === "src/app/layouts/main.herdr")
    )
      errors.push(`${rule}: ${path}: imports ${target}`);
  if (!runtimeLayers.includes(layer) || !runtimeLayers.includes(targetLayer)) return 0;
  runtimeGraph.set(path, [...(runtimeGraph.get(path) ?? []), target]);
  return 1;
}

function checkVitePlusTestImport(path: string, modules: Module[], errors: string[]): void {
  for (const { specifier } of modules)
    if (/^vite-plus(?:\/.*)?$/.test(specifier))
      errors.push(`vite-plus-test-import: ${path}: imports ${specifier}`);
}

function checkProductVitestImport(path: string, modules: Module[], errors: string[]): void {
  if (!path.startsWith("src/") || isTestFile(path)) return;
  for (const { specifier } of modules)
    if (/^vitest(?:\/.*)?$/.test(specifier))
      errors.push(`vitest-in-product: ${path}: imports ${specifier}`);
}

function herdrScriptOf(
  path: string,
  text: string,
  errors: string[],
  cache?: ContractParseCache,
): string | undefined {
  const cached = cache?.get(path);
  if (cached && cached.source === text) {
    if ("error" in cached) {
      errors.push(`unparseable: ${cached.error.message}`);
      return undefined;
    }
    return cached.script;
  }
  try {
    const script = parseHerdr(text, path).script?.content;
    cache?.set(path, { source: text, script });
    return script;
  } catch (error) {
    if (error instanceof HerdrCompileError) {
      cache?.set(path, { source: text, error });
      errors.push(`unparseable: ${error.message}`);
      return undefined;
    }
    throw error;
  }
}

function modulesOrError(path: string, script: string, errors: string[]): Module[] | undefined {
  try {
    return modulesOf(script, true);
  } catch (error) {
    errors.push(`unparseable: ${path}: ${errorText(error)}`);
    return undefined;
  }
}

function scriptOf(
  path: string,
  text: string,
  errors: string[],
  cache?: ContractParseCache,
): string | undefined {
  return path.endsWith(".herdr") ? herdrScriptOf(path, text, errors, cache) : text;
}

function checkSourceFile({
  path,
  text,
  files,
  errors,
  dependencies,
  cache,
}: {
  path: string;
  text: string;
  files: Map<string, string>;
  errors: string[];
  dependencies: ArchitectureDependencies;
  cache?: ContractParseCache;
}): number {
  const script = scriptOf(path, text, errors, cache);
  if (script === undefined) return 0;
  const modules = modulesOrError(path, script, errors);
  if (modules === undefined) return 0;
  checkVitePlusTestImport(path, modules, errors);
  checkProductVitestImport(path, modules, errors);
  if (isTestFile(path)) return 0;
  checkUiTsElements(path, modules, errors);
  const layer = layerOf(path);
  let runtimeEdges = 0;
  for (const { specifier, typeOnly } of modules) {
    if (typeOnly) continue;
    if (!specifier.startsWith(".") && !specifier.startsWith("@/")) {
      checkExternalImport(path, layer, specifier, errors);
      if (uiLibraries.includes(specifier))
        dependencies.uiImports.set(path, [...(dependencies.uiImports.get(path) ?? []), specifier]);
      continue;
    }
    const target = resolveSource(path, specifier, files);
    if (target === undefined) errors.push(`unresolved-import: ${path}: ${specifier}`);
    else {
      dependencies.sourceGraph.set(path, [...(dependencies.sourceGraph.get(path) ?? []), target]);
      runtimeEdges += checkResolvedImport(path, layer, target, errors, dependencies.runtimeGraph);
    }
  }
  return runtimeEdges;
}

function checkIndirectImport(
  target: string,
  {
    path,
    layer,
    firstHop,
    dependencies,
    errors,
  }: {
    path: string;
    layer: string;
    firstHop: string;
    dependencies: ArchitectureDependencies;
    errors: string[];
  },
): void {
  const targetLayer = layerOf(target);
  if (firstHop !== target && targetLayer)
    for (const { rule, from, to } of valueImportRules)
      if (from.includes(layer) && to.includes(targetLayer))
        errors.push(`${rule}: ${path}: indirectly imports ${target}`);
  for (const library of dependencies.uiImports.get(target) ?? [])
    errors.push(`non-ui-layer-renders: ${path}: indirectly imports ${library} via ${target}`);
}

function checkIndirectNonUiImports(
  files: Map<string, string>,
  dependencies: ArchitectureDependencies,
  errors: string[],
): void {
  for (const path of files.keys()) {
    const layer = layerOf(path);
    if (!layer || !nonUiLayers.includes(layer)) continue;
    const pending = (dependencies.sourceGraph.get(path) ?? []).map((target) => ({
      target,
      firstHop: target,
    }));
    const visited = new Set<string>([path]);
    while (pending.length) {
      const { target, firstHop } = pending.pop()!;
      if (visited.has(target)) continue;
      visited.add(target);
      checkIndirectImport(target, { path, layer, firstHop, dependencies, errors });
      for (const next of dependencies.sourceGraph.get(target) ?? [])
        pending.push({ target: next, firstHop });
    }
  }
}

function checkPythonRuntimeDependency(path: string, text: string, errors: string[]): void {
  if (!path.startsWith("src/") || isTestFile(path)) return;
  const line = text
    .split("\n")
    .findIndex(
      (content) => PYTHON_COMMAND_LITERAL.test(content) || PYTHON_SHELL_INVOCATION.test(content),
    );
  if (line !== -1) errors.push(`python-runtime-dependency: ${path}:${line + 1}`);
}

function checkUiTsElements(path: string, modules: readonly Module[], errors: string[]): void {
  if (!path.startsWith("src/app/") || !path.endsWith(".ts")) return;
  if (path.startsWith("src/app/components/")) return;
  for (const { specifier, importedValues } of modules)
    if (
      uiLibraries.includes(specifier) &&
      importedValues?.some((name) => nativeElementFactories.has(name))
    ) {
      errors.push(`ui-ts-builds-elements: ${path}: value import of ${specifier}`);
      return;
    }
}

function isTestFile(path: string): boolean {
  return (
    path.startsWith("src/test/") ||
    path.startsWith(".github/scripts/") ||
    /\.test\.(?:ts|tsx|js|mjs)$/.test(path)
  );
}

export function checkArchitecture(
  files: Map<string, string>,
  cache?: ContractParseCache,
): ArchitectureReport {
  const errors: string[] = [];
  const dependencies: ArchitectureDependencies = {
    runtimeGraph: new Map(),
    sourceGraph: new Map(),
    uiImports: new Map(),
  };
  let runtimeEdgeCount = 0;
  for (const [path, text] of files) {
    if (path === "src/mods" || path.startsWith("src/mods/"))
      errors.push(`mods-directory-reintroduced: ${path}`);
    if (
      path.startsWith("src/") &&
      path
        .split("/")
        .slice(1, -1)
        .some((segment, index) => genericDirectories.includes(segment))
    )
      errors.push(`generic-architecture-directory: ${path}`);
    if (path.startsWith("src/") && path.endsWith(".py"))
      errors.push(`python-source-forbidden: ${path}`);
    checkPythonRuntimeDependency(path, text, errors);
    if (
      (path.startsWith("src/") || path.startsWith(".github/scripts/")) &&
      /\.(?:tsx?|herdr)$/.test(path)
    )
      runtimeEdgeCount += checkSourceFile({
        path,
        text,
        files,
        errors,
        dependencies,
        cache,
      });
  }
  checkIndirectNonUiImports(files, dependencies, errors);
  for (const cycle of stronglyConnectedCycles(dependencies.runtimeGraph))
    errors.push(`circular-dependency: ${cycle.join(" <-> ")}`);
  return { errors, fileCount: files.size, runtimeEdgeCount };
}

function loadFiles(): Map<string, string> {
  const sourceFiles = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z", "--", "src", ".github/scripts"],
    {
      cwd: root,
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter(
      (path) =>
        existsSync(resolve(root, path)) &&
        [".ts", ".tsx", ".js", ".json", ".py", ".sh", ".herdr"].some((extension) =>
          path.endsWith(extension),
        ),
    );
  return new Map(sourceFiles.map((path) => [path, readFileSync(resolve(root, path), "utf8")]));
}

export function loadContractFiles(): Map<string, string> {
  const sourceFiles = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z", "--", "src", ".github/scripts"],
    {
      cwd: root,
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter((path) => path !== "" && existsSync(resolve(root, path)));
  return new Map(sourceFiles.map((path) => [path, readFileSync(resolve(root, path), "utf8")]));
}

export function main(files?: Map<string, string>, cache?: ContractParseCache): number {
  const report = checkArchitecture(files ?? loadFiles(), cache);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(
    `architecture: ${report.fileCount} files, ${report.runtimeEdgeCount} runtime edges, ` +
      `${report.errors.length} errors`,
  );
  return report.errors.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = main();
}
