import { parse } from "@babel/parser";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";

type ImportNode = {
  type?: string;
  value?: unknown;
  start?: number;
  end?: number;
  source?: ImportNode;
  callee?: ImportNode;
  arguments?: ImportNode[];
  [key: string]: unknown;
};

type ManifestRow = { source: string; packId?: string };
type SourceRow = ManifestRow & { output: string };
type HostEntry = { source: string; output: string };
type ModuleInfo = { importedIds: string[]; dynamicallyImportedIds: string[]; isExternal?: boolean };
type GraphContext = { getModuleInfo(id: string): ModuleInfo | null };
type OutputChunk = { type: "chunk"; fileName: string; modules: Record<string, unknown> };

function isNode(value: unknown): value is ImportNode {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function importSource(node: ImportNode): ImportNode | undefined {
  if (
    ["ImportDeclaration", "ExportAllDeclaration", "ExportNamedDeclaration"].includes(
      String(node.type),
    )
  )
    return node.source;
  if (node.type === "ImportExpression") return node.source;
  if (node.type === "CallExpression" && node.callee?.type === "Import") return node.arguments?.[0];
  return undefined;
}

function importSources(ast: unknown): ImportNode[] {
  const found: ImportNode[] = [];
  const visited = new WeakSet<object>();
  const visit = (value: unknown): void => {
    if (!isNode(value) || visited.has(value)) return;
    visited.add(value);
    const source = importSource(value);
    if (source?.type === "StringLiteral") found.push(source);
    for (const [key, child] of Object.entries(value)) {
      if (key === "loc" || key === "start" || key === "end") continue;
      if (Array.isArray(child)) child.forEach(visit);
      else visit(child);
    }
  };
  visit(ast);
  return found;
}

function relativeSource(
  root: string,
  importer: string,
  specifier: string,
  bySource: Map<string, SourceRow[]>,
): string | null {
  if (!specifier.startsWith(".")) return null;
  const path = resolve(root, dirname(importer), specifier);
  const candidates = [path, path.replace(/\.js$/, ".ts"), `${path}.ts`, join(path, "index.ts")];
  return (
    candidates
      .map((candidate) => relative(root, candidate).split(sep).join("/"))
      .find((candidate) => bySource.has(candidate)) ?? null
  );
}

function packedSource(specifier: string, bySource: Map<string, SourceRow[]>): string | null {
  const output = specifier.replace(/^\.\//, "");
  return [...bySource.values()].flat().find((row) => row.output === output)?.source ?? null;
}

function pathForConsumer(sourceRows: SourceRow[], consumer: string): string {
  const mod = consumer.split("/")[1];
  const output = sourceRows.find((row) => row.output.split("/")[1] === mod)?.output;
  if (!output) throw new Error(`${consumer}: no generated output in mod ${mod}`);
  return `./${relative(dirname(consumer), output).split(sep).join("/")}`;
}

function outputSpecifier(
  sourceRows: SourceRow[],
  root: string,
  importer: string,
  specifier: string,
  maps: {
    bySource: Map<string, SourceRow[]>;
    byChunkPath: Map<string, SourceRow[]>;
    chunkFile: string;
  },
): string | null {
  if (!specifier.startsWith(".")) return null;
  const emittedPath = posix.normalize(posix.join(posix.dirname(maps.chunkFile), specifier));
  const targetRows =
    maps.byChunkPath.get(emittedPath) ??
    (() => {
      const target =
        relativeSource(root, importer, specifier, maps.bySource) ??
        packedSource(specifier, maps.bySource);
      return target ? maps.bySource.get(target) : undefined;
    })();
  if (!targetRows) return null;
  const paths = new Set(sourceRows.map((row) => pathForConsumer(targetRows, row.output)));
  if (paths.size !== 1)
    throw new Error(`${importer}: import ${specifier} resolves to different mod-local paths`);
  return [...paths][0];
}

type PluginOptions = {
  rows: Iterable<readonly [string, ManifestRow]>;
  root: string;
  entries?: readonly HostEntry[];
  identityPrefix?: string;
  aliasSources?: ReadonlyMap<string, string>;
  inventoryPath?: string;
};
type PackState = {
  bySource: Map<string, SourceRow[]>;
  byPackId: Map<string, SourceRow[]>;
  nativeRows: SourceRow[];
};
type RenderChunk = { fileName: string; modules?: Record<string, unknown> };

function createPackState(rows: PluginOptions["rows"]): PackState {
  const bySource = new Map<string, SourceRow[]>();
  const byPackId = new Map<string, SourceRow[]>();
  for (const [output, row] of rows) {
    if (!row.source.endsWith(".ts") || !row.packId) continue;
    const sourceRows = bySource.get(row.source) ?? [];
    sourceRows.push({ ...row, output });
    bySource.set(row.source, sourceRows);
    byPackId.set(row.packId, sourceRows);
  }
  return { bySource, byPackId, nativeRows: [] };
}

function sourceForId(
  id: string,
  root: string,
  aliasSources: ReadonlyMap<string, string>,
): string | null {
  const clean = id.split("?")[0];
  const alias = aliasSources.get(resolve(clean));
  if (alias) return alias;
  const source = relative(root, clean).split(sep).join("/");
  return /^src\/(?:[\w.-]+\/)*[\w.-]+\.tsx?$/.test(source) ? source : null;
}

function packIdForSource(
  source: string,
  root: string,
  aliases: ReadonlyMap<string, string>,
): string {
  const generated = [...aliases].find(([, canonical]) => canonical === source)?.[0];
  const path = generated ? relative(root, generated).split(sep).join("/") : source;
  return path.replace(/\.tsx?$/, "");
}

type GraphVisit = {
  context: GraphContext;
  id: string;
  mod: string;
  seen: Set<string>;
  consumers: Map<string, Set<string>>;
  root: string;
  aliases: ReadonlyMap<string, string>;
};

function visitGraph(visit: GraphVisit): void {
  const { context, id, mod, seen, consumers, root, aliases } = visit;
  if (seen.has(id)) return;
  seen.add(id);
  const info = context.getModuleInfo(id);
  if (!info || info.isExternal) return;
  const source = sourceForId(id, root, aliases);
  if (source) {
    const mods = consumers.get(source) ?? new Set<string>();
    mods.add(mod);
    consumers.set(source, mods);
  }
  for (const child of [...info.importedIds, ...info.dynamicallyImportedIds])
    visitGraph({ ...visit, id: child });
}

function hasOutputForMod(sourceRows: SourceRow[] | undefined, mod: string): boolean {
  return sourceRows?.some((row) => row.output.split("/")[1] === mod) ?? false;
}

function nativeOutputPath(
  source: string,
  mod: string,
  owners: Map<string, SourceRow>,
  outputs: Map<string, SourceRow>,
): string {
  const output = `mods/${mod}/${source.slice("src/".length).replace(/\.tsx?$/, ".js")}`;
  const collision = owners.get(output.toLowerCase());
  if ((collision && collision.source !== source) || outputs.has(output))
    throw new Error(`${source}: native module output collision at ${output}`);
  return output;
}

function addNativeOutputs(context: GraphContext, options: PluginOptions, state: PackState): void {
  if (!options.entries?.length) return;
  const consumers = new Map<string, Set<string>>();
  for (const entry of options.entries) {
    const mod = entry.output.split("/")[1];
    visitGraph({
      context,
      id: resolve(options.root, entry.source),
      mod,
      seen: new Set(),
      consumers,
      root: options.root,
      aliases: options.aliasSources ?? new Map(),
    });
  }
  const owners = new Map(
    [...state.bySource.values()].flatMap((sourceRows) =>
      sourceRows.map((row) => [row.output.toLowerCase(), row] as const),
    ),
  );
  const outputs = new Map<string, SourceRow>();
  for (const [source, mods] of consumers)
    for (const mod of mods) {
      if (hasOutputForMod(state.bySource.get(source), mod)) continue;
      const output = nativeOutputPath(source, mod, owners, outputs);
      outputs.set(output, {
        source,
        output,
        packId: packIdForSource(source, options.root, options.aliasSources ?? new Map()),
      });
    }
  state.nativeRows = [...outputs.values()];
  for (const row of state.nativeRows) {
    const sourceRows = state.bySource.get(row.source) ?? [];
    sourceRows.push(row);
    state.bySource.set(row.source, sourceRows);
    owners.set(row.output.toLowerCase(), row);
    if (row.packId) state.byPackId.set(row.packId, sourceRows);
  }
}

function resolveGeneratedAlias(
  source: string,
  importer: string | undefined,
  root: string,
  aliases: ReadonlyMap<string, string>,
): string | null {
  if (!importer || !source.startsWith(".")) return null;
  const target = resolve(dirname(importer), source).replace(/\.js$/, ".ts");
  for (const [alias, canonical] of aliases) if (resolve(root, canonical) === target) return alias;
  return null;
}

function writeNativeInventory(
  inventoryPath: string | undefined,
  identityPrefix: string,
  bundle: Record<string, unknown>,
  state: PackState,
  sourceResolver: (id: string) => string | null,
): void {
  if (!inventoryPath) return;
  const standalone = new Map<string, string>();
  for (const output of Object.values(bundle)) {
    if (!output || typeof output !== "object" || (output as OutputChunk).type !== "chunk") continue;
    const chunk = output as OutputChunk;
    const packId = chunk.fileName.replace(/\.js$/, "");
    const sources = [...new Set(Object.keys(chunk.modules).map(sourceResolver).filter(Boolean))];
    if (sources.length === 1 && state.nativeRows.some((row) => row.source === sources[0]))
      standalone.set(sources[0] as string, packId);
  }
  const rows = state.nativeRows
    .filter((row) => standalone.has(row.source))
    .map((row) => ({ ...row, packId: standalone.get(row.source) }));
  mkdirSync(dirname(inventoryPath), { recursive: true });
  writeFileSync(inventoryPath, `${JSON.stringify({ prefix: identityPrefix, rows }, null, 2)}\n`);
}

function importReplacement({
  item,
  code,
  sourceRows,
  source,
  root,
  chunk,
  state,
}: {
  item: ImportNode;
  code: string;
  sourceRows: SourceRow[];
  source: string;
  root: string;
  chunk: RenderChunk;
  state: PackState;
}): { start: number; end: number; value: string } | null {
  if (
    typeof item.value !== "string" ||
    typeof item.start !== "number" ||
    typeof item.end !== "number"
  )
    return null;
  const byChunkPath = new Map(
    [...state.byPackId].flatMap(([id, candidateRows]) => [
      [`${id}.js`, candidateRows] as const,
      [posix.join(posix.dirname(chunk.fileName), `${id}.js`), candidateRows] as const,
    ]),
  );
  for (const [targetSource, candidateRows] of state.bySource) {
    const emitted = targetSource.replace(/\.tsx?$/, ".js");
    byChunkPath.set(emitted, candidateRows);
    if (emitted.startsWith("src/")) byChunkPath.set(emitted.slice(4), candidateRows);
  }
  const replacement = outputSpecifier(sourceRows, root, source, item.value, {
    bySource: state.bySource,
    byChunkPath,
    chunkFile: chunk.fileName,
  });
  if (!replacement || replacement === item.value) return null;
  return {
    start: item.start,
    end: item.end,
    value: `${code[item.start]}${replacement}${code[item.end - 1]}`,
  };
}

function rewriteChunk(
  code: string,
  chunk: RenderChunk,
  root: string,
  state: PackState,
  sourceResolver: (id: string) => string | null,
): string | null {
  const packId = chunk.fileName.split("/").at(-1)?.replace(/\.js$/, "");
  const moduleSource = Object.keys(chunk.modules ?? {})
    .map(sourceResolver)
    .find((source) => source && state.bySource.has(source));
  const sourceRows =
    (moduleSource && state.bySource.get(moduleSource)) || state.byPackId.get(packId ?? "");
  if (!sourceRows) return null;
  const source = moduleSource ?? sourceRows[0].source;
  const replacements = importSources(parse(code, { sourceType: "module" }))
    .map((item) => importReplacement({ item, code, sourceRows, source, root, chunk, state }))
    .filter((item): item is NonNullable<typeof item> => item !== null);
  if (!replacements.length) return null;
  let output = code;
  for (const item of [...replacements].reverse())
    output = `${output.slice(0, item.start)}${item.value}${output.slice(item.end)}`;
  return output;
}

export function packModLocalImportsPlugin(options: PluginOptions) {
  const state = createPackState(options.rows);
  const sourceResolver = (id: string): string | null =>
    sourceForId(id, options.root, options.aliasSources ?? new Map());

  return {
    name: "herdr-mod-local-imports",
    resolveId(source: string, importer?: string): string | null {
      return resolveGeneratedAlias(
        source,
        importer,
        options.root,
        options.aliasSources ?? new Map(),
      );
    },
    buildStart(): void {
      if (options.inventoryPath) rmSync(options.inventoryPath, { force: true });
    },
    buildEnd(this: GraphContext): void {
      addNativeOutputs(this, options, state);
    },
    generateBundle(_options: unknown, bundle: Record<string, unknown>): void {
      writeNativeInventory(
        options.inventoryPath,
        options.identityPrefix ?? "orca",
        bundle,
        state,
        sourceResolver,
      );
    },
    renderChunk(code: string, chunk: RenderChunk): string | null {
      return rewriteChunk(code, chunk, options.root, state, sourceResolver);
    },
  };
}
