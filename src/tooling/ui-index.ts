import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Component, Indexed, Mod, Page, SharedHelper } from "../../types/herdr/ui-tooling";

export const SCHEMA_VERSION = 1;

const UI_ID_SOURCE = "src/config/definitions/ui-ids";
const UI_ID_DIRECTORY = fileURLToPath(new URL("../config/definitions/ui-ids/", import.meta.url));
const UI_ID_CONSTANT = /export const ([A-Z][A-Z0-9_]*) =\s*"([^"]*)";/g;
const UI_ID_REFERENCE =
  /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*__[A-Z0-9]+(?:_[A-Z0-9]+)*_ID(?:_PREFIX)?\b/g;

export interface UiIdDeclaration {
  name: string;
  value: string;
  file: string;
  line: number;
  prefix: boolean;
}

let uiIdDeclarations: Map<string, UiIdDeclaration> | undefined;

function loadUiIdDeclarations(): Map<string, UiIdDeclaration> {
  uiIdDeclarations ??= new Map(
    readdirSync(UI_ID_DIRECTORY)
      .filter((file) => file.endsWith(".ts"))
      .flatMap((file) => {
        const source = readFileSync(join(UI_ID_DIRECTORY, file), "utf8");
        return [...source.matchAll(UI_ID_CONSTANT)].map((match): [string, UiIdDeclaration] => [
          match[1],
          {
            name: match[1],
            value: match[2],
            file: `${UI_ID_SOURCE}/${file}`,
            line: source.slice(0, match.index).split("\n").length,
            prefix: match[1].endsWith("_ID_PREFIX"),
          },
        ]);
      }),
  );
  return uiIdDeclarations;
}

function uiIdDeclarationList(): UiIdDeclaration[] {
  return [...loadUiIdDeclarations().values()];
}

function declaredUiIds(body: string, file: string): string[] {
  if (file.startsWith("src/config/")) return [];
  const values = new Set(uiIdDeclarationList().map((declaration) => declaration.value));
  return [...body.matchAll(STRING_LITERAL)]
    .map((m) => m[2])
    .filter((text) => values.has(text) && !text.endsWith("-"));
}

function uiIdValueOf(name: string): string | undefined {
  return loadUiIdDeclarations().get(name)?.value;
}

export function uiIdNames(value: string): string[] {
  return uiIdDeclarationList()
    .filter((declaration) => declaration.value === value)
    .map((declaration) => declaration.name);
}

export function staticUiId(value: string): UiIdDeclaration | undefined {
  return uiIdDeclarationList().find(
    (declaration) => !declaration.prefix && declaration.value === value,
  );
}

function dynamicUiIdPrefix(term: string): UiIdDeclaration | undefined {
  return uiIdDeclarationList()
    .filter(
      (declaration) =>
        declaration.prefix &&
        term.length > declaration.value.length &&
        term.startsWith(declaration.value),
    )
    .sort((a, b) => b.value.length - a.value.length)[0];
}

function resolveUiIdReferences(body: string): string {
  return body
    .replace(
      /\$\{\s*([A-Z][A-Z0-9_]*_ID_PREFIX)\s*\}/g,
      (match, name: string) => uiIdValueOf(name) ?? match,
    )
    .replace(UI_ID_REFERENCE, (name) => {
      const value = uiIdValueOf(name);
      return value === undefined ? name : `"${value}"`;
    });
}
const SKIP_FILE = /\.test\.(?:js|mjs|ts|mts)$|\.loader\.(?:js|mjs|ts|mts)$|\.json$/;

const DECL =
  /^(export\s+)?(?:(?:default|async)\s+)*(function|class|const|let|var)\s+([A-Za-z_$][\w$]*)?/;
const METHOD = /^  (?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\(/;
const UI_CALL =
  /\b(?:div|h_flex|v_flex|svg|image|Button|IconButton|Input|InputState|TextareaState|Table|List|Link|Scrollbar)\s*\(/;
const CLICK = /\.on_click\s*\(/;

export const SHARED_CONTROLS = [
  "IconButton",
  "DialogButton",
  "ToggleSwitch",
  "SettingsToggleSwitch",
];

export const SHARED_CONTROL_FILES = new Set([
  "src/primitives/icon-button.ts",
  "src/primitives/dialog-button.ts",
  "src/primitives/toggle-switch.ts",
  "src/primitives/settings-toggle-switch.ts",
]);
function sharedControlRoles(body: string): string[] {
  if (!CONTROL_CALL.test(body)) return [];
  return /(?<!function\s+)\b(?:Settings)?ToggleSwitch\s*\(/.test(body) ? ["switch"] : ["button"];
}

const CONTROL_CALL = new RegExp(`(?<!function\\s+)\\b(?:${SHARED_CONTROLS.join("|")})\\s*\\(`);

const CONTROL_LITERALS = new RegExp(
  `(?<!function\\s+)\\b(?:${SHARED_CONTROLS.join("|")})\\s*\\(\\s*(["'\`])([^"'\`]+)\\1(?:\\s*,\\s*(["'\`])([^"'\`]+)\\3)?`,
  "g",
);
const ICON_TOOLTIP = /\btooltip:\s*(["'`])([^"'`]+)\1/g;
const QUOTED = (name: string) => new RegExp(`\\.${name}\\(\\s*["'\`]([^"'\`]+)["'\`]`, "g");
const CALL_START = (name: string) => new RegExp(`\\.${name}\\(`, "g");
const STRING_LITERAL = /(["'`])([^"'`\n]+)\1/g;
function callArguments(body: string, name: string): string[] {
  return [...body.matchAll(CALL_START(name))].map((start) => {
    let depth = 1;
    let end = start.index + start[0].length;
    for (; end < body.length && depth > 0; end++) {
      if (body[end] === "(") depth++;
      if (body[end] === ")") depth--;
    }
    return body.slice(start.index + start[0].length, end - 1);
  });
}
const attr = (body: string, name: string): string[] =>
  name === "id"
    ? callArguments(body, name)
        .flatMap((args) => [...args.matchAll(STRING_LITERAL)].map((m) => m[2].trim()))
        .filter(Boolean)
    : [...body.matchAll(QUOTED(name))].map((m) => m[1].trim()).filter(Boolean);
const iconButtonIds = (body: string): string[] =>
  [...body.matchAll(CONTROL_LITERALS)].map((m) => m[2].trim());
const iconButtonLabels = (body: string): string[] =>
  [...body.matchAll(CONTROL_LITERALS)]
    .map((m) => m[4]?.trim())
    .filter((text): text is string => Boolean(text && !text.includes("${")));

const controlLabelFor = (body: string): Record<string, string> =>
  Object.fromEntries(
    [...body.matchAll(CONTROL_LITERALS)].map((m) => [
      m[2].trim(),
      m[4] && !m[4].includes("${") ? m[4].trim() : "",
    ]),
  );
const iconButtonTooltips = (body: string): string[] =>
  [...body.matchAll(ICON_TOOLTIP)].map((m) => m[2].trim()).filter((text) => !text.includes("${"));
const unique = <T>(values: T[]): T[] => [...new Set(values)];

export const normalize = (text: string): string =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

interface Decl {
  sort: string;
  name: string;
  exported: boolean;
}

function readDirFiles(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${prefix}${entry.name}`;
      if (entry.isDirectory()) return readDirFiles(join(dir, entry.name), `${file}/`);
      return entry.isFile() &&
        /\.(?:js|mjs|ts|mts)$/.test(entry.name) &&
        !SKIP_FILE.test(entry.name)
        ? [file]
        : [];
    })
    .sort();
}

function readTestFiles(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const file = `${prefix}${entry.name}`;
      if (entry.isDirectory()) return readTestFiles(join(dir, entry.name), `${file}/`);
      return entry.isFile() && /\.test\.(?:js|mjs|ts|mts)$/.test(entry.name) ? [file] : [];
    })
    .sort();
}

function declarationAt(lines: string[], index: number): Decl | null {
  const match = DECL.exec(lines[index]);
  if (!match || !match[3]) return null;
  const exported = Boolean(match[1]);
  return { sort: match[2], name: match[3], exported };
}

function endOfBlock(lines: string[], start: number, stopAtColumnZero: boolean): number {
  for (let at = start + 1; at < lines.length; at++) {
    if (stopAtColumnZero ? lines[at] === "}" : DECL.test(lines[at])) return at;
  }
  return lines.length;
}

function kindOf(body: string): string {
  if (CLICK.test(body) || CONTROL_CALL.test(body)) return "control";
  if (UI_CALL.test(body)) return "view";
  if (/=>|\bfunction\b/.test(body)) return "logic";
  return "data";
}

interface ComponentParts {
  mod: string;
  file: string;
  fileName: string;
  lines: string[];
  start: number;
  end: number;
  name: string;
  label: string;
  exported: boolean;
}

function component(parts: ComponentParts): Component {
  const bodyLines = parts.lines.slice(parts.start, parts.end);
  const body = resolveUiIdReferences(bodyLines.join("\n"));
  return {
    id: `${parts.mod}:${parts.fileName}:${parts.label}`,
    name: parts.name,
    label: parts.label,
    mod: parts.mod,
    file: parts.file,
    line: parts.start + 1,
    exported: parts.exported,
    kind: kindOf(body),
    description: "",
    ids: unique([...attr(body, "id"), ...declaredUiIds(body, parts.file), ...iconButtonIds(body)]),
    roles: unique([...attr(body, "role"), ...sharedControlRoles(body)]),
    labels: unique([...attr(body, "accessibility_label"), ...iconButtonLabels(body)]),
    labelFor: controlLabelFor(body),
    controlIds: unique(iconButtonIds(body)),
    tooltips: unique([
      ...attr(body, "tooltip"),
      ...(CONTROL_CALL.test(body) ? iconButtonTooltips(body) : []),
    ]),
    texts: unique([...attr(body, "child"), ...attr(body, "placeholder")])
      .filter((text) => !text.includes("${"))
      .slice(0, 12),
    lines: parts.end - parts.start,
  };
}

interface ClassMeta {
  mod: string;
  file: string;
  fileName: string;
  className: string;
}

function classMembers(
  lines: string[],
  meta: ClassMeta,
  start: number,
  end: number,
  out: Component[],
): number {
  const methods: { index: number; name: string }[] = [];
  for (let at = start + 1; at < end; at++) {
    const match = METHOD.exec(lines[at]);
    if (
      match &&
      match[1] !== "if" &&
      match[1] !== "for" &&
      match[1] !== "while" &&
      match[1] !== "switch"
    ) {
      methods.push({ index: at, name: match[1] });
    }
  }
  for (let i = 0; i < methods.length; i++) {
    const member = methods[i];
    out.push(
      component({
        ...meta,
        lines,
        start: member.index,
        end: i + 1 < methods.length ? methods[i + 1].index : end,
        name: `${meta.className}.${member.name}`,
        label: `${meta.className}.${member.name}`,
        exported: false,
      }),
    );
  }
  return methods.length;
}

export function parseComponents(source: string, mod: string, file: string): Component[] {
  const lines = source.split(/\r?\n/);
  const out: Component[] = [];
  for (let at = 0; at < lines.length; at++) {
    const decl = declarationAt(lines, at);
    if (!decl) continue;
    const end = decl.sort === "class" ? endOfBlock(lines, at, true) : endOfBlock(lines, at, false);
    if (decl.sort === "class") {
      const members = classMembers(
        lines,
        { mod, file, fileName: basename(file), className: decl.name },
        at,
        end,
        out,
      );
      out.push({
        id: `${mod}:${basename(file)}:${decl.name}`,
        name: decl.name,
        label: decl.name,
        mod,
        file,
        line: at + 1,
        exported: decl.exported,
        kind: "class",
        description: "",
        ids: [],
        roles: [],
        labels: [],
        tooltips: [],
        texts: [],
        members,
        lines: end - at,
        labelFor: {},
        controlIds: [],
      });
    } else {
      out.push(
        component({
          mod,
          file,
          fileName: basename(file),
          lines,
          start: at,
          end,
          name: decl.name,
          label: decl.name,
          exported: decl.exported,
        }),
      );
    }
    at = end - 1;
  }
  return out;
}

function attachMods(root: string, inPlace: InPlaceEntry[]): Record<string, Mod> {
  const mods: Record<string, Mod> = {};
  for (const entry of inPlace) {
    mods[entry.mod] = {
      name: entry.mod,
      description: entry.description ?? "",
      searchTerms: entry.searchTerms,
      area: entry.area,
      files: entry.files ?? [],
      tests: entry.tests ?? [],
      pageNodes: entry.pageNodes ?? [],
      componentCount: entry.componentCount ?? 0,
      shared: entry.shared,
      next: entry.next,
    };
  }
  const dir = join(root, "mods");
  if (!existsSync(dir)) return mods;
  for (const name of readdirSync(dir)) {
    if (!existsSync(join(dir, name, "mod.json"))) continue;
    mods[name] ??= {
      name,
      description: "",
      files: [],
      tests: [],
      pageNodes: [],
      componentCount: 0,
    };
  }
  return mods;
}

interface LayoutNode {
  type: string;
  id?: string;
  content?: { mod?: string; props?: unknown };
  stack?: string;
  children?: LayoutNode[];
}

function pushPage(out: Page[], layout: string, stack: string | null, node: LayoutNode): void {
  const content = node.content;
  let mod: string | null = null;
  if (content && content.mod !== undefined) mod = content.mod;
  if (mod || node.type === "block") {
    let props: unknown = null;
    if (content) {
      if (content.props !== undefined) props = content.props;
    }
    out.push({ layout, node: node.id ? node.id : "", stack, mod, props });
  }
}

function walkLayout(
  node: LayoutNode | null,
  stack: string | null,
  layout: string,
  out: Page[],
): void {
  if (!node || typeof node !== "object") return;
  const type = node.type;
  const inner = type === "stack" ? (node.id ?? stack) : stack;
  pushPage(out, layout, inner, node);
  const children = node.children ? node.children : [];
  for (let i = 0; i < children.length; i++) walkLayout(children[i], inner, layout, out);
}

function readPages(root: string): Page[] {
  const dir = join(root, "layouts");
  if (!existsSync(dir)) return [];
  const pages: Page[] = [];
  for (const name of readdirSync(dir)
    .filter((n) => n.endsWith(".json"))
    .sort()) {
    let layout: unknown;
    try {
      layout = JSON.parse(readFileSync(join(dir, name), "utf8"));
    } catch {
      continue;
    }
    const out: Page[] = [];
    walkLayout(layout as LayoutNode, null, name.replace(/\.json$/, ""), out);
    pages.push(...out);
  }
  return pages;
}

interface FeatureMapEntry {
  manifest?: {
    mod?: string;
    source?: string;
    files?: string[];
    area?: string;
    description?: string;
    tests?: string[];
  };
  area?: string;
  description?: string;
}

interface InPlaceEntry {
  mod: string;
  name: string;
  description?: string;
  searchTerms?: string[];
  area?: string;
  files?: string[];
  tests?: string[];
  pageNodes?: string[];
  componentCount?: number;
  shared?: string[];
  next?: string[];
}

async function readReadingMap(
  root: string,
): Promise<{ features: FeatureMapEntry[]; inPlace: InPlaceEntry[] }> {
  const file = join(root, "orca-ui", "app.mjs");
  if (!existsSync(file)) return { features: [], inPlace: [] };
  const map = await import(pathToFileURL(file).href);
  return { features: map.features ?? [], inPlace: map.inPlace ?? [] };
}

function sharedHelpers(root: string): SharedHelper[] {
  const file = join(root, "orca-ui", "shared", "manifest.json");
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, "utf8")).files ?? [];
}

function deliveredFiles(root: string, prefix: string, declared: string[] | null): string[] {
  if (declared) return declared.map((file) => `${prefix}/${file}`);
  if (!existsSync(join(root, prefix))) return [];
  return readDirFiles(join(root, prefix)).map((file) => `${prefix}/${file}`);
}

interface SourceLocation {
  files: string[];
}

function generatedOutputs(root: string): Set<string> {
  const outputs = new Set<string>();
  const buildEntries = join(root, "src", "build-entries.json");
  if (existsSync(buildEntries)) {
    const manifest = JSON.parse(readFileSync(buildEntries, "utf8"));
    for (const entry of manifest.entries ?? [])
      if (typeof entry.output === "string") outputs.add(entry.output);
  }
  const shared = join(root, "orca-ui", "shared", "manifest.json");
  if (existsSync(shared)) {
    const manifest = JSON.parse(readFileSync(shared, "utf8"));
    for (const entry of manifest.files ?? [])
      for (const output of entry.outputs ?? []) if (typeof output === "string") outputs.add(output);
  }
  return outputs;
}

interface BuildEntry {
  mod: string;
  source: string;
  output: string;
}

function readBuildEntries(root: string): BuildEntry[] {
  const file = join(root, "src", "build-entries.json");
  if (!existsSync(file)) return [];
  return (JSON.parse(readFileSync(file, "utf8")).entries ?? [])
    .filter(
      (entry: { source?: unknown; output?: unknown }) =>
        typeof entry.source === "string" &&
        typeof entry.output === "string" &&
        entry.output.startsWith("mods/"),
    )
    .map((entry: { source: string; output: string }) => ({
      mod: entry.output.split("/")[1],
      source: entry.source,
      output: entry.output,
    }));
}

function buildEntrySources(root: string, mod: string): string[] {
  return readBuildEntries(root)
    .filter((entry) => entry.output.startsWith(`mods/${mod}/`))
    .map((entry) => entry.source);
}

function sourceLocation(
  root: string,
  mod: string,
  feature: FeatureMapEntry | undefined,
  generated: Set<string>,
): SourceLocation {
  const typedSources = buildEntrySources(root, mod);
  const deliveredDir = `mods/${mod}`;
  if (feature) {
    const prefix = feature.manifest?.source ?? deliveredDir;
    const featureFiles =
      feature.manifest?.files?.filter((file) => /\.(?:js|mjs|ts|mts)$/.test(file)) ??
      readDirFiles(join(root, prefix));
    return {
      files: [...featureFiles.map((file) => `${prefix}/${file}`), ...typedSources],
    };
  }
  return {
    files: [
      ...typedSources,
      ...deliveredFiles(root, deliveredDir, null).filter((file) => !generated.has(file)),
    ],
  };
}

function sourceTreeComponents(root: string, indexed: Set<string>): Component[] {
  const out: Component[] = [];
  for (const dir of ["src/components", "src/primitives", "src/composables"]) {
    for (const name of readDirFiles(join(root, dir))) {
      const file = `${dir}/${name}`;
      if (!file.endsWith(".ts") || file.endsWith(".test.ts") || indexed.has(file)) continue;
      out.push(
        ...parseComponents(
          readFileSync(join(root, file), "utf8"),
          file.split("/").slice(1, -1).join("/"),
          file,
        ),
      );
    }
  }
  return out;
}

const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bvi\.(?:mock|doMock|importActual|importMock)\(\s*)["'](\.{1,2}\/[^"']+)["']/g;

function importedTests(root: string, files: string[]): string[] {
  const wanted = new Set(files.map((file) => file.replace(/\.(?:js|mjs|ts|mts)$/, "")));
  return readTestFiles(join(root, "test"), "test/").filter((test) =>
    [...readFileSync(join(root, test), "utf8").matchAll(IMPORT_SPECIFIER)].some(([, spec]) =>
      wanted.has(join(dirname(test), spec).replace(/\.(?:js|mjs|ts|mts)$/, "")),
    ),
  );
}

export function relatedTests(root: string, file: string | undefined, needles: string[]): string[] {
  const importers = file ? importedTests(root, [file]) : [];
  const mentions = readTestFiles(join(root, "test"), "test/").filter((test) => {
    const text = readFileSync(join(root, test), "utf8");
    return needles.some((needle) => text.includes(needle));
  });
  return [...new Set([...importers, ...mentions])];
}

export interface DeclarationLink {
  mod: string;
  output: string;
  basis: "import" | "manifest";
  entry?: string;
  via: string[];
}

export interface LinkedIndex extends Indexed {
  consumers: Record<string, DeclarationLink[]>;
}

function importedSources(root: string, file: string): string[] {
  return [...readFileSync(join(root, file), "utf8").matchAll(IMPORT_SPECIFIER)]
    .map(([, specifier]) => join(dirname(file), specifier).replace(/\.js$/, ".ts"))
    .filter((target) => existsSync(join(root, target)));
}

function chainTo(parents: Map<string, string | null>, file: string): string[] {
  const chain = [file];
  for (let parent = parents.get(file); parent; parent = parents.get(parent)) chain.unshift(parent);
  return chain;
}

function declarationLinks(
  root: string,
  entries: BuildEntry[],
  helpers: SharedHelper[],
): Record<string, DeclarationLink[]> {
  const cache = new Map<string, string[]>();
  const importsOf = (file: string): string[] => {
    const cached = cache.get(file);
    if (cached) return cached;
    const imports = importedSources(root, file);
    cache.set(file, imports);
    return imports;
  };
  const links: Record<string, DeclarationLink[]> = {};
  const add = (file: string, link: DeclarationLink): void => {
    (links[file] ??= []).push(link);
  };
  for (const entry of entries) {
    if (!existsSync(join(root, entry.source))) continue;
    const parents = new Map<string, string | null>([[entry.source, null]]);
    for (const file of parents.keys()) {
      for (const next of importsOf(file)) if (!parents.has(next)) parents.set(next, file);
    }
    for (const file of parents.keys()) {
      add(file, {
        mod: entry.mod,
        output: entry.output,
        basis: "import",
        entry: entry.source,
        via: chainTo(parents, file),
      });
    }
  }
  for (const helper of helpers) {
    for (const output of helper.outputs) {
      const mod = output.split("/")[1];
      if (!(links[helper.source] ?? []).some((link) => link.mod === mod))
        add(helper.source, { mod, output, basis: "manifest", via: [] });
    }
  }
  return links;
}

export function consumerLink(
  index: LinkedIndex,
  file: string,
  mod: string,
): DeclarationLink | undefined {
  return index.consumers[file]?.find((link) => link.mod === mod);
}

function modTests({
  root,
  name,
  feature,
  files,
  inPlace,
  helpers,
}: {
  root: string;
  name: string;
  feature: FeatureMapEntry | undefined;
  files: string[];
  inPlace: string[];
  helpers: SharedHelper[];
}): string[] {
  const prefix = feature?.manifest?.source ?? `mods/${name}`;
  const declared = feature
    ? (feature.manifest?.tests
        ?.filter((file) => /\.test\.(?:js|mjs|ts|mts)$/.test(file))
        .map((file) => `${prefix}/${file}`) ?? [])
    : inPlace;
  const sharedSources = helpers.flatMap((helper) =>
    helper.outputs.some((output) => output.startsWith(`mods/${name}/`)) ? [helper.source] : [],
  );
  return [...new Set([...declared, ...importedTests(root, [...files, ...sharedSources])])].filter(
    (path) => existsSync(join(root, path)),
  );
}

function attachFiles({
  root,
  mods,
  components,
  featureMods,
  helpers,
}: {
  root: string;
  mods: Record<string, Mod>;
  components: Component[];
  featureMods: Map<string, FeatureMapEntry>;
  helpers: SharedHelper[];
}): void {
  const generated = generatedOutputs(root);
  for (const [name, mod] of Object.entries(mods)) {
    if (name === "shared") continue;
    const feature = featureMods.get(name);
    const { files } = sourceLocation(root, name, feature, generated);
    mod.files = files;
    mod.tests = modTests({ root, name, feature, files, inPlace: mod.tests ?? [], helpers });
    if (!mod.tests.length) mod.tests = mod.files.filter((file) => /\.test\./.test(file));
    mod.componentCount = components.filter((item) => item.mod === name).length;
  }
}

function sharedComponents(root: string, helpers: SharedHelper[]): Component[] {
  const out: Component[] = [];
  for (const row of helpers) {
    const file = row.source;
    out.push(...parseComponents(readFileSync(join(root, file), "utf8"), "shared", file));
  }
  return out;
}

export async function buildIndex(root: string): Promise<LinkedIndex> {
  const { features, inPlace } = await readReadingMap(root);
  const featureMods = new Map<string, FeatureMapEntry>();
  for (const feature of features) {
    if (feature.manifest?.mod) featureMods.set(feature.manifest.mod, feature);
  }
  const mods = attachMods(root, inPlace);
  for (const [name, feature] of featureMods) {
    const current = mods[name] ?? {
      name,
      description: "",
      files: [],
      tests: [],
      pageNodes: [],
      componentCount: 0,
    };
    mods[name] = {
      ...current,
      area: feature.area ?? current.area,
      description: current.description || feature.description || "",
    };
  }
  const helpers = sharedHelpers(root);
  const components = readModComponents(root, mods, featureMods, helpers);
  const shared = sharedComponents(root, helpers);
  components.push(...shared);
  const generated = generatedOutputs(root);
  const indexed = new Set([
    ...Object.keys(mods).flatMap(
      (name) => sourceLocation(root, name, featureMods.get(name), generated).files,
    ),
    ...helpers.map((row) => row.source),
  ]);
  components.push(...sourceTreeComponents(root, indexed));
  mods.shared = {
    name: "shared",
    area: "shared",
    description:
      "Helpers copied into mods by src/tooling/build-orca-ui.ts; edit these files, never a copy.",
    files: [...new Set(shared.map((item) => item.file))],
    tests: [],
    pageNodes: [],
    componentCount: 0,
  };
  const pages = readPages(root);
  for (const [name, mod] of Object.entries(mods)) {
    mod.pageNodes = pages.filter((page) => page.mod === name).map((page) => page.node);
  }
  attachFiles({ root, mods, components, featureMods, helpers });
  return {
    schemaVersion: SCHEMA_VERSION,
    root,
    mods,
    components,
    ids: collectIds(components),
    pages,
    shared: helpers,
    consumers: declarationLinks(root, readBuildEntries(root), helpers),
  };
}

function readModComponents(
  root: string,
  mods: Record<string, Mod>,
  featureMods: Map<string, FeatureMapEntry>,
  helpers: SharedHelper[],
): Component[] {
  const out: Component[] = [];
  const sharedOutputs = new Set(helpers.flatMap((row) => row.outputs));
  const generated = generatedOutputs(root);
  for (const name of Object.keys(mods).sort()) {
    const { files } = sourceLocation(root, name, featureMods.get(name), generated);
    for (const path of files) {
      if (sharedOutputs.has(path)) continue;
      out.push(...parseComponents(readFileSync(join(root, path), "utf8"), name, path));
    }
  }
  return out;
}

interface IdEntry {
  id: string;
  mod: string;
  file: string;
  line: number;
  component: string;
  label: string;
  role: string;
}

function idRole(item: Component, id: string): string {
  if (item.controlIds?.includes(id)) return item.roles.includes("switch") ? "switch" : "button";
  return (item.ids.length === 1 ? item.roles[0] : undefined) ?? "";
}

function collectIds(components: Component[]): Record<string, IdEntry> {
  const ids: Record<string, IdEntry> = {};
  for (const item of components) {
    for (const id of item.ids) {
      ids[id] ??= {
        id,
        mod: item.mod,
        file: item.file,
        line: item.line,
        component: item.name,
        label: item.labelFor?.[id] ?? (item.ids.length === 1 ? item.labels[0] : undefined) ?? "",
        role: idRole(item, id),
      };
    }
  }
  return ids;
}

export function searchIndex(
  index: Indexed,
  term: string,
  limit = 20,
): Array<{
  type: string;
  mod?: string;
  name?: string;
  file?: string;
  line?: number;
  description?: string;
  score?: number;
}> {
  const query = normalize(term);
  if (!query) return [];
  const hits: Array<{
    type: string;
    mod?: string;
    name?: string;
    file?: string;
    line?: number;
    description?: string;
    score?: number;
  }> = [];
  for (const [name, mod] of Object.entries(index.mods)) {
    const score = modSearchScore(mod, query);
    if (score === null) continue;
    hits.push({
      type: "mod",
      mod: name,
      name,
      description: mod.description ?? "",
      file: canonicalModSource(mod) ?? `mods/${name}`,
      line: 0,
      score,
    });
  }
  for (const item of index.components) {
    const score = componentScore(item, query);
    if (score) hits.push({ type: "component", ...item, score });
  }
  const canonicalFirst = (hit: { file?: string }): number => (hit.file?.startsWith("src/") ? 0 : 1);
  return hits
    .sort(
      (a, b) =>
        b.score! - a.score! ||
        canonicalFirst(a) - canonicalFirst(b) ||
        a.name!.localeCompare(b.name!),
    )
    .slice(0, limit);
}

function canonicalModSource(mod: Mod): string | undefined {
  return (
    mod.files.find((file) => file.startsWith("src/") && /\/native-[^/]+\.tsx?$/.test(file)) ??
    mod.files.find((file) => file.startsWith("src/"))
  );
}

export function canonicalModEntry(
  root: string,
  mod: Mod,
): { source: string; output: string } | undefined {
  const source = canonicalModSource(mod);
  if (!source) return undefined;
  const file = join(root, "src", "build-entries.json");
  if (!existsSync(file)) return undefined;
  const entries = JSON.parse(readFileSync(file, "utf8")).entries ?? [];
  const entry = entries.find(
    (candidate: { source?: unknown; output?: unknown }) =>
      candidate.source === source &&
      typeof candidate.output === "string" &&
      candidate.output.startsWith(`mods/${mod.name}/`),
  );
  if (!entry || typeof entry.output !== "string") return undefined;
  return { source, output: entry.output };
}

function modSearchScore(mod: Mod, query: string): number | null {
  if (normalize(mod.name) === query) return 100;
  if (mod.searchTerms?.some((searchTerm) => normalize(searchTerm) === query)) return 95;
  if (normalize([mod.name, mod.description, mod.area].join(" ")).includes(query)) return 40;
  return null;
}

function componentScore(item: Component, query: string): number {
  const name = normalize(item.name);
  const labels = item.labels.map(normalize);
  const ids = item.ids.map(normalize);
  const tooltips = item.tooltips.map(normalize);
  const texts = item.texts.map(normalize);
  if (ids.includes(query)) return 100;
  if (labels.includes(query) || tooltips.includes(query)) return 90;
  if (texts.includes(query)) return 88;
  if (name === query) return 85;
  if (name.includes(query)) return 60;
  if (
    ids.some((id) => id.includes(query)) ||
    labels.some((label) => label.includes(query)) ||
    texts.some((text) => text.includes(query))
  )
    return 55;
  if (normalize(item.description).includes(query)) return 40;
  if (normalize(item.file).includes(query)) return 30;
  return 0;
}

type FoundEntity = {
  type: string;
  id?: string;
  label?: string;
  role?: string;
  mod?: string;
  name?: string;
  file?: string;
  line?: number;
  ids?: string[];
  labels?: string[];
  roles?: string[];
  description?: string;
  kind?: string;
  prefix?: UiIdDeclaration;
  identity?: string;
};

function componentEntity(item: Component): FoundEntity {
  return {
    type: "component",
    mod: item.mod,
    name: item.name,
    file: item.file,
    line: item.line,
    ids: item.ids,
    labels: item.labels,
    roles: item.roles,
    description: item.description,
    kind: item.kind,
  };
}

function templatedId(index: Indexed, query: string): IdEntry | undefined {
  const literalLength = (entry: IdEntry): number => entry.id.indexOf("${");
  return Object.values(index.ids)
    .filter(
      (entry) =>
        literalLength(entry) > 0 &&
        query.startsWith(normalize(entry.id.slice(0, literalLength(entry)))),
    )
    .sort((a, b) => literalLength(b) - literalLength(a))[0];
}

export function findEntity(index: Indexed, term: string): FoundEntity | null {
  const query = normalize(term);
  if (!query) return null;
  const id = Object.values(index.ids).find((entry) => normalize(entry.id) === query);
  if (id) return { type: "id", ...id };
  const templated = templatedId(index, query);
  const dynamic = dynamicUiIdPrefix(term);
  if (dynamic && (!templated || dynamic.value.length > templated.id.indexOf("${")))
    return {
      type: "dynamic-id",
      id: term,
      prefix: dynamic,
      identity: term.slice(dynamic.value.length),
    };
  if (templated) return { type: "id", ...templated };
  const exact = index.components.find((item) =>
    item.labels.some((label) => normalize(label) === query),
  );
  if (exact) return componentEntity(exact);
  const named = index.components.find((item) => normalize(item.name) === query);
  if (named) return componentEntity(named);
  const drawn = index.components.find((item) =>
    item.texts.some((text) => normalize(text) === query),
  );
  if (drawn) return componentEntity(drawn);
  return null;
}

export function textMap(index: Indexed): Map<string, Component[]> {
  const map = new Map<string, Component[]>();
  for (const item of index.components) {
    for (const text of [...item.labels, ...item.texts]) {
      const key = normalize(text);
      if (!key) continue;
      const items = map.get(key) ?? [];
      if (!items.includes(item)) items.push(item);
      map.set(key, items.slice(0, 3));
    }
  }
  return map;
}

export function outline(index: LinkedIndex, mod: string): Record<string, Component[]> {
  const byFile: Record<string, Component[]> = {};
  for (const item of index.components
    .filter((entry) => entry.mod === mod || consumerLink(index, entry.file, mod))
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) {
    (byFile[item.file] ??= []).push(item);
  }
  return byFile;
}

export function audit(index: Indexed): {
  interactive: number;
  missingIds: Array<{ mod: string; name: string; file: string; line: number; labels: string[] }>;
  missingLabels: Array<{ mod: string; name: string; file: string; line: number }>;
  duplicateIds: Array<{ id: string; first: string; second: string }>;
} {
  const interactive = index.components.filter(
    (item) =>
      item.kind === "control" &&
      !SHARED_CONTROLS.includes(item.name) &&
      !SHARED_CONTROL_FILES.has(item.file),
  );
  const bare = interactive.filter((item) => !item.ids.length);
  const seen = new Map<string, Component>();
  const duplicateIds: Array<{ id: string; first: string; second: string }> = [];
  for (const item of index.components) {
    for (const id of item.ids) {
      if (id.includes("${")) continue;
      const first = seen.get(id);
      if (first)
        duplicateIds.push({
          id,
          first: `${first.file}:${first.line}`,
          second: `${item.file}:${item.line}`,
        });
      else seen.set(id, item);
    }
  }
  return {
    interactive: interactive.length,
    missingIds: bare.map(({ mod, name, file, line, labels }) => ({
      mod,
      name,
      file,
      line,
      labels,
    })),
    missingLabels: interactive
      .filter((item) => !item.labels.length)
      .map(({ mod, name, file, line }) => ({ mod, name, file, line })),
    duplicateIds,
  };
}

export const relativeTo = (root: string, path: string): string =>
  relative(root, path).split(sep).join("/");
