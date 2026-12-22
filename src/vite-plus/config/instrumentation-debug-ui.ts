import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseSync } from "vite-plus";
import {
  addAlias,
  importedName,
  isAstRecord,
  isIdentifier,
  isRecord,
  productionImportSource,
  sourceId,
  visitAst,
  type AstRecord,
  type MagicStringLike,
} from "@/vite-plus/config/instrumentation";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";

export const DEBUG_RUNTIME = "@/devtools/runtime/debug";
export const RECORDER_RUNTIME = "@/devtools/services/recorder";
const KIT_FACTORIES = new Set(["div", "svg", "image", "list", "uniform_list"]);
const BASE_FACTORIES = new Set(["h_flex", "v_flex", "v_virtual_list"]);
const BASE_COMPONENTS = new Set([
  "Button",
  "Checkbox",
  "HoverCard",
  "Input",
  "Link",
  "Popover",
  "Switch",
  "Textarea",
  "TextView",
]);
const FACTORY_TAG_KIND = new Map<string, string>();
for (const [tag, spec] of Object.entries(NATIVE_TAGS)) {
  if (spec.from !== "gpui-base") continue;
  const factory = spec.factory.split(".")[0];
  if (factory) FACTORY_TAG_KIND.set(factory, tag);
}
type Scope = {
  parent?: Scope;
  names: Set<string>;
  varScope?: Scope;
};

type ScopedCall = { call: AstRecord; scope: Scope };
type HostFactory = { kind: string; member: boolean };

type FactoryCall = { kind: string; call: AstRecord; style?: string };
type Logpoint = Readonly<{ file: string; line: number; expression: string }>;
type LogpointSite = Readonly<{ offset: number; id: string; expression: string }>;
export type DebugUiOptions = Readonly<{ logpoints: readonly Logpoint[]; components: boolean }>;
type ComponentSite = Readonly<{ start: number; end: number; name: string; sourceId: string }>;

export const COMPONENT_MARKED_PREFIXES = [
  "src/app/",
  "src/devtools/components/",
  "src/devtools/models/",
  "src/devtools/runtime/native-devtools.ts",
];
export const COMPONENT_EXCLUDED_PREFIXES = ["src/app/runtime/"];
const NESTED_FUNCTIONS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ClassDeclaration",
  "ClassExpression",
]);

function isPlainFunction(node: unknown): node is AstRecord {
  return (
    isAstRecord(node) &&
    (node.type === "FunctionDeclaration" ||
      node.type === "FunctionExpression" ||
      node.type === "ArrowFunctionExpression") &&
    node.async !== true &&
    node.generator !== true
  );
}

function returnArguments(node: unknown, found: AstRecord[]): void {
  if (!isAstRecord(node) || NESTED_FUNCTIONS.has(node.type)) return;
  if (node.type === "ReturnStatement" && isAstRecord(node.argument)) found.push(node.argument);
  for (const child of astChildren(node)) returnArguments(child, found);
}

function chainRoot(node: AstRecord): AstRecord {
  let current = node;
  for (;;) {
    if (current.type !== "CallExpression") return current;
    const member = directMember(current.callee);
    if (!member) return current;
    current = member.receiver;
  }
}

function functionReturns(fn: AstRecord): AstRecord[] {
  if (!isAstRecord(fn.body)) return [];
  if (fn.body.type !== "BlockStatement") return [fn.body];
  const found: AstRecord[] = [];
  for (const child of astChildren(fn.body)) returnArguments(child, found);
  return found;
}

function parameterNames(fn: AstRecord): Set<string> {
  const names = new Set<string>();
  for (const param of Array.isArray(fn.params) ? fn.params : []) {
    if (!isAstRecord(param)) continue;
    const target = param.type === "AssignmentPattern" ? param.left : param;
    if (isIdentifier(target)) names.add(target.name);
  }
  return names;
}

function decoratesParameter(value: AstRecord, params: ReadonlySet<string>): boolean {
  const root = chainRoot(value);
  return isIdentifier(root) && params.has(root.name);
}

function namedFunction(node: AstRecord, className: string | undefined) {
  if (node.type === "FunctionDeclaration" && isIdentifier(node.id) && isPlainFunction(node))
    return { fn: node, name: node.id.name };
  if (node.type === "VariableDeclarator" && isIdentifier(node.id) && isPlainFunction(node.init))
    return { fn: node.init, name: node.id.name };
  if (
    node.type === "MethodDefinition" &&
    node.kind === "method" &&
    isIdentifier(node.key) &&
    isPlainFunction(node.value)
  )
    return { fn: node.value, name: className ? `${className}.${node.key.name}` : node.key.name };
}

function collectComponents(
  node: AstRecord,
  className: string | undefined,
  context: { path: string; starts: readonly number[]; sites: ComponentSite[] },
): void {
  const named = namedFunction(node, className);
  if (named) {
    const location = sourceId(context.path, named.fn.start, context.starts);
    const params = parameterNames(named.fn);
    for (const value of functionReturns(named.fn)) {
      if (decoratesParameter(value, params)) continue;
      context.sites.push({
        start: value.start,
        end: value.end,
        name: named.name,
        sourceId: location,
      });
    }
  }
  const nextClass =
    (node.type === "ClassDeclaration" || node.type === "ClassExpression") && isIdentifier(node.id)
      ? node.id.name
      : className;
  for (const child of astChildren(node)) collectComponents(child, nextClass, context);
}

function componentSites(program: AstRecord, path: string, starts: readonly number[]) {
  if (COMPONENT_EXCLUDED_PREFIXES.some((prefix) => path.startsWith(prefix))) return [];
  const sites: ComponentSite[] = [];
  collectComponents(program, undefined, { path, starts, sites });
  return sites;
}

export function openComponents(
  magicString: MagicStringLike,
  sites: readonly ComponentSite[],
  alias: string,
) {
  for (const site of sites)
    magicString.appendLeft(
      site.start,
      `${alias}(${JSON.stringify(site.name)}, ${JSON.stringify(site.sourceId)}, (`,
    );
}

export function closeComponents(magicString: MagicStringLike, sites: readonly ComponentSite[]) {
  for (const { end } of sites) magicString.appendRight(end, "))");
}

export function debugUiSites(
  program: AstRecord,
  path: string,
  starts: readonly number[],
  debugUi: DebugUiOptions | undefined,
): { logpointSites: LogpointSite[]; components: ComponentSite[] } {
  if (!debugUi) return { logpointSites: [], components: [] };
  return {
    logpointSites: logpointStatements(program, debugUi.logpoints, path, starts),
    components: debugUi.components ? componentSites(program, path, starts) : [],
  };
}

export function planDebugUiInstrumentation(
  identifiers: Set<string>,
  logpointSites: readonly LogpointSite[],
  components: readonly ComponentSite[],
) {
  const bindings: [string, string][] = [];
  const logpointAlias = logpointSites.length
    ? addAlias("observeLogpoint", "__orcaObserveNativeBuilderLogpoint", identifiers, bindings)
    : "";
  const componentAlias = components.length
    ? addAlias("observeComponent", "__orcaObserveNativeBuilderComponent", identifiers, bindings)
    : "";
  return { bindings, logpointAlias, componentAlias };
}

export function readLogpoints(root: string): Logpoint[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(root, ".vite/logpoints.json"), "utf8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Logpoint =>
        isRecord(item) &&
        typeof item.file === "string" &&
        Number.isInteger(item.line) &&
        typeof item.expression === "string" &&
        item.expression.trim() !== "",
    );
  } catch {
    return [];
  }
}

function lineNumber(offset: number, starts: readonly number[]): number {
  let line = 1;
  while (line < starts.length && starts[line]! <= offset) line++;
  return line;
}

function statementLists(node: AstRecord): unknown[] {
  if (Array.isArray(node.body)) return node.body;
  if (node.type === "SwitchCase" && Array.isArray(node.consequent)) return node.consequent;
  return [];
}

function logpointStatements(
  program: AstRecord,
  logpoints: readonly Logpoint[],
  path: string,
  starts: readonly number[],
): LogpointSite[] {
  const pending = new Map(logpoints.map(({ line, expression }) => [line, expression]));
  const sites: LogpointSite[] = [];
  if (pending.size === 0) return sites;
  visitAst(
    program,
    (node) => {
      for (const statement of statementLists(node)) {
        if (!isAstRecord(statement)) continue;
        const line = lineNumber(statement.start, starts);
        const expression = pending.get(line);
        if (expression === undefined) continue;
        pending.delete(line);
        sites.push({ offset: statement.start, id: `${path}#L${line}`, expression });
      }
    },
    new WeakSet(),
  );
  return sites;
}

export function insertLogpoints(
  magicString: MagicStringLike,
  sites: readonly LogpointSite[],
  alias: string,
): void {
  for (const { offset, id, expression } of sites)
    magicString.appendLeft(offset, `${alias}(${JSON.stringify(id)}, () => (${expression}));\n`);
}

const STYLE_SKIPPED_METHODS = new Set(["child", "children", "trigger"]);
const STYLE_HIDDEN_ARGUMENT_METHODS = new Set(["when", "map"]);
const STYLE_ARGUMENT_LIMIT = 40;
const STYLE_LIMIT = 600;

type AttachmentCall = { receiver: AstRecord; method: "child" | "children" | "trigger" | "id" };
type BuilderCall = FactoryCall | AttachmentCall;

function astChildren(node: AstRecord): AstRecord[] {
  return Object.entries(node).flatMap(([key, value]) => {
    if (key === "parent") return [];
    if (Array.isArray(value)) return value.filter(isAstRecord);
    return isAstRecord(value) ? [value] : [];
  });
}

const BINDING_FIELDS: Readonly<Record<string, string>> = {
  AssignmentPattern: "left",
  Property: "value",
  RestElement: "argument",
  TSParameterProperty: "parameter",
};

function addPattern(scope: Scope, pattern: unknown): void {
  if (isIdentifier(pattern)) scope.names.add(pattern.name);
  else if (isAstRecord(pattern)) {
    if (pattern.type === "ArrayPattern" || pattern.type === "ObjectPattern")
      for (const part of astChildren(pattern)) addPattern(scope, part);
    else {
      const field = BINDING_FIELDS[pattern.type];
      if (field) addPattern(scope, pattern[field]);
    }
  }
}

const FUNCTION_SCOPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);
const LEXICAL_SCOPES = new Set([
  "BlockStatement",
  "CatchClause",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "SwitchStatement",
  "ClassDeclaration",
  "ClassExpression",
  "StaticBlock",
]);
const INNER_NAMES = new Set(["ClassDeclaration", "ClassExpression", "FunctionExpression"]);
const NAMED_DECLARATIONS = new Set([
  "FunctionDeclaration",
  "ClassDeclaration",
  "TSEnumDeclaration",
  "TSImportEqualsDeclaration",
]);

function collectDirectBindings(node: AstRecord, scope: Scope): void {
  if (NAMED_DECLARATIONS.has(node.type)) addPattern(scope, node.id);
  if (node.type !== "VariableDeclaration" || !Array.isArray(node.declarations)) return;
  const bindingScope = node.kind === "var" ? (scope.varScope ?? scope) : scope;
  for (const declaration of node.declarations)
    if (isAstRecord(declaration)) addPattern(bindingScope, declaration.id);
}

function nestedScope(node: AstRecord, outer: Scope): Scope {
  collectDirectBindings(node, outer);
  const functionScope = FUNCTION_SCOPES.has(node.type);
  if (!functionScope && !LEXICAL_SCOPES.has(node.type)) return outer;

  const scope: Scope = { parent: outer, names: new Set(), varScope: outer.varScope ?? outer };
  if (functionScope || node.type === "StaticBlock") scope.varScope = scope;
  if (node.type === "CatchClause") addPattern(scope, node.param);
  if (INNER_NAMES.has(node.type)) addPattern(scope, node.id);
  if (functionScope && Array.isArray(node.params))
    for (const parameter of node.params) addPattern(scope, parameter);
  return scope;
}

function collectScopedCalls(node: AstRecord, scope: Scope, calls: ScopedCall[]): void {
  if (node.type === "TSModuleDeclaration") {
    addPattern(scope, node.id);
    return;
  }
  const inner = nestedScope(node, scope);
  if (node.type === "CallExpression" && node.optional !== true)
    calls.push({ call: node, scope: inner });
  for (const child of astChildren(node)) collectScopedCalls(child, inner, calls);
}

function hostFactoryImport(value: unknown): { local: string; kind: string } | undefined {
  if (
    !isAstRecord(value) ||
    value.type !== "ImportSpecifier" ||
    value.importKind === "type" ||
    !isIdentifier(value.local)
  )
    return;
  const kind = importedName(value.imported);
  if (kind) return { local: value.local.name, kind };
}

function registeredFactoryKind(kind: string): string {
  return FACTORY_TAG_KIND.get(kind) ?? kind;
}

function importedFactories(program: AstRecord): Map<string, HostFactory> {
  const factories = new Map<string, HostFactory>();
  for (const node of astChildren(program)) {
    const module = productionImportSource(node);
    if (module !== "gpui-kit" && module !== "gpui-base") continue;
    if (node.importKind === "type" || !Array.isArray(node.specifiers)) continue;
    const functions = module === "gpui-kit" ? KIT_FACTORIES : BASE_FACTORIES;
    const components = module === "gpui-base" ? BASE_COMPONENTS : new Set<string>();
    for (const specifier of node.specifiers) {
      const binding = hostFactoryImport(specifier);
      if (!binding) continue;
      const { local, kind } = binding;
      if (functions.has(kind)) factories.set(local, { kind, member: false });
      if (components.has(kind))
        factories.set(local, { kind: registeredFactoryKind(kind), member: true });
    }
  }
  return factories;
}

function factoryName(
  factories: ReadonlyMap<string, HostFactory>,
  scope: Scope,
  identifier: unknown,
  member: boolean,
): string | undefined {
  if (!isIdentifier(identifier)) return;
  for (let current: Scope | undefined = scope; current; current = current.parent)
    if (current.names.has(identifier.name)) return;
  const factory = factories.get(identifier.name);
  if (factory?.member === member) return factory.kind;
}

function directMember(node: unknown): { receiver: AstRecord; name: string } | undefined {
  if (
    !isAstRecord(node) ||
    node.type !== "MemberExpression" ||
    node.computed !== false ||
    node.optional === true ||
    !isAstRecord(node.object) ||
    !isIdentifier(node.property)
  )
    return;
  return { receiver: node.object, name: node.property.name };
}

function styleStep(call: AstRecord, name: string, code: string): string | undefined {
  if (STYLE_SKIPPED_METHODS.has(name)) return;
  const args = Array.isArray(call.arguments) ? call.arguments.filter(isAstRecord) : [];
  const first = args[0];
  const last = args.at(-1);
  if (!first || !last) return `.${name}()`;
  if (name.startsWith("on_") || STYLE_HIDDEN_ARGUMENT_METHODS.has(name)) return `.${name}(…)`;
  const text = code.slice(first.start, last.end).replace(/\s+/g, " ");
  return `.${name}(${text.length > STYLE_ARGUMENT_LIMIT ? `${text.slice(0, STYLE_ARGUMENT_LIMIT)}…` : text})`;
}

function chainStyles(
  calls: readonly ScopedCall[],
  factories: ReadonlyMap<AstRecord, FactoryCall>,
  code: string,
): void {
  const steps = new Map<FactoryCall, { end: number; text: string }[]>();
  for (const { call } of calls) {
    const member = directMember(call.callee);
    if (!member) continue;
    const factory = factories.get(chainRoot(member.receiver));
    const text = factory ? styleStep(call, member.name, code) : undefined;
    if (!factory || !text) continue;
    const list = steps.get(factory) ?? [];
    list.push({ end: call.end, text });
    steps.set(factory, list);
  }
  for (const [factory, list] of steps) {
    const style = list
      .sort((left, right) => left.end - right.end)
      .map(({ text }) => text)
      .join("");
    factory.style = style.length > STYLE_LIMIT ? `${style.slice(0, STYLE_LIMIT)}…` : style;
  }
}

function singleArgument(call: AstRecord): AstRecord | undefined {
  if (!Array.isArray(call.arguments) || call.arguments.length !== 1) return;
  const [argument] = call.arguments;
  if (isAstRecord(argument) && argument.type !== "SpreadElement") return argument;
}

const UNWRAPPABLE_RECEIVERS = new Set(["Super", "SequenceExpression"]);

function hasOptionalLink(node: unknown): boolean {
  if (!isAstRecord(node)) return false;
  if (node.type !== "MemberExpression" && node.type !== "CallExpression") return false;
  return node.optional === true || hasOptionalLink(node.object ?? node.callee);
}

function attachmentCall(call: AstRecord): AttachmentCall | undefined {
  const member = directMember(call.callee);
  if (!member || UNWRAPPABLE_RECEIVERS.has(member.receiver.type) || !singleArgument(call)) return;
  if (hasOptionalLink(member.receiver)) return;
  const { receiver, name } = member;
  if (name === "child" || name === "children" || name === "trigger" || name === "id")
    return { receiver, method: name };
}

function factoryCall(
  factories: ReadonlyMap<string, HostFactory>,
  { call, scope }: ScopedCall,
): FactoryCall | undefined {
  const member = directMember(call.callee);
  const kind =
    member?.name === "new"
      ? factoryName(factories, scope, member.receiver, true)
      : factoryName(factories, scope, call.callee, false);
  if (kind) return { kind, call };
}

export function hasDebugUiInstrumentation(program: AstRecord): boolean {
  return astChildren(program).some(
    (node) =>
      productionImportSource(node) === DEBUG_RUNTIME &&
      Array.isArray(node.specifiers) &&
      node.specifiers.some(
        (specifier) =>
          isAstRecord(specifier) &&
          isIdentifier(specifier.local) &&
          (specifier.local.name.startsWith("__orcaObserveNativeBuilderLogpoint") ||
            specifier.local.name.startsWith("__orcaObserveNativeBuilderComponent")),
      ),
  );
}

function hasNativeBuilderInstrumentation(program: AstRecord): boolean {
  return astChildren(program).some(
    (node) =>
      productionImportSource(node) === DEBUG_RUNTIME &&
      Array.isArray(node.specifiers) &&
      node.specifiers.some(
        (specifier) =>
          isAstRecord(specifier) &&
          isIdentifier(specifier.local) &&
          specifier.local.name.startsWith("__orcaObserveNativeBuilder") &&
          OBSERVED_BUILDERS.has(importedName(specifier.imported) ?? ""),
      ),
  );
}

const OBSERVED_BUILDERS = new Set([
  "observeNativeBuilder",
  "observeNativeBuilderId",
  "observeNativeBuilderMethod",
]);

function scanBuilderCalls(program: AstRecord, code: string): BuilderCall[] {
  if (hasNativeBuilderInstrumentation(program)) return [];
  const factories = importedFactories(program);
  if (factories.size === 0) return [];

  const calls: ScopedCall[] = [];
  collectScopedCalls(program, { names: new Set() }, calls);
  const factoryCalls = new Map<AstRecord, FactoryCall>();
  for (const scoped of calls) {
    const factory = factoryCall(factories, scoped);
    if (factory) factoryCalls.set(scoped.call, factory);
  }
  chainStyles(calls, factoryCalls, code);
  return calls
    .reverse()
    .flatMap((scoped) => factoryCalls.get(scoped.call) ?? attachmentCall(scoped.call) ?? []);
}

type BuilderWrapper = { prefix: string; suffix: string };

function builderObservation(builder: BuilderCall, locationOf: (offset: number) => string) {
  if ("kind" in builder) {
    const args = [builder.kind, locationOf(builder.call.start)];
    if (builder.style) args.push(builder.style);
    return { node: builder.call, helper: "observeNativeBuilder", args };
  }
  if (builder.method === "id")
    return { node: builder.receiver, helper: "observeNativeBuilderId", args: [] };
  return { node: builder.receiver, helper: "observeNativeBuilderMethod", args: [builder.method] };
}

export function planNativeBuilderInstrumentation(
  program: AstRecord,
  code: string,
  locationOf: (offset: number) => string,
) {
  const wrappers = new Map<AstRecord, BuilderWrapper>();
  const bindings: [string, string][] = [];
  const builders = scanBuilderCalls(program, code);
  if (builders.length === 0) return { wrappers, bindings };

  const identifiers = new Set<string>();
  visitAst(
    program,
    (node) => {
      if (isIdentifier(node)) identifiers.add(node.name);
    },
    new WeakSet(),
  );
  const aliases = new Map<string, string>();
  for (const builder of builders) {
    const { node, helper, args } = builderObservation(builder, locationOf);
    const alias =
      aliases.get(helper) ??
      addAlias(helper, helper.replace("observe", "__orcaObserve"), identifiers, bindings);
    aliases.set(helper, alias);
    const inner = wrappers.get(node);
    const argumentsText = args.map((argument) => `, ${JSON.stringify(argument)}`).join("");
    wrappers.set(node, {
      prefix: `${alias}(${inner?.prefix ?? ""}`,
      suffix: `${inner?.suffix ?? ""}${argumentsText})`,
    });
  }
  return { wrappers, bindings };
}

function exportedIdLiterals(path: string): [string, string][] {
  const parsed = parseSync(path, readFileSync(path, "utf8"));
  const literals: [string, string][] = [];
  for (const declaration of parsed.program.body) {
    if (
      declaration.type !== "ExportNamedDeclaration" ||
      declaration.declaration?.type !== "VariableDeclaration"
    )
      continue;
    for (const binding of declaration.declaration.declarations) {
      if (
        binding.id.type === "Identifier" &&
        binding.init?.type === "Literal" &&
        typeof binding.init.value === "string"
      )
        literals.push([binding.id.name, binding.init.value]);
    }
  }
  return literals;
}

export function componentTreeBuildOptions(root: string): {
  root: string;
  editor: string;
  sourceFiles: string[];
  staticIds: string[];
  idPrefixes: string[];
} {
  const sourceFiles = [
    ...["src/app", "src/devtools/components", "src/devtools/models"].flatMap((directory) =>
      readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /(?:\.[cm]?tsx?|\.herdr)$/.test(entry.name))
        .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join("/")),
    ),
    "src/devtools/runtime/native-devtools.ts",
  ].sort();
  const directory = join(root, "src/settings/definitions/ui-ids");
  const ids = readdirSync(directory)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .flatMap((file) => exportedIdLiterals(join(directory, file)));
  return {
    root,
    editor: process.env.ORCA_DEVTOOLS_EDITOR ?? "code",
    sourceFiles,
    staticIds: ids.filter(([name]) => name.endsWith("_ID")).map(([, value]) => value),
    idPrefixes: ids.filter(([name]) => name.endsWith("_ID_PREFIX")).map(([, value]) => value),
  };
}
