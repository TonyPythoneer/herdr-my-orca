import { readCoreRole } from "@/settings/definitions/core-mod-roles";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOrThrow } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { APP_PREFIX } from "@/settings/definitions/app";
import { MAIN_LAYOUT, MAIN_LAYOUT_FILE_NAME } from "@/vite-plus/config/main-layout";
import {
  isGroupedEntry,
  loadSourceEntries,
  type BuildEntry,
} from "@/vite-plus/tasks/deploy/build-manifests";
import type { Component, Indexed, Mod, Page, SharedHelper } from "@/types/herdr/ui-tooling";
import { parseHerdr } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";

export const SCHEMA_VERSION = 1;

const UI_ID_SOURCE = "src/settings/definitions/ui-ids";
const UI_ID_DIRECTORY = fileURLToPath(
  new URL("../../../settings/definitions/ui-ids/", import.meta.url),
);
const UI_ID_CONSTANT = /export const ([A-Z][A-Z0-9_]*) =\s*"([^"]*)";/g;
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

let uiIdValuesCache: Set<string> | undefined;

function declaredUiIdValues(): Set<string> {
  uiIdValuesCache ??= new Set(uiIdDeclarationList().map((declaration) => declaration.value));
  return uiIdValuesCache;
}

function declaredUiIds(body: string, file: string): string[] {
  if (file.startsWith("src/settings/")) return [];
  const values = declaredUiIdValues();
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
      /\$\{\s*(?:[A-Za-z_$][\w$]*\.)?([A-Z][A-Z0-9_]*_ID_PREFIX)\s*\}/g,
      (match, name: string) => uiIdValueOf(name) ?? match,
    )
    .replace(
      /(?<![\w.])([A-Z][A-Z0-9_]*(?:_[A-Z0-9]+)*__[A-Z0-9]+(?:_[A-Z0-9]+)*_ID(?:_PREFIX)?)\b/g,
      (match, name: string) => {
        const value = uiIdValueOf(name);
        return value === undefined ? match : `"${value}"`;
      },
    )
    .replace(
      /\b[A-Za-z_$][\w$]*\.([A-Z][A-Z0-9_]*(?:_[A-Z0-9]+)*__[A-Z0-9]+(?:_[A-Z0-9]+)*_ID(?:_PREFIX)?)\b/g,
      (match, name: string) => {
        const value = uiIdValueOf(name);
        return value === undefined ? match : `"${value}"`;
      },
    );
}
const SKIP_FILE = /\.test\.(?:js|mjs|ts|tsx|mts)$|\.loader\.(?:js|mjs|ts|tsx|mts)$|\.json$/;

const DECL =
  /^(export\s+)?(?:(?:default|async)\s+)*(function|class|const|let|var)\s+([A-Za-z_$][\w$]*)?/;
const METHOD = /^  (?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\(/;
const UI_CALL =
  /\b(?:div|h_flex|v_flex|svg|image|Button|Input|InputState|TextareaState|Table|List|Link|Scrollbar)\s*\(/;
const COMPONENT_TAG = /<\s*[A-Z][A-Za-z0-9_$]*\b/;
const CLICK = /(?:\.on_click\s*\(|\bon_click\s*=)/;
const NATIVE_EVENT = /(?:\.on_([a-z][a-z0-9_]*)\s*\(|\bon_([a-z][a-z0-9_]*)\s*=)/g;

export const SHARED_CONTROLS = ["Button", "Switch", "DropdownMenu", "SelectMenu"];

export const SHARED_CONTROL_FILES = new Set([
  "src/app/components/button.tsx",
  "src/app/components/Switch.herdr",
  "src/app/components/dropdown-menu.tsx",
  "src/app/components/select-menu.tsx",
]);
function sharedControlRoles(body: string, controlCall: boolean, sharedTag: boolean): string[] {
  if (!controlCall && !sharedTag) return [];
  if (/<\s*Switch\b|\bSwitch\s*\(/.test(body)) return ["switch"];
  if (/<\s*(?:DropdownMenu|SelectMenu)\b|\b(?:DropdownMenu|SelectMenu)\s*\(/.test(body))
    return ["menu"];
  return ["button"];
}

const CONTROL_CALL = new RegExp(`(?<!function\\s+)\\b(?:${SHARED_CONTROLS.join("|")})\\s*\\(`);
const SHARED_CONTROL_TAG = new RegExp(`<\\s*(?:${SHARED_CONTROLS.join("|")})\\b`);
const NATIVE_CONTROL_TAG =
  /<\s*(?:GpuiBaseButton|GpuiBaseCheckbox|GpuiBaseHoverCard|GpuiBaseLink|GpuiBasePopover|GpuiBaseSwitch|GpuiBaseTab|GpuiBaseTabs|GpuiBaseInput|GpuiBaseTextarea|GpuiBaseEditor|GpuiBaseTextView)\b/;
const patternCache = new Map<string, RegExp>();

function cachedPattern(key: string, build: () => RegExp): RegExp {
  let pattern = patternCache.get(key);
  if (!pattern) {
    pattern = build();
    patternCache.set(key, pattern);
  }
  return pattern;
}

const JSX_ATTRIBUTE = (name: string): RegExp =>
  cachedPattern(
    `jsx:${name}`,
    () =>
      new RegExp(
        "\\b" +
          name +
          "\\s*=\\s*(?:\\{\\s*`([^`]+)`\\s*\\}|\\{\\s*\"([^\"]+)\"\\s*\\}|\\{\\s*'([^']+)'\\s*\\}|\"([^\"]+)\"|'([^']+)'|`([^`]+)`)",
        "g",
      ),
  );

const CONTROL_LITERALS = new RegExp(
  `(?<!function\\s+)\\b(?:${SHARED_CONTROLS.join("|")})\\s*\\(\\s*(["'\`])([^"'\`]+)\\1(?:\\s*,\\s*(["'\`])([^"'\`]+)\\3)?`,
  "g",
);
const CONTROL_OBJECT_LITERALS = new RegExp(
  "(?<!function\\s+)\\b(?:" +
    SHARED_CONTROLS.join("|") +
    ")\\s*\\(\\s*\\{\\s*id:\\s*([\\s\\S]*?),\\s*label:\\s*([\"'`])([^\"'`]+)\\2",
  "g",
);
const ICON_TOOLTIP = /\btooltip:\s*(["'`])([^"'`]+)\1/g;
const QUOTED = (name: string): RegExp =>
  cachedPattern(`quoted:${name}`, () => new RegExp(`\\.${name}\\(\\s*["'\`]([^"'\`]+)["'\`]`, "g"));
const CALL_START = (name: string): RegExp =>
  cachedPattern(`call:${name}`, () => new RegExp(`\\.${name}\\(`, "g"));
const NATIVE_BUTTON_ID = /\bButton\.new\(\s*`([^`]+)`/g;
const STRING_LITERAL = /(["'`])([^"'`\n]+)\1/g;
const OBJECT_ID = /\bid\s*:\s*(["'`])([^"'`\n]+)\1/g;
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
function controlLiterals(body: string): [string, string][] {
  const positional = [...body.matchAll(CONTROL_LITERALS)].map(
    (match) => [match[2].trim(), match[4]?.trim() ?? ""] as [string, string],
  );
  const objectProps = [...body.matchAll(CONTROL_OBJECT_LITERALS)].flatMap((match) => {
    const ids = [...(match[1] ?? "").matchAll(STRING_LITERAL)].map((id) => id[2].trim());
    return ids.map((id) => [id, match[3]?.trim() ?? ""] as [string, string]);
  });
  return [...positional, ...objectProps];
}

function controlFacts(body: string): {
  literals: [string, string][];
  literalIds: string[];
  controlCall: boolean;
  sharedTag: boolean;
} {
  const literals = controlLiterals(body);
  return {
    literals,
    literalIds: literals.map(([id]) => id),
    controlCall: CONTROL_CALL.test(body),
    sharedTag: SHARED_CONTROL_TAG.test(body),
  };
}

function iconButtonLabels(literals: [string, string][]): string[] {
  return literals.map(([, label]) => label).filter((text) => Boolean(text && !text.includes("${")));
}

function controlLabelFor(literals: [string, string][]): Record<string, string> {
  return Object.fromEntries(literals.map(([id, label]) => [id, label.includes("${") ? "" : label]));
}

const jsxAttr = (body: string, name: string): string[] =>
  [...body.matchAll(JSX_ATTRIBUTE(name))]
    .map(
      (match) =>
        match
          .slice(1)
          .find((value) => value !== undefined)
          ?.trim() ?? "",
    )
    .filter(Boolean);
const jsxText = (body: string): string[] =>
  [...body.matchAll(/>([^<{]+)</g)].map((match) => match[1].trim()).filter(Boolean);
const SHARED_CONTROL_TAGS = new RegExp(`<\\s*(?:${SHARED_CONTROLS.join("|")})\\b`, "g");
function jsxOpeningTagAt(body: string, start: number): string {
  let depth = 0;
  let quote = "";
  for (let at = start; at < body.length; at++) {
    const char = body[at];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (char === ">" && depth === 0) return body.slice(start, at + 1);
  }
  return body.slice(start);
}
const sharedControlAttr = (body: string, name: string): string[] =>
  [...body.matchAll(SHARED_CONTROL_TAGS)].flatMap((match) =>
    jsxAttr(jsxOpeningTagAt(body, match.index ?? 0), name),
  );
const iconButtonTooltips = (body: string): string[] =>
  [...body.matchAll(ICON_TOOLTIP)].map((m) => m[2].trim()).filter((text) => !text.includes("${"));
const unique = <T>(values: T[]): T[] => [...new Set(values)];

type LayoutNode = {
  id?: string;
  type?: string;
  content?: { mod?: string; props?: unknown };
  children?: readonly LayoutNode[];
  floating?: readonly LayoutNode[];
};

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

interface SourceScan {
  sources: string[];
  tests: string[];
}

function scanSourceFiles(root: string): SourceScan {
  const sources: string[] = [];
  const tests: string[] = [];
  const visit = (dir: string, prefix: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = `${prefix}${entry.name}`;
      if (entry.isDirectory()) visit(join(dir, entry.name), `${file}/`);
      else if (!entry.isFile()) continue;
      else if (/\.test\.(?:js|mjs|ts|tsx|mts)$/.test(entry.name)) tests.push(file);
      else if (/\.(?:ts|tsx|mts|herdr)$/.test(file) && !SKIP_FILE.test(entry.name))
        sources.push(file);
    }
  };
  visit(join(root, "src"), "src/");
  return { sources: sources.sort(), tests: tests.sort() };
}

function declarationAt(lines: string[], index: number): Decl | null {
  const match = DECL.exec(lines[index]);
  if (!match || !match[3]) return null;
  const exported = Boolean(match[1]);
  return { sort: match[2], name: match[3], exported };
}

function isObjectDeclaration(line: string): boolean {
  return /(?:const|let|var)\s+[\w$]+\s*=\s*\{\s*$/.test(line);
}

function appendObjectMembers(input: {
  lines: string[];
  decl: Decl;
  mod: string;
  file: string;
  start: number;
  end: number;
  out: Component[];
}): void {
  const { lines, decl, mod, file, start, end, out } = input;
  if (decl.sort === "class" || !isObjectDeclaration(lines[start])) return;
  classMembers(
    lines,
    { mod, file, fileName: basename(file), className: decl.name },
    start,
    end,
    out,
  );
}

function endOfBlock(lines: string[], start: number, stopAtColumnZero: boolean): number {
  for (let at = start + 1; at < lines.length; at++) {
    if (stopAtColumnZero ? lines[at] === "}" : DECL.test(lines[at])) return at;
  }
  return lines.length;
}

function kindOf(body: string, controlCall: boolean, sharedTag: boolean): string {
  if (CLICK.test(body) || controlCall || sharedTag || NATIVE_CONTROL_TAG.test(body))
    return "control";
  if (UI_CALL.test(body) || COMPONENT_TAG.test(body)) return "view";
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
  line?: number;
}

function component(parts: ComponentParts): Component {
  const bodyLines = parts.lines.slice(parts.start, parts.end);
  const joined = bodyLines.join("\n");
  const body = joined.includes("_ID") ? resolveUiIdReferences(joined) : joined;
  const { literals, literalIds, controlCall, sharedTag } = controlFacts(body);
  return {
    id: `${parts.mod}:${parts.fileName}:${parts.label}`,
    name: parts.name,
    label: parts.label,
    mod: parts.mod,
    file: parts.file,
    line: parts.line ?? parts.start + 1,
    exported: parts.exported,
    kind: kindOf(body, controlCall, sharedTag),
    description: "",
    ids: unique([
      ...attr(body, "id"),
      ...jsxAttr(body, "id"),
      ...[...body.matchAll(OBJECT_ID)].map((match) => match[2].trim()),
      ...declaredUiIds(body, parts.file),
      ...literalIds,
      ...[...body.matchAll(NATIVE_BUTTON_ID)].map((match) => match[1]),
    ])
      .map((id) => id.trim().replace(/^`/, "").replace(/`$/, ""))
      .filter((id) => Boolean(id) && !id.includes('"') && !/(?<![\w])ids\./.test(id)),
    roles: unique([
      ...attr(body, "role"),
      ...jsxAttr(body, "role"),
      ...sharedControlRoles(body, controlCall, sharedTag),
    ]),
    labels: unique([
      ...attr(body, "accessibility_label"),
      ...jsxAttr(body, "accessibility_label"),
      ...sharedControlAttr(body, "label"),
      ...iconButtonLabels(literals),
    ]),
    labelFor: controlLabelFor(literals),
    controlIds: unique(literalIds),
    tooltips: unique([
      ...attr(body, "tooltip"),
      ...jsxAttr(body, "tooltip"),
      ...(controlCall ? iconButtonTooltips(body) : []),
    ]),
    texts: unique([
      ...attr(body, "child"),
      ...jsxAttr(body, "child"),
      ...attr(body, "placeholder"),
      ...jsxAttr(body, "placeholder"),
      ...jsxText(body),
    ])
      .filter((text) => !text.includes("${"))
      .slice(0, 12),
    events: unique(
      [...body.matchAll(NATIVE_EVENT)].map((match) => match[1] ?? match[2] ?? ""),
    ).filter(Boolean),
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
      appendObjectMembers({ lines, decl, mod, file, start: at, end, out });
    }
    at = end - 1;
  }
  return out;
}

type SourceGraph = {
  imports: Map<string, string[]>;
  unresolved: Map<string, string[]>;
};

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs", ".herdr"];

interface ModuleSpecifiers {
  values: string[];
  unresolved: string[];
}

interface SourceBuild {
  root: string;
  texts: Map<string, string>;
  graphTexts: Map<string, string>;
  specifiers: Map<string, ModuleSpecifiers>;
  resolved: Map<string, string | undefined>;
}

function createSourceBuild(root: string): SourceBuild {
  return {
    root,
    texts: new Map(),
    graphTexts: new Map(),
    specifiers: new Map(),
    resolved: new Map(),
  };
}

function textOf(build: SourceBuild, file: string): string {
  let text = build.texts.get(file);
  if (text === undefined) {
    text = readFileSync(join(build.root, file), "utf8");
    build.texts.set(file, text);
  }
  return text;
}

function graphSourceOf(file: string, text: string): string {
  if (!file.endsWith(".herdr")) return text;
  try {
    return parseHerdr(text, file).script?.content ?? "";
  } catch {
    return text;
  }
}

function graphTextOf(build: SourceBuild, file: string): string {
  let text = build.graphTexts.get(file);
  if (text === undefined) {
    text = graphSourceOf(file, textOf(build, file));
    build.graphTexts.set(file, text);
  }
  return text;
}

function resolveImport(
  build: SourceBuild,
  importer: string,
  specifier: string,
): string | undefined {
  const root = build.root;
  const sourceRoot = join(root, "src");
  let base: string | undefined;
  if (specifier.startsWith("@/")) base = join(sourceRoot, specifier.slice(2));
  else if (specifier.startsWith(".")) base = join(root, dirname(importer), specifier);
  if (!base) return undefined;
  if (specifier.startsWith("@/")) {
    const sourcePath = relative(sourceRoot, base);
    if (sourcePath === ".." || sourcePath.startsWith(`..${sep}`)) return undefined;
  }
  if (build.resolved.has(base)) return build.resolved.get(base);
  const extension = extname(base);
  const stems = extension ? [base.slice(0, -extension.length), base] : [base];
  const candidates = stems.flatMap((stem) => [
    ...SOURCE_EXTENSIONS.map((suffix) => `${stem}${suffix}`),
    ...SOURCE_EXTENSIONS.map((suffix) => join(stem, `index${suffix}`)),
  ]);
  const found = candidates.find((candidate) => existsSync(candidate));
  let resolved: string | undefined;
  if (found) {
    const file = relative(root, found).split(sep).join("/");
    resolved = file === ".." || file.startsWith("../") ? undefined : file;
  }
  build.resolved.set(base, resolved);
  return resolved;
}

type ImportNode = {
  type?: string;
  value?: unknown;
  source?: unknown;
  callee?: { type?: string };
  arguments?: unknown[];
  start?: number;
};

function dynamicImportArgument(value: ImportNode): unknown {
  if (value.type === "ImportExpression") return value.source;
  return undefined;
}

function recordDynamicImport(
  value: ImportNode,
  source: string,
  values: string[],
  unresolved: string[],
): void {
  const argument = dynamicImportArgument(value);
  if (argument === undefined) return;
  const imported = argument as ImportNode;
  if (imported.type === "Literal" && typeof imported.value === "string")
    values.push(imported.value);
  else
    unresolved.push(
      `dynamic import at line ${String(value.start !== undefined ? lineOf(source, value.start) : "?")}`,
    );
}

function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length;
}

function collectDynamicImports(
  node: unknown,
  source: string,
  values: string[],
  unresolved: string[],
): void {
  if (!node || typeof node !== "object") return;
  const value = node as ImportNode & Record<string, unknown>;
  recordDynamicImport(value, source, values, unresolved);
  for (const key of Object.keys(value)) {
    if (key === "loc" || key === "comments" || key === "tokens") continue;
    visitDynamicChild(value[key], source, values, unresolved);
  }
}

function visitDynamicChild(
  node: unknown,
  source: string,
  values: string[],
  unresolved: string[],
): void {
  if (Array.isArray(node))
    for (const child of node) collectDynamicImports(child, source, values, unresolved);
  else collectDynamicImports(node, source, values, unresolved);
}

function mayHaveDynamicImport(source: string): boolean {
  for (
    let at = source.indexOf("import");
    at >= 0;
    at = source.indexOf("import", at + "import".length)
  ) {
    let next = at + "import".length;
    while (next < source.length && /\s/.test(source[next])) next++;
    const char = source[next];
    if (char === "(" || char === "/") return true;
  }
  return false;
}

function moduleSpecifiers(source: string): ModuleSpecifiers {
  const parsed = parseOrThrow(source, "ts");
  const ast = parsed.program;
  const values = ast.body.flatMap((statement) => {
    const node = statement as unknown as { type: string; source?: { value?: unknown } | null };
    if (
      (node.type === "ImportDeclaration" ||
        node.type === "ExportNamedDeclaration" ||
        node.type === "ExportAllDeclaration") &&
      typeof node.source?.value === "string"
    )
      return [node.source.value];
    return [];
  });
  const unresolved: string[] = [];
  if (mayHaveDynamicImport(source)) collectDynamicImports(ast.body, source, values, unresolved);
  return { values: unique(values), unresolved };
}

function specifiersOf(build: SourceBuild, file: string): ModuleSpecifiers {
  let specifiers = build.specifiers.get(file);
  if (!specifiers) {
    specifiers = moduleSpecifiers(graphTextOf(build, file));
    build.specifiers.set(file, specifiers);
  }
  return specifiers;
}

function sourceGraph(build: SourceBuild, files: string[]): SourceGraph {
  const imports = new Map<string, string[]>();
  const unresolved = new Map<string, string[]>();
  for (const file of files) {
    const resolved: string[] = [];
    const parsed = specifiersOf(build, file);
    const missing = [...parsed.unresolved];
    for (const specifier of parsed.values) {
      const target = resolveImport(build, file, specifier);
      if (target) resolved.push(target);
      else if (specifier.startsWith(".") || specifier.startsWith("@/")) missing.push(specifier);
    }
    imports.set(file, unique(resolved));
    if (missing.length) unresolved.set(file, missing);
  }
  return { imports, unresolved };
}

function reachableSources(imports: Map<string, string[]>, entry: string): string[] {
  const reached = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (reached.has(file)) continue;
    reached.add(file);
    queue.push(...(imports.get(file) ?? []));
  }
  return [...reached].sort();
}

function pageOf(node: LayoutNode, stack: string | null, layout: string): Page | null {
  if (!node.content?.mod && node.type !== "block") return null;
  return {
    layout,
    node: node.id ?? "",
    stack: node.type === "stack" ? (node.id ?? stack) : stack,
    mod: node.content?.mod ?? null,
    props: node.content?.props ?? null,
  };
}

function addPage(node: LayoutNode, stack: string | null, layout: string, pages: Page[]): void {
  const currentStack = node.type === "stack" ? (node.id ?? stack) : stack;
  const page = pageOf(node, stack, layout);
  if (page) pages.push(page);
  for (const child of [...(node.children ?? []), ...(node.floating ?? [])])
    addPage(child, currentStack, layout, pages);
}

function readPages(): Page[] {
  const pages: Page[] = [];
  addPage(MAIN_LAYOUT as LayoutNode, null, `${MAIN_LAYOUT_FILE_NAME}.json`, pages);
  return pages;
}

function sourcesByOwner(
  entries: readonly { output: string; source: string }[],
  imports: Map<string, string[]>,
): { owners: Map<string, Set<string>>; modFiles: Map<string, Set<string>> } {
  const owners = new Map<string, Set<string>>();
  const modFiles = new Map<string, Set<string>>();
  for (const entry of entries) {
    const mod = entry.output.split("/")[1];
    if (!mod) continue;
    const files = modFiles.get(mod) ?? new Set<string>();
    for (const file of reachableSources(imports, entry.source)) {
      files.add(file);
      const consumers = owners.get(file) ?? new Set<string>();
      consumers.add(mod);
      owners.set(file, consumers);
    }
    modFiles.set(mod, files);
  }
  return { owners, modFiles };
}

function testsBySource(
  build: SourceBuild,
  sourceImports: Map<string, string[]>,
  testFiles: string[],
): Map<string, Set<string>> {
  const testImports = sourceGraph(build, testFiles);
  const imports = new Map([...sourceImports, ...testImports.imports]);
  const bySource = new Map<string, Set<string>>();
  for (const test of testImports.imports.keys()) {
    for (const file of reachableSources(imports, test)) {
      if (!file.startsWith("src/")) continue;
      const tests = bySource.get(file) ?? new Set<string>();
      tests.add(test);
      bySource.set(file, tests);
    }
  }
  return bySource;
}

function testPaths(files: Iterable<string>, tests: Map<string, Set<string>>): string[] {
  return unique([...files].flatMap((file) => [...(tests.get(file) ?? [])])).sort();
}

function modTitle(name: string): string {
  return name
    .replace(new RegExp(`^${APP_PREFIX}-`), "")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function modsFromSources(
  modFiles: Map<string, Set<string>>,
  tests: Map<string, Set<string>>,
): Record<string, Mod> {
  return Object.fromEntries(
    [...modFiles].map(([name, files]) => {
      const owned = [...files].sort();
      return [
        name,
        {
          name,
          description: "",
          searchTerms: [modTitle(name)],
          files: owned,
          tests: testPaths(owned, tests),
          pageNodes: [],
          componentCount: 0,
        },
      ];
    }),
  );
}

function componentsFromSources(
  build: SourceBuild,
  files: string[],
  owners: Map<string, Set<string>>,
): Component[] {
  return files
    .filter((file) => /^src\/app\//.test(file))
    .flatMap((file) => {
      const consumers = [...(owners.get(file) ?? [])].sort();
      const mod = consumers.length === 1 ? consumers[0] : "shared";
      const text = textOf(build, file);
      if (!file.endsWith(".herdr")) return parseComponents(text, mod, file);
      const lines = text.split(/\r?\n/);
      const templateAt = lines.findIndex((line) => line.trimStart().startsWith("<template"));
      const stem = basename(file, ".herdr");
      const synthetic = component({
        mod,
        file,
        fileName: basename(file),
        lines,
        start: templateAt >= 0 ? templateAt : 0,
        end: lines.length,
        name: stem,
        label: stem,
        line: 1,
        exported: true,
      });
      return [...parseComponents(graphTextOf(build, file), mod, file), synthetic];
    });
}

function sourceRelations(
  graph: SourceGraph,
  owners: Map<string, Set<string>>,
  delivery: Map<string, Set<string>>,
  tests: Map<string, Set<string>>,
): Indexed["sourceRelations"] {
  return {
    imports: Object.fromEntries(graph.imports),
    dependents: reverseGraph(graph.imports),
    owners: Object.fromEntries([...owners].map(([file, rows]) => [file, [...rows].sort()])),
    delivery: Object.fromEntries([...delivery].map(([file, rows]) => [file, [...rows].sort()])),
    tests: Object.fromEntries([...tests].map(([file, rows]) => [file, [...rows].sort()])),
    unresolved: Object.fromEntries(graph.unresolved),
  };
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

function chainTo(parents: Map<string, string | null>, file: string): string[] {
  const chain = [file];
  for (let parent = parents.get(file); parent; parent = parents.get(parent)) chain.unshift(parent);
  return chain;
}

function deliveredOutput(entry: BuildEntry, coreOutput: string | undefined): string {
  return isGroupedEntry(entry) && coreOutput ? coreOutput : entry.output;
}

function declarationLinks(
  entries: readonly BuildEntry[],
  coreOutput: string | undefined,
  imports: Map<string, string[]>,
  helpers: SharedHelper[],
): Record<string, DeclarationLink[]> {
  const links: Record<string, DeclarationLink[]> = {};
  const add = (file: string, link: DeclarationLink): void => {
    (links[file] ??= []).push(link);
  };
  for (const entry of entries) {
    const mod = entry.output.split("/")[1];
    const parents = new Map<string, string | null>([[entry.source, null]]);
    for (const file of parents.keys()) {
      for (const next of imports.get(file) ?? []) if (!parents.has(next)) parents.set(next, file);
    }
    for (const file of parents.keys())
      add(file, {
        mod,
        output: deliveredOutput(entry, coreOutput),
        basis: "import",
        entry: entry.source,
        via: chainTo(parents, file),
      });
  }
  for (const helper of helpers) {
    for (const output of helper.outputs) {
      const mod = output.split("/")[1];
      if (!(links[helper.source] ?? []).some((link) => link.output === output))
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

export function relatedTests(root: string, file: string | undefined, needles: string[]): string[] {
  const { tests } = scanSourceFiles(root);
  const build = createSourceBuild(root);
  const importers = file
    ? [...sourceGraph(build, tests).imports].filter(([, imported]) => imported.includes(file))
    : [];
  const mentions = tests.filter((test) => {
    const text = textOf(build, test);
    return needles.some((needle) => text.includes(needle));
  });
  return unique([...importers.map(([test]) => test), ...mentions]);
}

const MODULE_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

type IndexCacheEnvelope = {
  version: number;
  fingerprint: string;
  payloadHash: string;
  index: LinkedIndex;
};

function fingerprintFiles(root: string, prefix: string): string[] {
  const files: string[] = [];
  const visit = (dir: string, current: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = `${current}${entry.name}`;
      if (entry.isDirectory()) visit(join(dir, entry.name), `${file}/`);
      else if (entry.isFile() && /\.(?:ts|tsx|mts|js|mjs|herdr)$/.test(entry.name))
        files.push(file);
    }
  };
  visit(join(root, prefix), `${prefix}/`);
  return files.sort();
}

function indexFingerprint(root: string): string {
  const hash = createHash("sha256");
  const add = (base: string, files: string[], label: string): void => {
    for (const file of files) {
      hash.update(label);
      hash.update(file);
      hash.update("\0");
      hash.update(readFileSync(join(base, file), "utf8"));
      hash.update("\0");
    }
  };
  add(root, fingerprintFiles(root, "src"), "");
  if (resolve(MODULE_ROOT) !== resolve(root)) {
    add(MODULE_ROOT, fingerprintFiles(MODULE_ROOT, "src/settings"), "module:");
    const layout = "src/app/layouts/main.herdr";
    if (existsSync(join(MODULE_ROOT, layout))) add(MODULE_ROOT, [layout], "module:");
  }
  return hash.digest("hex");
}

function indexCacheFile(root: string): string {
  return join(root, ".vite", "discovery-index", "index.json");
}

function hasIndexShape(index: LinkedIndex, root: string): boolean {
  if (index.schemaVersion !== SCHEMA_VERSION || index.root !== root) return false;
  if (!index.mods || !index.ids || !index.sourceRelations || !index.consumers) return false;
  return (
    Array.isArray(index.components) && Array.isArray(index.pages) && Array.isArray(index.shared)
  );
}

function readIndexCache(file: string, fingerprint: string, root: string): LinkedIndex | undefined {
  try {
    const envelope = JSON.parse(readFileSync(file, "utf8")) as IndexCacheEnvelope;
    if (envelope?.version !== SCHEMA_VERSION || envelope?.fingerprint !== fingerprint)
      return undefined;
    const index = envelope.index;
    if (!index || typeof index !== "object" || !hasIndexShape(index, root)) return undefined;
    const payloadHash = createHash("sha256").update(JSON.stringify(index)).digest("hex");
    if (payloadHash !== envelope.payloadHash) return undefined;
    return index;
  } catch {
    return undefined;
  }
}

function writeIndexCache(file: string, fingerprint: string, index: LinkedIndex): void {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    mkdirSync(dirname(file), { recursive: true });
    const payload = JSON.stringify(index);
    const envelope: IndexCacheEnvelope = {
      version: SCHEMA_VERSION,
      fingerprint,
      payloadHash: createHash("sha256").update(payload).digest("hex"),
      index,
    };
    writeFileSync(temp, JSON.stringify(envelope));
    renameSync(temp, file);
  } catch {
    try {
      rmSync(temp, { force: true });
    } catch {
      return;
    }
  }
}

export async function buildIndex(root: string): Promise<LinkedIndex> {
  let fingerprint: string | undefined;
  try {
    fingerprint = indexFingerprint(root);
  } catch {
    fingerprint = undefined;
  }
  const cacheFile = indexCacheFile(root);
  if (fingerprint !== undefined) {
    const cached = readIndexCache(cacheFile, fingerprint, root);
    if (cached) return cached;
  }
  const index = await buildIndexUncached(root);
  if (fingerprint !== undefined) writeIndexCache(cacheFile, fingerprint, index);
  return index;
}

async function buildIndexUncached(root: string): Promise<LinkedIndex> {
  const entries = loadSourceEntries(root);
  const core = entries.find(
    (candidate) => candidate.mod === "MOD__CORE_ID" && candidate.file === "main.js",
  );
  const logical = entries.filter((entry) => entry !== core);
  const scan = scanSourceFiles(root);
  const build = createSourceBuild(root);
  const files = scan.sources;
  const graph = sourceGraph(build, files);
  const { owners, modFiles } = sourcesByOwner(logical, graph.imports);
  const tests = testsBySource(build, graph.imports, scan.tests);
  const delivery = new Map<string, Set<string>>();
  for (const entry of entries) {
    const output = deliveredOutput(entry, core?.output);
    for (const file of reachableSources(graph.imports, entry.source)) {
      const outputs = delivery.get(file) ?? new Set<string>();
      outputs.add(output);
      delivery.set(file, outputs);
    }
  }
  const components = componentsFromSources(build, files, owners);
  const sharedFiles = files.filter((file) => (owners.get(file)?.size ?? 0) > 1);
  const mods = modsFromSources(modFiles, tests);
  mods.shared = {
    name: "shared",
    area: "shared",
    description: "Canonical source imported by multiple delivered modules.",
    files: sharedFiles,
    tests: testPaths(sharedFiles, tests),
    pageNodes: [],
    componentCount: components.filter((item) => item.mod === "shared").length,
  };
  const pages = readPages();
  for (const [name, mod] of Object.entries(mods))
    mod.pageNodes = pages
      .filter((page) => (readCoreRole(page.props) ?? page.mod) === name)
      .map((page) => page.node);
  const shared: SharedHelper[] = sharedFiles.map((source) => ({
    source,
    outputs: [...(delivery.get(source) ?? [])].sort(),
  }));
  return {
    schemaVersion: SCHEMA_VERSION,
    root,
    mods,
    components,
    ids: collectIds(components),
    pages,
    shared,
    sourceRelations: sourceRelations(graph, owners, delivery, tests),
    consumers: declarationLinks(logical, core?.output, graph.imports, shared),
  };
}

function reverseGraph(imports: Map<string, string[]>): Record<string, string[]> {
  const dependents = new Map<string, Set<string>>();
  for (const [file, dependencies] of imports) {
    for (const dependency of dependencies) {
      const rows = dependents.get(dependency) ?? new Set<string>();
      rows.add(file);
      dependents.set(dependency, rows);
    }
  }
  return Object.fromEntries([...dependents].map(([file, rows]) => [file, [...rows].sort()]));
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
  lines?: number;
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
    lines?: number;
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
      file: canonicalModSource(index.root, mod) ?? `mods/${name}`,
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
        (a.lines ?? Number.MAX_SAFE_INTEGER) - (b.lines ?? Number.MAX_SAFE_INTEGER) ||
        a.name!.localeCompare(b.name!),
    )
    .slice(0, limit);
}

function canonicalModSource(root: string, mod: Mod): string | undefined {
  const entry = loadSourceEntries(root).find(
    (candidate) =>
      candidate.output.startsWith(`mods/${mod.name}/`) && mod.files.includes(candidate.source),
  );
  if (entry) return entry.source;
  return (
    mod.files.find((file) => file.startsWith("src/") && /\/native-[^/]+\.tsx?$/.test(file)) ??
    mod.files.find((file) => file.startsWith("src/"))
  );
}

export function canonicalModEntry(
  root: string,
  mod: Mod,
): { source: string; output: string } | undefined {
  const source = canonicalModSource(root, mod);
  if (!source) return undefined;
  const entries = loadSourceEntries(root);
  const entry = entries.find(
    (candidate) => candidate.source === source && candidate.output.startsWith(`mods/${mod.name}/`),
  );
  if (!entry) return;
  const core = entries.find(
    (candidate) => candidate.mod === "MOD__CORE_ID" && candidate.file === "main.js",
  );
  return { source, output: deliveredOutput(entry, core?.output) };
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
  events?: string[];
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
    events: item.events,
  };
}

function templatedId(index: Indexed, query: string): IdEntry | undefined {
  const literalLength = (entry: IdEntry): number => entry.id.indexOf("${");
  return Object.values(index.ids)
    .filter(
      (entry) =>
        literalLength(entry) > 0 &&
        normalize(entry.id.slice(0, literalLength(entry))).length > 0 &&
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
