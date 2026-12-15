import MagicString from "magic-string";
import type { EncodedMap } from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/contract";
import {
  composeStageMaps,
  lookupOriginal,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/inspection/source-map";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import {
  DEBUG_RUNTIME,
  planNativeBuilderInstrumentation,
  RECORDER_RUNTIME,
} from "@/vite-plus/config/instrumentation";
import { NATIVE_TAGS, type NativeTagSpec } from "@/vite-plus/config/native-tags";
import {
  isNode,
  parseOxc,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { THEME_TOKENS } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/theme-tokens";
import {
  lowerStyle,
  type StyleApplicator,
  type StyleReader,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/style-lowering";

export type SfcDiagnostic = {
  rule: "R2" | "R3" | "R4" | "spread" | "unregistered" | "theme-token" | "style-static";
  file: string;
  line: number;
  column: number;
  message: string;
};

export type SfcMap = ReturnType<MagicString["generateMap"]>;

export type SfcSource = { id: string; start: number; inTemplate?: boolean };

export type SfcOptions = {
  profile: BuildProfile;
  layout: boolean;
  arity: ReadonlyMap<string, number>;
  readStyleFile?: StyleReader;
  template?: { marker: string; enclosed: boolean };
};

export type SfcResult = {
  code: string;
  map: SfcMap;
  diagnostics: SfcDiagnostic[];
  sources: SfcSource[];
};

export const RUNTIME_MODULE = "@/app/runtime/elements";
const THEME_MACRO = "$theme";
const THEME_ALIAS = "__theme";
const THEME_IMPORT = "theme as __orcaTheme";
const FUNCTION_TYPES = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
]);
const LAYOUT_RUNTIME_MODULE = "@/settings/layouts/jsx-runtime";
const LAYOUT_TAGS = new Set(["block", "column", "row", "stack"]);
const COMPONENT_TAG = /^[A-Z]/;
const FLAG_ARITY = 1;
const READ_TYPES = new Set(["Identifier", "MemberExpression"]);
const DYNAMIC_TYPES = new Set([
  "Identifier",
  "CallExpression",
  "MemberExpression",
  "ChainExpression",
  "ConditionalExpression",
  "LogicalExpression",
  "AwaitExpression",
]);

const LAYOUT_SIZE_PROPS = new Set([
  "w",
  "h",
  "size",
  "min_w",
  "min_h",
  "max_w",
  "max_h",
  "left",
  "top",
  "right",
  "bottom",
]);

type AstNode = OxcNode & Record<string, any>;

type PendingDiagnostic = { rule: SfcDiagnostic["rule"]; offset: number; message: string };

type CompileContext = {
  code: string;
  file: string;
  profile: BuildProfile;
  layout: boolean;
  arity: ReadonlyMap<string, number>;
  diagnostics: PendingDiagnostic[];
  imports: Map<string, Set<string>>;
  sources: SfcSource[];
  starts: number[];
  themeMap?: EncodedMap;
  themeUsed: boolean;
  templateRange?: { start: number; end: number };
  methodDepth: number;
  moduleNames: Set<string>;
  preludes: string[];
  readStyleFile?: StyleReader;
  builderWrappers?: ReturnType<typeof planNativeBuilderInstrumentation>["wrappers"];
};

type SourceEdit = { start: number; end: number; text: string };

type ThemeDiagnostic = { offset: number; message: string };

type ThemePass = {
  edits: SourceEdit[];
  diagnostics: ThemeDiagnostic[];
  used: boolean;
};

type ThemeState = ThemePass & { hoists: AstNode[] };

function themeMemberMessage(
  node: AstNode,
  isTypeScript: boolean,
  inFunction: boolean,
): string | undefined {
  if (isTypeScript) return "$theme is only available in .tsx files";
  if (node.computed) return "$theme does not support computed access; use a token name";
  const property = nameOf(node.property);
  if (!property || !THEME_TOKENS.has(property)) return `unknown theme token "${property ?? ""}"`;
  if (!inFunction) return "$theme can only be read inside a function";
  return undefined;
}

function handleThemeMember(
  node: AstNode,
  state: ThemeState,
  stack: AstNode[],
  isTypeScript: boolean,
): boolean {
  const object = node.object;
  if (!isNode(object) || object.type !== "Identifier" || object.name !== THEME_MACRO) return false;
  state.used = true;
  const message = themeMemberMessage(node, isTypeScript, stack.length > 0);
  if (message) {
    state.diagnostics.push({ offset: node.start, message });
    return true;
  }
  state.edits.push({ start: object.start, end: object.end, text: THEME_ALIAS });
  const fn = stack[stack.length - 1];
  if (!state.hoists.includes(fn)) state.hoists.push(fn);
  return true;
}

function visitTheme(
  value: unknown,
  state: ThemeState,
  stack: AstNode[],
  isTypeScript: boolean,
): void {
  if (Array.isArray(value)) {
    for (const item of value) visitTheme(item, state, stack, isTypeScript);
    return;
  }
  if (!isNode(value)) return;
  hoistStyleTheme(value, state, stack);
  if (handleThemeMember(value, state, stack, isTypeScript)) return;
  if (handleBareTheme(value, state, isTypeScript)) return;
  const isFunction = FUNCTION_TYPES.has(value.type) && isNode(value.body);
  if (isFunction) stack.push(value);
  visitChildren(value, state, stack, isTypeScript);
  if (isFunction) stack.pop();
}

function handleBareTheme(value: AstNode, state: ThemeState, isTypeScript: boolean): boolean {
  if (value.type !== "Identifier" || value.name !== THEME_MACRO) return false;
  state.used = true;
  state.diagnostics.push({
    offset: value.start,
    message: isTypeScript
      ? "$theme is only available in .tsx files"
      : "bare $theme is not supported; use $theme.<token>",
  });
  return true;
}

function hoistStyleTheme(value: AstNode, state: ThemeState, stack: AstNode[]): void {
  if (value.type !== "JSXAttribute" || nameOf(value.name) !== "style" || stack.length === 0) return;
  state.used = true;
  const fn = stack[stack.length - 1];
  if (!state.hoists.includes(fn)) state.hoists.push(fn);
}

function visitChildren(
  value: AstNode,
  state: ThemeState,
  stack: AstNode[],
  isTypeScript: boolean,
): void {
  for (const [key, child] of Object.entries(value)) {
    if (key === "parent" || key === "loc" || key === "range") continue;
    visitTheme(child, state, stack, isTypeScript);
  }
}

function hoistEdits(hoists: AstNode[]): SourceEdit[] {
  const edits: SourceEdit[] = [];
  for (const fn of hoists) {
    const body = fn.body as AstNode;
    if (body.type === "BlockStatement") {
      edits.push({
        start: body.start + 1,
        end: body.start + 1,
        text: ` const ${THEME_ALIAS} = __orcaTheme();`,
      });
      continue;
    }
    edits.push({
      start: body.start,
      end: body.start,
      text: `{ const ${THEME_ALIAS} = __orcaTheme(); return (`,
    });
    edits.push({ start: body.end, end: body.end, text: "); }" });
  }
  return edits;
}

function collectTheme(program: AstNode, isTypeScript: boolean): ThemePass {
  const state: ThemeState = { edits: [], diagnostics: [], used: false, hoists: [] };
  visitTheme(program.body, state, [], isTypeScript);
  state.edits.push(...hoistEdits(state.hoists));
  return state;
}

function prepareThemeSource(
  code: string,
  id: string,
  isTypeScript: boolean,
): { source: string; theme: ThemePass; map?: EncodedMap } {
  const parsed = parseOxc(code, isTypeScript ? "ts" : "tsx");
  const theme = collectTheme(parsed.program as unknown as AstNode, isTypeScript);
  if (theme.edits.length === 0) return { source: code, theme };
  const magic = new MagicString(code);
  for (const edit of theme.edits) {
    if (edit.start === edit.end) magic.appendLeft(edit.start, edit.text);
    else magic.overwrite(edit.start, edit.end, edit.text);
  }
  const map = magic.generateMap({ source: id, hires: true, includeContent: true });
  return { source: magic.toString(), theme, map: toEncoded(map) };
}

function toEncoded(map: SfcMap): EncodedMap {
  const raw = map as unknown as EncodedMap;
  return {
    version: 3,
    sources: raw.sources,
    names: raw.names,
    mappings: raw.mappings,
    sourcesContent: raw.sourcesContent,
    file: raw.file,
  };
}

function originalPosition(
  themeMap: EncodedMap | undefined,
  starts: number[],
  offset: number,
): { line: number; column: number } {
  const transformed = positionAt(starts, offset);
  if (!themeMap) return transformed;
  const original = lookupOriginal(themeMap, transformed.line, transformed.column - 1);
  if (!original) return transformed;
  return { line: original.line, column: original.column + 1 };
}

function childNodes(value: unknown): AstNode[] {
  return Array.isArray(value) ? value.filter(isNode) : [];
}

function nameOf(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (node.type === "JSXIdentifier" || node.type === "Identifier") return node.name as string;
  if (node.type === "JSXMemberExpression") {
    const object = nameOf(node.object);
    const property = nameOf(node.property);
    return object && property ? `${object}.${property}` : undefined;
  }
  return undefined;
}

function stringValue(node: unknown): string | undefined {
  return isNode(node) && typeof node.value === "string" ? (node.value as string) : undefined;
}

function lineStarts(code: string): number[] {
  const starts = [0];
  for (let offset = 0; offset < code.length; offset += 1)
    if (code[offset] === "\n") starts.push(offset + 1);
  return starts;
}

function lineIndex(starts: number[], offset: number): number {
  let index = 0;
  while (index + 1 < starts.length && starts[index + 1] <= offset) index += 1;
  return index;
}

function positionAt(starts: number[], offset: number): { line: number; column: number } {
  const line = lineIndex(starts, offset);
  return { line: line + 1, column: offset - starts[line] + 1 };
}

function report(
  ctx: CompileContext,
  rule: PendingDiagnostic["rule"],
  offset: number,
  message: string,
): void {
  ctx.diagnostics.push({ rule, offset, message });
}

function sourceId(
  ctx: Pick<CompileContext, "file" | "starts" | "themeMap">,
  offset: number,
): string {
  const { line, column } = originalPosition(ctx.themeMap, ctx.starts, offset);
  return `${ctx.file}#L${line}:C${column}`;
}

function addImport(ctx: CompileContext, source: string, name: string): void {
  const names = ctx.imports.get(source);
  if (names) names.add(name);
  else ctx.imports.set(source, new Set([name]));
}

function appendChildCall(ctx: CompileContext, el: string, value: string): string {
  if (ctx.profile === "debug") {
    addImport(ctx, DEBUG_RUNTIME, "observeAppendChild");
    return `observeAppendChild(${el}, ${value})`;
  }
  addImport(ctx, RUNTIME_MODULE, "appendChild");
  return `appendChild(${el}, ${value})`;
}

function factoryImport(factory: string): string {
  return factory.split(".")[0];
}

function jsxText(raw: string): string {
  const lines = raw.split(/\r\n|\r|\n/);
  let last = 0;
  for (let index = 0; index < lines.length; index += 1)
    if (/[^ \t]/.test(lines[index])) last = index;
  let text = "";
  for (let index = 0; index < lines.length; index += 1) {
    let line = lines[index].replace(/\t/g, " ");
    if (index > 0) line = line.replace(/^ +/, "");
    if (index < lines.length - 1) line = line.replace(/ +$/, "");
    if (!line) continue;
    text += index === last ? line : `${line} `;
  }
  return text;
}

function isUndefined(node: AstNode): boolean {
  return (
    (node.type === "Identifier" && node.name === "undefined") ||
    (node.type === "UnaryExpression" && node.operator === "void")
  );
}

function isNull(node: AstNode): boolean {
  return node.type === "Literal" && node.value === null;
}

function isArrayProducer(node: AstNode): boolean {
  if (node.type !== "CallExpression") return false;
  const callee = node.callee;
  if (!isNode(callee) || callee.type !== "MemberExpression") return false;
  const property = nameOf(callee.property);
  return property === "map" || property === "flatMap";
}

function renderRaw(ctx: CompileContext, node: AstNode): string {
  const edits: SourceEdit[] = [];
  collectEdits(node, ctx, edits);
  if (edits.length === 0) return ctx.code.slice(node.start, node.end);
  edits.sort((left, right) => left.start - right.start);
  let text = "";
  let cursor = node.start;
  for (const edit of edits) {
    text += ctx.code.slice(cursor, edit.start) + edit.text;
    cursor = edit.end;
  }
  return text + ctx.code.slice(cursor, node.end);
}

function renderArray(ctx: CompileContext, node: AstNode): string {
  const elements = childNodes(node.elements).map((element) => renderRaw(ctx, element));
  return `[${elements.join(", ")}]`;
}

function renderArgument(ctx: CompileContext, node: AstNode): string {
  if (node.type !== "ArrayExpression") return renderRaw(ctx, node);
  return childNodes(node.elements)
    .map((element) => renderRaw(ctx, element))
    .join(", ");
}

function attributeValue(ctx: CompileContext, attribute: AstNode): string {
  const value = attribute.value;
  if (!isNode(value)) return "true";
  if (value.type === "JSXExpressionContainer") return renderRaw(ctx, value.expression as AstNode);
  return renderRaw(ctx, value);
}

function isDynamic(node: AstNode): boolean {
  return DYNAMIC_TYPES.has(node.type);
}

function applyValueProp(
  ctx: CompileContext,
  expression: string,
  method: string,
  inner: AstNode,
  argument: string,
): string {
  if (inner.type === "ArrayExpression")
    return `${expression}.${method}(${renderArgument(ctx, inner)})`;
  if (!READ_TYPES.has(inner.type) && !isDynamic(inner))
    return `${expression}.${method}(${argument})`;
  addImport(ctx, RUNTIME_MODULE, "withProp");
  return `withProp(${expression}, "${method}", ${argument})`;
}

function applyProp(ctx: CompileContext, expression: string, attribute: AstNode): string {
  const method = nameOf(attribute.name);
  if (!method) return expression;
  const flag = ctx.arity.get(method) === FLAG_ARITY;
  const value = attribute.value;
  if (!isNode(value)) return `${expression}.${method}()`;
  if (value.type === "JSXExpressionContainer") {
    const inner = value.expression as AstNode;
    if (isUndefined(inner) || isNull(inner)) return expression;
    if (inner.type === "Literal") {
      if (typeof inner.value === "boolean") {
        if (!flag) return `${expression}.${method}(${String(inner.value)})`;
        return inner.value ? `${expression}.${method}()` : expression;
      }
      return `${expression}.${method}(${ctx.code.slice(inner.start, inner.end)})`;
    }
    if (flag) return `${expression}.when(${renderRaw(ctx, inner)}, (el) => el.${method}())`;
    return applyValueProp(ctx, expression, method, inner, renderArgument(ctx, inner));
  }
  return `${expression}.${method}(${renderRaw(ctx, value)})`;
}

function attachCall(
  ctx: CompileContext,
  expression: string,
  method: "child" | "children",
  value: string,
): string {
  if (ctx.profile !== "debug") return `${expression}.${method}(${value})`;
  addImport(ctx, DEBUG_RUNTIME, "observeNativeBuilderMethod");
  return `observeNativeBuilderMethod(${expression}, "${method}").${method}(${value})`;
}

function applyFragmentChild(ctx: CompileContext, expression: string, fragment: AstNode): string {
  const fragmentValue = fragmentArray(ctx, fragment);
  return fragmentValue.dynamic
    ? appendChildCall(ctx, expression, fragmentValue.value)
    : attachCall(ctx, expression, "children", fragmentValue.value);
}

function applyChildren(ctx: CompileContext, expression: string, children: AstNode[]): string {
  let result = expression;
  for (const child of children) result = applyChild(ctx, result, child);
  return result;
}

function attachElement(ctx: CompileContext, expression: string, node: AstNode): string {
  const name = nameOf((node.openingElement as AstNode).name);
  const rendered = renderElement(ctx, node);
  const isComponent =
    name !== undefined &&
    !NATIVE_TAGS[name] &&
    !(ctx.layout && LAYOUT_TAGS.has(name)) &&
    (COMPONENT_TAG.test(name) || name.includes("."));
  return isComponent
    ? appendChildCall(ctx, expression, rendered)
    : attachCall(ctx, expression, "child", rendered);
}

function applyChild(ctx: CompileContext, expression: string, child: AstNode): string {
  if (child.type === "JSXText") {
    const text = jsxText(child.value as string);
    return text ? `${expression}.child(${JSON.stringify(text)})` : expression;
  }
  if (child.type === "JSXElement") return attachElement(ctx, expression, child);
  if (child.type === "JSXFragment") return applyFragmentChild(ctx, expression, child);
  if (child.type === "JSXSpreadChild")
    return appendChildCall(ctx, expression, renderRaw(ctx, child.expression as AstNode));
  if (child.type !== "JSXExpressionContainer") return expression;
  return applyExpressionChild(ctx, expression, child.expression as AstNode, child.start);
}

function applyExpressionChild(
  ctx: CompileContext,
  expression: string,
  inner: AstNode,
  start: number,
): string {
  if (inner.type === "JSXElement") return attachElement(ctx, expression, inner);
  if (inner.type === "JSXFragment") return applyFragmentChild(ctx, expression, inner);
  if (isUndefined(inner) || isNull(inner)) return expression;
  if (inner.type === "Literal") {
    if (typeof inner.value === "boolean") return expression;
    return `${expression}.child(${ctx.code.slice(inner.start, inner.end)})`;
  }
  if (inner.type === "ArrayExpression") {
    if (childNodes(inner.elements).length === 1)
      report(ctx, "R3", start, "single-element array child; pass the element directly instead");
    return attachCall(ctx, expression, "children", renderArray(ctx, inner));
  }
  if (isArrayProducer(inner)) return attachCall(ctx, expression, "children", renderRaw(ctx, inner));
  return appendChildCall(ctx, expression, renderRaw(ctx, inner));
}

function fragmentEntries(
  ctx: CompileContext,
  node: AstNode,
): { entries: string[]; dynamic: boolean } {
  const entries: string[] = [];
  let dynamic = false;
  for (const child of childNodes(node.children)) {
    const entry = fragmentEntry(ctx, child);
    if (!entry) continue;
    entries.push(entry.value);
    dynamic = dynamic || entry.dynamic;
  }
  return { entries, dynamic };
}

function fragmentEntry(
  ctx: CompileContext,
  child: AstNode,
): { value: string; dynamic: boolean } | null {
  if (child.type === "JSXText") {
    const text = jsxText(child.value as string);
    return text ? { value: JSON.stringify(text), dynamic: false } : null;
  }
  if (child.type === "JSXElement") return { value: renderElement(ctx, child), dynamic: false };
  if (child.type === "JSXFragment") return fragmentArray(ctx, child);
  if (child.type === "JSXSpreadChild")
    return { value: renderRaw(ctx, child.expression as AstNode), dynamic: true };
  if (child.type !== "JSXExpressionContainer") return null;
  return expressionEntry(ctx, child.expression as AstNode);
}

function expressionEntry(
  ctx: CompileContext,
  inner: AstNode,
): { value: string; dynamic: boolean } | null {
  if (inner.type === "JSXElement") return { value: renderElement(ctx, inner), dynamic: false };
  if (inner.type === "JSXFragment") return fragmentArray(ctx, inner);
  if (isUndefined(inner) || isNull(inner)) return null;
  if (inner.type === "Literal") {
    if (typeof inner.value === "boolean") return null;
    return { value: ctx.code.slice(inner.start, inner.end), dynamic: false };
  }
  if (inner.type === "ArrayExpression") return { value: renderArray(ctx, inner), dynamic: true };
  return { value: renderRaw(ctx, inner), dynamic: true };
}

function fragmentArray(ctx: CompileContext, node: AstNode): { value: string; dynamic: boolean } {
  const { entries, dynamic } = fragmentEntries(ctx, node);
  return { value: `[${entries.join(", ")}]`, dynamic };
}

function reportRedundantWrapper(
  ctx: CompileContext,
  node: AstNode,
  name: string,
  attributes: AstNode[],
): void {
  const meaningful = childNodes(node.children).filter(
    (child) => child.type !== "JSXText" || jsxText(child.value as string) !== "",
  );
  if (attributes.length > 0 || meaningful.length !== 1 || meaningful[0].type !== "JSXElement")
    return;
  report(
    ctx,
    "R2",
    node.start,
    `redundant wrapper: <${name}> has no props and a single child element`,
  );
}

function renderLayout(
  ctx: CompileContext,
  name: string,
  attributes: AstNode[],
  children: AstNode[],
): string {
  addImport(ctx, LAYOUT_RUNTIME_MODULE, "jsx");
  const props = componentProps(ctx, attributes, componentChildren(ctx, children));
  const type = `type: "${name}"`;
  return `jsx("${name}", { ${props === "" ? type : `${type}, ${props}`} })`;
}

function renderElement(ctx: CompileContext, node: AstNode): string {
  const opening = node.openingElement as AstNode;
  const name = nameOf(opening.name);
  if (!name) return ctx.code.slice(node.start, node.end);
  const inTemplate =
    ctx.templateRange !== undefined &&
    node.start >= ctx.templateRange.start &&
    node.start < ctx.templateRange.end;
  ctx.sources.push({
    id: sourceId(ctx, node.start),
    start: node.start,
    ...(inTemplate ? { inTemplate: true } : {}),
  });
  const attributes = childNodes(opening.attributes);
  const children = childNodes(node.children);
  if (ctx.layout && LAYOUT_TAGS.has(name)) return renderLayout(ctx, name, attributes, children);
  const spec = NATIVE_TAGS[name];
  if (spec) return instrumentRender(ctx, node, renderTag(ctx, node, spec, attributes, children));
  if (COMPONENT_TAG.test(name) || name.includes("."))
    return instrumentRender(ctx, node, renderComponent(ctx, node, name, attributes, children));
  report(ctx, "unregistered", node.start, `<${name}> has no factory in the native tag registry`);
  return ctx.code.slice(node.start, node.end);
}

type FactoryArguments = { args: string[]; consumed: Set<AstNode> };

function factoryArguments(
  ctx: CompileContext,
  spec: NativeTagSpec,
  attributes: AstNode[],
): FactoryArguments {
  const consumed = new Set<AstNode>();
  const args: string[] = [];
  for (const argument of spec.args) {
    const attribute = attributes.find(
      (candidate) => candidate.type === "JSXAttribute" && nameOf(candidate.name) === argument,
    );
    if (!attribute) continue;
    consumed.add(attribute);
    args.push(attributeValue(ctx, attribute));
  }
  return { args, consumed };
}

function styling(
  ctx: CompileContext,
  expression: string,
  attributes: AstNode[],
  consumed: Set<AstNode>,
): string {
  let result = expression;
  for (const attribute of attributes) {
    if (consumed.has(attribute) || attribute.type !== "JSXAttribute") continue;
    result = applyProp(ctx, result, attribute);
  }
  return result;
}

function propsEntries(ctx: CompileContext, attributes: AstNode[], consumed: Set<AstNode>): string {
  const entries: string[] = [];
  for (const attribute of attributes) {
    if (consumed.has(attribute) || attribute.type !== "JSXAttribute") continue;
    const prop = nameOf(attribute.name);
    if (prop) entries.push(`["${prop}", ${attributeValue(ctx, attribute)}]`);
  }
  return `[${entries.join(", ")}]`;
}

function propsSummary(ctx: CompileContext, attributes: AstNode[], consumed: Set<AstNode>): string {
  return attributes
    .filter((attribute) => !consumed.has(attribute) && attribute.type === "JSXAttribute")
    .map((attribute) => `${nameOf(attribute.name)}=${attributeValue(ctx, attribute)}`)
    .join(" ");
}

function debugBuilder(
  ctx: CompileContext,
  node: AstNode,
  tag: Readonly<{ name: string; builder: string }>,
  attributes: AstNode[],
  consumed: Set<AstNode>,
): string {
  const id = sourceId(ctx, node.start);
  addImport(ctx, RUNTIME_MODULE, "applyNativeProps");
  addImport(ctx, DEBUG_RUNTIME, "overrideJsxProps");
  addImport(ctx, DEBUG_RUNTIME, "observeNativeBuilder");
  const semanticId = semanticIdArgument(ctx, attributes);
  return `observeNativeBuilder(applyNativeProps(${tag.builder}, overrideJsxProps("${id}", ${propsEntries(ctx, attributes, consumed)})), "${tag.name}", "${id}", ${JSON.stringify(propsSummary(ctx, attributes, consumed))}${semanticId ? `, ${semanticId}` : ""})`;
}

function semanticIdArgument(ctx: CompileContext, attributes: AstNode[]): string | undefined {
  const attribute = attributes.find(
    (candidate) => candidate.type === "JSXAttribute" && nameOf(candidate.name) === "id",
  );
  const value = attribute?.value;
  if (!isNode(value)) return undefined;
  if (value.type === "Literal") return renderRaw(ctx, value);
  const expression = value.type === "JSXExpressionContainer" ? value.expression : undefined;
  return isNode(expression) && READ_TYPES.has(expression.type) && expression.computed !== true
    ? renderRaw(ctx, expression)
    : undefined;
}

function instrumentRender(ctx: CompileContext, node: AstNode, expression: string): string {
  if (ctx.profile === "production") return expression;
  const id = sourceId(ctx, node.start);
  addImport(ctx, RECORDER_RUNTIME, "observeComponentRender");
  return `observeComponentRender("${id}", () => ${expression})`;
}

function isNonZeroNumber(node: AstNode): boolean {
  if (node.type === "UnaryExpression" && node.operator === "-" && isNode(node.argument))
    return isNonZeroNumber(node.argument as AstNode);
  return node.type === "Literal" && typeof node.value === "number" && node.value !== 0;
}

function rootIdentifier(node: AstNode): string | undefined {
  let current = node;
  while (current.type === "MemberExpression" && isNode(current.object))
    current = current.object as AstNode;
  return current.type === "Identifier" ? (current.name as string) : undefined;
}

function isFixedLayoutValue(ctx: CompileContext, node: AstNode): boolean {
  if (isNonZeroNumber(node)) return true;
  const root = rootIdentifier(node);
  return root !== undefined && ctx.moduleNames.has(root);
}

function reportLayoutLiterals(ctx: CompileContext, attributes: AstNode[]): void {
  if (ctx.methodDepth > 0 || !ctx.file.includes("src/app/")) return;
  for (const attribute of attributes) {
    const prop = attribute.type === "JSXAttribute" ? nameOf(attribute.name) : undefined;
    const value = attribute.value;
    if (!prop || !LAYOUT_SIZE_PROPS.has(prop) || !isNode(value)) continue;
    if (
      value.type !== "JSXExpressionContainer" ||
      !isFixedLayoutValue(ctx, value.expression as AstNode)
    )
      continue;
    report(
      ctx,
      "R4",
      attribute.start,
      `${prop} is a fixed value; take it from a parameter default`,
    );
  }
}

function renderTag(
  ctx: CompileContext,
  node: AstNode,
  spec: NativeTagSpec,
  attributes: AstNode[],
  children: AstNode[],
): string {
  const name = nameOf((node.openingElement as AstNode).name) ?? spec.factory;
  reportLayoutLiterals(ctx, attributes);
  if (attributes.some((attribute) => attribute.type === "JSXSpreadAttribute")) {
    report(
      ctx,
      "spread",
      node.start,
      `spread props are not supported on <${name}>; pass named props instead`,
    );
    return ctx.code.slice(node.start, node.end);
  }
  const { args, consumed } = factoryArguments(ctx, spec, attributes);
  const factoryBase = factoryImport(spec.factory);
  const factoryAlias =
    name !== factoryBase && ctx.moduleNames.has(factoryBase) && !ctx.moduleNames.has(name)
      ? name
      : factoryBase;
  addImport(
    ctx,
    spec.from,
    factoryAlias === factoryBase ? factoryBase : `${factoryBase} as ${factoryAlias}`,
  );
  const builder = `${factoryAlias}${spec.factory.slice(factoryBase.length)}(${args.join(", ")})`;
  const styleAttribute = attributes.find(
    (attribute) => attribute.type === "JSXAttribute" && nameOf(attribute.name) === "style",
  );
  if (styleAttribute) consumed.add(styleAttribute);
  const styled =
    ctx.profile === "debug"
      ? debugBuilder(ctx, node, { name, builder }, attributes, consumed)
      : styling(ctx, builder, attributes, consumed);
  const applied = styleAttribute ? applyStyleAttribute(ctx, styled, styleAttribute) : styled;
  const expression = applyChildren(ctx, applied, children);
  reportRedundantWrapper(ctx, node, name, attributes);
  return expression;
}

function runtimeStyle(
  ctx: CompileContext,
  expression: string,
  attribute: AstNode,
): string | undefined {
  const value = attribute.value as AstNode;
  const relowered = lowerStyle(
    {
      file: ctx.file,
      code: ctx.code,
      read: ctx.readStyleFile ?? (() => undefined),
      element: expression,
      themeAlias: "__orcaTheme()",
    },
    value.expression,
  );
  return "runtime" in relowered ? relowered.runtime : undefined;
}

function applyStyleAttribute(ctx: CompileContext, expression: string, attribute: AstNode): string {
  const value = attribute.value;
  if (!isNode(value) || value.type !== "JSXExpressionContainer") {
    report(ctx, "style-static", attribute.start, "style-static: style must be a {expression}");
    return expression;
  }
  const lowered = lowerStyle(
    {
      file: ctx.file,
      code: ctx.code,
      read: ctx.readStyleFile ?? (() => undefined),
      element: expression,
    },
    value.expression,
  );
  if ("diagnostic" in lowered) {
    report(ctx, "style-static", attribute.start + lowered.offset, lowered.diagnostic);
    return expression;
  }
  if ("chain" in lowered) return `${expression}${lowered.chain}`;
  if ("runtime" in lowered) {
    addImport(ctx, "@/app/runtime/styles", "applyStyle");
    if (ctx.themeUsed) return lowered.runtime;
    addImport(ctx, "herdr", THEME_IMPORT);
    return runtimeStyle(ctx, expression, attribute) ?? lowered.runtime;
  }
  return applicatorStyle(ctx, expression, lowered.applicator);
}

function applicatorStyle(
  ctx: CompileContext,
  expression: string,
  applicator: StyleApplicator,
): string {
  ctx.preludes.push(applicator.code);
  if (!ctx.themeUsed) addImport(ctx, "herdr", THEME_IMPORT);
  const args = [expression, ...applicator.params, ctx.themeUsed ? "__theme" : "__orcaTheme()"].join(
    ", ",
  );
  if (applicator.ui && applicator.runtime) {
    addImport(ctx, "@/app/runtime/styles", "applyStyle");
    return `${applicator.ui} === undefined ? ${applicator.name}(${args}) : ${applicator.runtime}`;
  }
  return `${applicator.name}(${args})`;
}

function componentChildren(ctx: CompileContext, children: AstNode[]): string[] {
  const entries: string[] = [];
  for (const child of children) {
    const entry = componentChild(ctx, child);
    if (entry !== null) entries.push(entry);
  }
  return entries;
}

function componentChild(ctx: CompileContext, child: AstNode): string | null {
  if (child.type === "JSXText") {
    const text = jsxText(child.value as string);
    return text ? JSON.stringify(text) : null;
  }
  if (child.type === "JSXElement") return renderElement(ctx, child);
  if (child.type === "JSXFragment") return fragmentArray(ctx, child).value;
  if (child.type === "JSXSpreadChild") return renderRaw(ctx, child.expression as AstNode);
  if (child.type !== "JSXExpressionContainer") return null;
  const entry = expressionEntry(ctx, child.expression as AstNode);
  return entry ? entry.value : null;
}

function renderComponent(
  ctx: CompileContext,
  node: AstNode,
  name: string,
  attributes: AstNode[],
  children: AstNode[],
): string {
  const props = componentProps(ctx, attributes, componentChildren(ctx, children));
  const call = props === "" ? `${name}({})` : `${name}({ ${props} })`;
  if (ctx.profile !== "debug") return call;
  addImport(ctx, DEBUG_RUNTIME, "observeComponent");
  return `((__p) => observeComponent("${name}", "${sourceId(ctx, node.start)}", ${name}, __p)(__p))(${props === "" ? "{}" : `{ ${props} }`})`;
}

function componentProps(
  ctx: CompileContext,
  attributes: AstNode[],
  children: string[] = [],
): string {
  const entries: string[] = [];
  for (const attribute of attributes) {
    if (attribute.type === "JSXSpreadAttribute") {
      entries.push(`...${renderRaw(ctx, attribute.argument as AstNode)}`);
      continue;
    }
    const prop = nameOf(attribute.name);
    if (!prop) continue;
    entries.push(`${prop}: ${attributeValue(ctx, attribute)}`);
  }
  if (children.length === 1) entries.push(`children: ${children[0]}`);
  else if (children.length > 1) entries.push(`children: [${children.join(", ")}]`);
  return entries.join(", ");
}

function methodScopeDepth(node: AstNode): number {
  return node.type === "ClassBody" || (node.type === "Property" && node.method === true) ? 1 : 0;
}

function collectEdits(value: unknown, ctx: CompileContext, edits: SourceEdit[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectEdits(item, ctx, edits);
    return;
  }
  if (!isNode(value)) return;
  const { start, end } = value;
  const wrapper = ctx.builderWrappers?.get(value);
  const scope = methodScopeDepth(value);
  ctx.methodDepth += scope;
  if (wrapper) edits.push({ start, end: start, text: wrapper.prefix });
  if (value.type === "JSXElement") {
    edits.push({ start, end, text: renderElement(ctx, value) });
  } else if (value.type === "JSXFragment") {
    edits.push({ start, end, text: fragmentArray(ctx, value).value });
  } else {
    for (const [key, child] of Object.entries(value))
      if (key !== "parent") collectEdits(child, ctx, edits);
  }
  if (wrapper) edits.push({ start: end, end, text: wrapper.suffix });
  ctx.methodDepth -= scope;
}

function collectBindings(node: unknown, names: Set<string>): void {
  if (!isNode(node)) return;
  if (node.type === "Identifier") {
    names.add(node.name as string);
    return;
  }
  if (node.type === "ObjectPattern") {
    for (const property of childNodes(node.properties))
      collectBindings(property.type === "Property" ? property.value : property, names);
    return;
  }
  if (node.type === "ArrayPattern") {
    for (const element of childNodes(node.elements)) collectBindings(element, names);
    return;
  }
  if (node.type === "RestElement") collectBindings(node.argument, names);
  if (node.type === "AssignmentPattern") collectBindings(node.left, names);
}

function exportedDeclaration(statement: AstNode): AstNode | undefined {
  if (statement.type !== "ExportDefaultDeclaration" && statement.type !== "ExportNamedDeclaration")
    return statement;
  return isNode(statement.declaration) ? statement.declaration : undefined;
}

function boundNameOf(node: unknown): string | undefined {
  if (!isNode(node) || typeof node.name !== "string") return undefined;
  return node.name as string;
}

function addImportNames(statement: AstNode, names: Set<string>): void {
  for (const specifier of childNodes(statement.specifiers)) {
    const local = boundNameOf(specifier.local);
    if (local) names.add(local);
  }
}

function addDeclarationNames(declaration: AstNode, names: Set<string>): void {
  if (declaration.type === "VariableDeclaration") {
    for (const declarator of childNodes(declaration.declarations))
      collectBindings(declarator.id, names);
    return;
  }
  if (declaration.type !== "FunctionDeclaration" && declaration.type !== "ClassDeclaration") return;
  const id = boundNameOf(declaration.id);
  if (id) names.add(id);
}

function boundNames(program: AstNode): Set<string> {
  const names = new Set<string>();
  for (const statement of childNodes(program.body)) {
    if (statement.type === "ImportDeclaration") {
      addImportNames(statement, names);
      continue;
    }
    const declaration = exportedDeclaration(statement);
    if (declaration) addDeclarationNames(declaration, names);
  }
  return names;
}

function importStatements(program: AstNode): { end: number; mergeable: Map<string, AstNode> } {
  let end = 0;
  const mergeable = new Map<string, AstNode>();
  for (const statement of childNodes(program.body)) {
    if (statement.type !== "ImportDeclaration") continue;
    end = statement.end;
    const source = stringValue(statement.source);
    if (!source || mergeable.has(source) || statement.importKind === "type") continue;
    const hasSpecifiers = childNodes(statement.specifiers).some(
      (specifier) => specifier.type === "ImportSpecifier",
    );
    if (hasSpecifiers) mergeable.set(source, statement);
  }
  return { end, mergeable };
}

function applyImports(magic: MagicString, program: AstNode, ctx: CompileContext): void {
  if (ctx.imports.size === 0) return;
  const bound = boundNames(program);
  const { end, mergeable } = importStatements(program);
  const lines: string[] = [];
  const sources = [...ctx.imports].sort(([left], [right]) => left.localeCompare(right));
  for (const [source, names] of sources) {
    const missing = [...names].filter((name) => !bound.has(name)).sort();
    if (missing.length === 0) continue;
    const target = mergeable.get(source);
    if (!target) {
      lines.push(`import { ${missing.join(", ")} } from "${source}";`);
      continue;
    }
    const specifiers = childNodes(target.specifiers);
    magic.appendLeft(specifiers[specifiers.length - 1].end, `, ${missing.join(", ")}`);
  }
  if (lines.length === 0) return;
  magic.appendLeft(end, end > 0 ? `\n${lines.join("\n")}` : `${lines.join("\n")}\n`);
}

function uniqueSources(sources: SfcSource[]): SfcSource[] {
  const seen = new Set<number>();
  return sources
    .slice()
    .sort((left, right) => left.start - right.start)
    .filter((source) => !seen.has(source.start) && seen.add(source.start));
}

function applyPreludes(magic: MagicString, program: AstNode, ctx: CompileContext): void {
  if (ctx.preludes.length === 0) return;
  const { end } = importStatements(program);
  magic.appendLeft(end, `\n${ctx.preludes.join("\n\n")}`);
}

function buildDiagnostics(
  theme: ThemePass,
  ctx: CompileContext,
  initialStarts: number[],
): SfcDiagnostic[] {
  const themeDiagnostics = theme.diagnostics.map((diagnostic) => ({
    rule: "theme-token" as const,
    file: ctx.file,
    ...positionAt(initialStarts, diagnostic.offset),
    message: diagnostic.message,
  }));
  const jsxDiagnostics = ctx.diagnostics
    .slice()
    .sort((left, right) => left.offset - right.offset)
    .map((diagnostic) => ({
      rule: diagnostic.rule,
      file: ctx.file,
      ...originalPosition(ctx.themeMap, ctx.starts, diagnostic.offset),
      message: diagnostic.message,
    }));
  return [...themeDiagnostics, ...jsxDiagnostics].sort(
    (left, right) => left.line - right.line || left.column - right.column,
  );
}

function templateRangeOf(
  code: string,
  template: SfcOptions["template"],
): { start: number; end: number } | undefined {
  if (!template) return undefined;
  const markerAt = code.indexOf(template.marker);
  if (markerAt < 0) return undefined;
  let start = markerAt + template.marker.length;
  if (template.enclosed) {
    const returned = code.indexOf("return (", markerAt);
    if (returned < 0) return undefined;
    start = returned + "return (".length;
  }
  const end = code.indexOf(");", start);
  return { start, end: end < 0 ? code.length : end };
}

export function compileSfc(code: string, id: string, options: SfcOptions): SfcResult {
  const isTypeScript = id.endsWith(".ts");
  const initialStarts = lineStarts(code);
  const { source: transformed, theme, map: themeMap } = prepareThemeSource(code, id, isTypeScript);
  const parsed = parseOxc(transformed, isTypeScript ? "ts" : "tsx");
  const program = parsed.program as unknown as AstNode;
  const starts = lineStarts(transformed);
  const builderPlan =
    options.profile === "debug"
      ? planNativeBuilderInstrumentation(program, code, (offset) =>
          sourceId({ file: id, starts, themeMap }, offset),
        )
      : undefined;
  const ctx: CompileContext = {
    code: transformed,
    file: id,
    profile: options.profile,
    layout: options.layout,
    arity: options.arity,
    diagnostics: [],
    imports: new Map(),
    sources: [],
    starts,
    themeMap,
    themeUsed: theme.used,
    templateRange: templateRangeOf(transformed, options.template),
    methodDepth: 0,
    moduleNames: boundNames(program),
    preludes: [],
    readStyleFile: options.readStyleFile,
    builderWrappers: builderPlan?.wrappers,
  };
  for (const [helper, alias] of builderPlan?.bindings ?? [])
    addImport(ctx, DEBUG_RUNTIME, `${helper} as ${alias}`);
  const magic = new MagicString(transformed);
  const edits: SourceEdit[] = [];
  collectEdits(program.body, ctx, edits);
  if (theme.used && !isTypeScript) addImport(ctx, "herdr", THEME_IMPORT);
  applyImports(magic, program, ctx);
  applyPreludes(magic, program, ctx);
  for (const { start, end, text } of edits) {
    if (start === end) magic.appendLeft(start, text);
    else magic.overwrite(start, end, text);
  }
  const jsxMap = magic.generateMap({ source: id, hires: "boundary", includeContent: true });
  const finalMap = themeMap ? composeStageMaps([toEncoded(jsxMap), themeMap]) : jsxMap;
  return {
    code: magic.toString(),
    map: finalMap as unknown as SfcMap,
    diagnostics: buildDiagnostics(theme, ctx, initialStarts),
    sources: uniqueSources(ctx.sources),
  };
}
