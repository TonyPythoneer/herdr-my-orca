import { parse } from "@babel/parser";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

const runtimeLayers = ["primitives", "components", "features", "composables", "services", "config"];
const sourceLayers = [...runtimeLayers, "types", "test", "vite-plus"];
const uiLibraries = ["gpui-kit", "gpui-base"];
const nonUiLayers = ["config", "services", "composables"];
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
    rule: "config-imports-implementation",
    from: ["config"],
    to: ["primitives", "components", "features", "composables", "services"],
  },
  { rule: "runtime-imports-tooling", from: runtimeLayers, to: ["types", "test", "vite-plus"] },
  {
    rule: "primitives-import-product",
    from: ["primitives"],
    to: ["components", "features", "composables", "services"],
  },
  { rule: "composables-import-components", from: ["composables"], to: ["components"] },
  { rule: "composables-import-features", from: ["composables"], to: ["features"] },
  { rule: "services-import-components", from: ["services"], to: ["components"] },
  { rule: "services-import-features", from: ["services"], to: ["features"] },
  { rule: "features-import-components", from: ["features"], to: ["components"] },
];

type Module = { specifier: string; typeOnly: boolean };
type AstNode = { type: string } & Record<string, unknown>;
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

const isNode = (value: unknown): value is AstNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string";

const stringLiteral = (value: unknown): string | undefined =>
  isNode(value) && typeof value.value === "string" ? value.value : undefined;

const layerOf = (path: string): string | undefined => {
  const [top, layer, group] = path.split("/");
  if (top !== "src") return undefined;
  if (layer === "declarative-ui") {
    if (group === "definitions") return "components";
    if (group === "native" || group === "extensions") return "primitives";
    return undefined;
  }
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

function moduleOf(node: AstNode): Module | undefined {
  switch (node.type) {
    case "ImportDeclaration":
      return sourced(node.source, isTypeOnly(node.importKind, node.specifiers, "importKind"));
    case "ExportNamedDeclaration":
      return sourced(node.source, isTypeOnly(node.exportKind, node.specifiers, "exportKind"));
    case "ExportAllDeclaration":
      return sourced(node.source, node.exportKind === "type");
    case "CallExpression":
      return isNode(node.callee) && node.callee.type === "Import" && Array.isArray(node.arguments)
        ? sourced(node.arguments[0], false)
        : undefined;
    case "TSImportType":
      return sourced(node.argument, true);
    default:
      return undefined;
  }
}

function collectModules(node: unknown, found: Module[]): void {
  if (Array.isArray(node)) {
    for (const child of node) collectModules(child, found);
    return;
  }
  if (!isNode(node)) return;
  const module = moduleOf(node);
  if (module) found.push(module);
  for (const child of Object.values(node)) collectModules(child, found);
}

function modulesOf(text: string, typescript: boolean): Module[] {
  const ast = parse(text, {
    sourceType: "module",
    plugins: typescript ? ["typescript"] : [],
  });
  const found: Module[] = [];
  collectModules(ast.program, found);
  return found;
}

function resolveSource(
  from: string,
  specifier: string,
  files: Map<string, string>,
): string | undefined {
  if (!specifier.startsWith(".")) return undefined;
  const base = posix.normalize(posix.join(posix.dirname(from), specifier));
  const stem = base.replace(/\.(js|ts)$/, "");
  return [`${stem}.ts`, `${stem}/index.ts`, base].find((candidate) => files.has(candidate));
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

function checkResolvedImport(
  path: string,
  layer: string | undefined,
  target: string,
  errors: string[],
  runtimeGraph: Map<string, string[]>,
): number {
  const targetLayer = layerOf(target);
  if (!layer || !targetLayer) return 0;
  for (const { rule, from, to } of valueImportRules)
    if (from.includes(layer) && to.includes(targetLayer))
      errors.push(`${rule}: ${path}: imports ${target}`);
  const sourceFeature = featureOf(path);
  const targetFeature = featureOf(target);
  if (sourceFeature && targetFeature && sourceFeature !== targetFeature)
    errors.push(`features-import-features: ${path}: imports ${target}`);
  if (!runtimeLayers.includes(layer) || !runtimeLayers.includes(targetLayer)) return 0;
  runtimeGraph.set(path, [...(runtimeGraph.get(path) ?? []), target]);
  return 1;
}

function checkSourceFile(
  path: string,
  text: string,
  files: Map<string, string>,
  errors: string[],
  dependencies: ArchitectureDependencies,
): number {
  if (isTestFile(path)) return 0;
  let modules: Module[];
  try {
    modules = modulesOf(text, true);
  } catch (error) {
    errors.push(`unparseable: ${path}: ${errorText(error)}`);
    return 0;
  }
  const layer = layerOf(path);
  let runtimeEdges = 0;
  for (const { specifier, typeOnly } of modules) {
    if (typeOnly) continue;
    if (!specifier.startsWith(".")) {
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
  if (firstHop !== target && layerOf(target) === "components")
    errors.push(`${layer}-import-components: ${path}: indirectly imports ${target}`);
  if (firstHop !== target && layerOf(target) === "features")
    errors.push(`${layer}-import-features: ${path}: indirectly imports ${target}`);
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

function isTestFile(path: string): boolean {
  return path.startsWith("src/test/") || /\.test\.(?:ts|tsx|js|mjs)$/.test(path);
}

function featureOf(path: string): string | undefined {
  return /^src\/features\/([^/]+)\//.exec(path)?.[1];
}

export function checkArchitecture(files: Map<string, string>): ArchitectureReport {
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
        .some(
          (segment, index) =>
            genericDirectories.includes(segment) && !(segment === "features" && index === 0),
        )
    )
      errors.push(`generic-architecture-directory: ${path}`);
    if (path.startsWith("src/") && path.endsWith(".py"))
      errors.push(`python-source-forbidden: ${path}`);
    checkPythonRuntimeDependency(path, text, errors);
    if (path.startsWith("src/") && path.endsWith(".ts"))
      runtimeEdgeCount += checkSourceFile(path, text, files, errors, dependencies);
  }
  checkIndirectNonUiImports(files, dependencies, errors);
  for (const cycle of stronglyConnectedCycles(dependencies.runtimeGraph))
    errors.push(`circular-dependency: ${cycle.join(" <-> ")}`);
  return { errors, fileCount: files.size, runtimeEdgeCount };
}

function loadFiles(): Map<string, string> {
  const sourceFiles = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z", "--", "src"],
    {
      cwd: root,
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter(
      (path) =>
        existsSync(resolve(root, path)) &&
        [".ts", ".js", ".py", ".sh"].some((extension) => path.endsWith(extension)),
    );
  return new Map(sourceFiles.map((path) => [path, readFileSync(resolve(root, path), "utf8")]));
}

export function main(): number {
  const report = checkArchitecture(loadFiles());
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
