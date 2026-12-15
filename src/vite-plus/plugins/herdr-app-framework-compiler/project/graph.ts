import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseOxc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { NodeTypes, type ElementNode, type SourceLocation } from "@vue/compiler-core";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import {
  RESERVED_NAMES,
  isEntryPath,
  type HerdrFile,
  type HerdrGraph,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import {
  PAGE_TAG,
  TERMINAL_PANEL_TAG,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/layout";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { discoverHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/project/discover";

type TagUse = { tag: string; loc: SourceLocation; role: boolean };

function isComponentTag(tag: string): boolean {
  return (
    /^[A-Z]/.test(tag) && !(tag in NATIVE_TAGS) && tag !== PAGE_TAG && tag !== TERMINAL_PANEL_TAG
  );
}

function hasRole(element: ElementNode): boolean {
  return element.props.some(
    (prop) =>
      prop.type === NodeTypes.DIRECTIVE &&
      prop.name === "bind" &&
      prop.arg?.type === NodeTypes.SIMPLE_EXPRESSION &&
      prop.arg.content === "role",
  );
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
    found.push({ tag: element.tag, loc: element.loc, role: hasRole(element) });
  }
  for (const child of Object.values(record)) collectTags(child, found);
}

function scriptJsxUses(
  content: string,
  baseLine: number,
  parsed: ReturnType<typeof parseOxc>,
): TagUse[] {
  const found: TagUse[] = [];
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
          role: false,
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

type FileFacts = { tagUses: TagUse[]; importedNames: Set<string> };

function factsOf(sfc: ReturnType<typeof parseHerdr>): FileFacts {
  const found: TagUse[] = [];
  collectTags(sfc.template.children, found);
  const content = sfc.script?.content ?? null;
  if (!content) return { tagUses: found, importedNames: new Set<string>() };
  const parsed = parseOxc(content);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  found.push(...scriptJsxUses(content, sfc.script?.line ?? 1, parsed));
  return { tagUses: found, importedNames: importedNames(parsed.program) };
}

const BINDING_KEYS: Record<string, string> = {
  FunctionDeclaration: "id",
  ImportSpecifier: "local",
  ImportDefaultSpecifier: "local",
  ImportNamespaceSpecifier: "local",
};

export function bindingName(record: Record<string, unknown>): string | undefined {
  const key = BINDING_KEYS[record.type as string];
  const name = key ? (record[key] as Record<string, unknown> | null)?.name : undefined;
  return typeof name === "string" ? name : undefined;
}

function importedNames(program: unknown): Set<string> {
  const names = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (!node || typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    const name = bindingName(record);
    if (name) names.add(name);
    for (const child of Object.values(record)) visit(child);
  };
  visit(program);
  return names;
}

function fail(path: string, loc: SourceLocation, text: string): never {
  throw new HerdrCompileError(path, loc.start.line, loc.start.column, text);
}

function parsedFiles(files: readonly HerdrFile[], read: (path: string) => string) {
  const sfcs = files.map((file) => ({ file, sfc: parseHerdr(read(file.path), file.path) }));
  return sfcs.map(({ file, sfc }) => ({ file, sfc, ...factsOf(sfc) }));
}

function roleTagNames(parsed: readonly { tagUses: readonly TagUse[] }[]): Set<string> {
  const names = new Set<string>();
  for (const entry of parsed) {
    for (const use of entry.tagUses) {
      if (use.role) names.add(use.tag);
    }
  }
  return names;
}

function indexFiles(
  files: readonly HerdrFile[],
  roleNames: ReadonlySet<string>,
): Map<string, HerdrFile> {
  const byName = new Map<string, HerdrFile>();
  for (const file of files) {
    if (isEntryPath(file.path)) continue;
    if (RESERVED_NAMES.has(file.name) && !roleNames.has(file.name)) {
      throw new HerdrCompileError(file.path, 1, 1, `${file.name} is a reserved name`);
    }
    const seen = byName.get(file.name);
    if (seen) {
      const paths = [seen.path, file.path].sort();
      throw new HerdrCompileError(
        file.path,
        1,
        1,
        `${file.name} is defined twice: ${paths[0]} and ${paths[1]}`,
      );
    }
    byName.set(file.name, file);
  }
  return byName;
}

function findCycle(
  start: string,
  edges: ReadonlyMap<string, readonly string[]>,
): string[] | undefined {
  const stack: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  const visit = (name: string): string[] | undefined => {
    state.set(name, "visiting");
    stack.push(name);
    for (const next of edges.get(name) ?? []) {
      if (state.get(next) === "visiting") {
        return [...stack.slice(stack.indexOf(next)), next];
      }
      if (!state.has(next)) {
        const cycle = visit(next);
        if (cycle) return cycle;
      }
    }
    stack.pop();
    state.set(name, "done");
    return undefined;
  };
  return visit(start);
}

type Collected = {
  views: Set<string>;
  edges: Map<string, readonly string[]>;
};

function fileTargets(
  file: HerdrFile,
  uses: readonly TagUse[],
  known: ReadonlySet<string>,
  byName: ReadonlyMap<string, HerdrFile>,
  views: Set<string>,
): string[] {
  const inLayout = file.path.startsWith("src/app/layouts/");
  const targets: string[] = [];
  for (const use of uses) {
    if (use.role) views.add(use.tag);
    if (!isComponentTag(use.tag) || known.has(use.tag) || RESERVED_NAMES.has(use.tag)) continue;
    if (inLayout && use.role) continue;
    if (!byName.has(use.tag)) fail(file.path, use.loc, `unknown Component ${use.tag}`);
    if (!targets.includes(use.tag)) targets.push(use.tag);
  }
  return targets;
}

function collectEdges(
  parsed: ReturnType<typeof parsedFiles>,
  byName: ReadonlyMap<string, HerdrFile>,
): Collected {
  const views = new Set<string>();
  const edges = new Map<string, readonly string[]>();
  for (const entry of parsed) {
    const targets = fileTargets(entry.file, entry.tagUses, entry.importedNames, byName, views);
    edges.set(isEntryPath(entry.file.path) ? entry.file.path : entry.file.name, targets);
  }
  return { views, edges };
}

function namedEdgeMap(
  files: readonly HerdrFile[],
  edges: ReadonlyMap<string, readonly string[]>,
): Map<string, readonly string[]> {
  const named = new Map<string, readonly string[]>();
  for (const file of files) {
    if (!isEntryPath(file.path)) named.set(file.name, edges.get(file.name) ?? []);
  }
  return named;
}

function checkCycles(
  namedEdges: ReadonlyMap<string, readonly string[]>,
  byName: ReadonlyMap<string, HerdrFile>,
): void {
  for (const name of [...namedEdges.keys()].sort()) {
    const cycle = findCycle(name, namedEdges);
    if (cycle) {
      const file = byName.get(name)!;
      throw new HerdrCompileError(file.path, 1, 1, `Component cycle: ${cycle.join(" → ")}`);
    }
  }
}

function reachableNames(
  collected: Collected,
  namedEdges: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const reachable = new Set<string>();
  const queue: string[] = [];
  const mark = (name: string): void => {
    if (!reachable.has(name)) {
      reachable.add(name);
      queue.push(name);
    }
  };
  for (const name of collected.views) mark(name);
  for (const [path, targets] of collected.edges) {
    if (isEntryPath(path)) for (const target of targets) mark(target);
  }
  while (queue.length) {
    const current = queue.shift()!;
    for (const target of namedEdges.get(current) ?? []) mark(target);
  }
  return reachable;
}

export function buildGraph(
  files: readonly HerdrFile[],
  read: (path: string) => string,
): HerdrGraph {
  const parsed = parsedFiles(files, read);
  const byName = indexFiles(files, roleTagNames(parsed));
  const collected = collectEdges(parsed, byName);
  const namedEdges = namedEdgeMap(files, collected.edges);
  checkCycles(namedEdges, byName);
  const reachable = reachableNames(collected, namedEdges);
  const unused = [...byName.keys()].filter((name) => !reachable.has(name)).sort();
  return { byName, views: collected.views, edges: collected.edges, unused };
}

export function graphFingerprint(
  files: readonly HerdrFile[],
  read: (path: string) => string,
): string {
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file.path);
    hash.update("\0");
    hash.update(read(file.path));
    hash.update("\0");
  }
  return hash.digest("hex");
}

type GraphMemo = { fingerprint: string; graph: HerdrGraph };

const graphMemo = new Map<string, GraphMemo>();

export function graphForRoot(root: string, fingerprint?: string): HerdrGraph {
  const key = resolve(root);
  const memo = graphMemo.get(key);
  if (memo !== undefined && (fingerprint === undefined || memo.fingerprint === fingerprint)) {
    return memo.graph;
  }
  const files = discoverHerdr(root);
  const contents = new Map<string, string>();
  const graph = buildGraph(files, (path) => {
    const content = readFileSync(join(root, path), "utf8");
    contents.set(path, content);
    return content;
  });
  const memoFingerprint =
    fingerprint ??
    graphFingerprint(files, (path) => contents.get(path) ?? readFileSync(join(root, path), "utf8"));
  graphMemo.set(key, { fingerprint: memoFingerprint, graph });
  return graph;
}
