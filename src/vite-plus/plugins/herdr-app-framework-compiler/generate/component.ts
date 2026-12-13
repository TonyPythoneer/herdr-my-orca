import { parse } from "@babel/parser";
import {
  compileNativeJsx,
  type NativeJsxMap,
  type NativeJsxSource,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/native-jsx/compile";
import type { BuildProfile } from "@/vite-plus/config/build-profile";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";
import type { HerdrSfc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/sfc";
import { lowerTemplate } from "@/vite-plus/plugins/herdr-app-framework-compiler/transform/directives";

export type ComponentKind = "view" | "function";
export type CompiledComponent = {
  code: string;
  map: NativeJsxMap;
  kind: ComponentKind;
  name: string;
  sources: NativeJsxSource[];
};

type BabelPosition = { line: number; column: number };
type BabelLoc = { start: BabelPosition; end: BabelPosition } | null | undefined;
type BabelNode = {
  type: string;
  start: number;
  end: number;
  loc?: BabelLoc;
  [key: string]: unknown;
};

type Context = { file: string; line: number; kind: ComponentKind };

function failAt(context: Context, node: BabelNode, text: string): never {
  const start = node.loc?.start;
  const line = start ? context.line + start.line - 1 : context.line;
  const column = start ? start.column + 1 : 1;
  throw new HerdrCompileError(context.file, line, column, text);
}

function isNode(value: unknown): value is BabelNode {
  return (
    !!value &&
    typeof value === "object" &&
    "type" in value &&
    typeof (value as { type: unknown }).type === "string"
  );
}

function walk(value: unknown, visit: (node: BabelNode) => void, seen: Set<object>): void {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, visit, seen);
    }
    return;
  }
  if (isNode(value)) {
    visit(value);
  }
  for (const child of Object.values(value)) {
    walk(child, visit, seen);
  }
}

function scriptCode(sfc: HerdrSfc): string {
  return sfc.script?.content ?? "";
}

function isShadowScope(node: BabelNode): boolean {
  return (
    node.type === "FunctionDeclaration" ||
    node.type === "FunctionExpression" ||
    node.type === "ArrowFunctionExpression" ||
    node.type === "ClassDeclaration" ||
    node.type === "ClassExpression" ||
    node.type === "CatchClause" ||
    node.type === "ForStatement" ||
    node.type === "ForInStatement" ||
    node.type === "ForOfStatement"
  );
}

function patternChildren(pattern: BabelNode): BabelNode[] {
  if (pattern.type === "ObjectPattern") {
    return ((pattern.properties ?? []) as BabelNode[]).map((child) =>
      child.type === "ObjectProperty" ? (child.value as BabelNode) : child,
    );
  }
  if (pattern.type === "ArrayPattern") {
    return (pattern.elements ?? []) as BabelNode[];
  }
  if (pattern.type === "AssignmentPattern") {
    return [pattern.left as BabelNode];
  }
  if (pattern.type === "RestElement") {
    return [pattern.argument as BabelNode];
  }
  return [];
}

function collectPattern(pattern: BabelNode | undefined, names: Set<string>): void {
  if (!pattern) {
    return;
  }
  if (pattern.type === "Identifier" && typeof pattern.name === "string") {
    names.add(pattern.name);
    return;
  }
  for (const child of patternChildren(pattern)) {
    collectPattern(child, names);
  }
}

function collectBinding(pattern: BabelNode | undefined, names: Set<string>): void {
  if (!pattern) {
    return;
  }
  if (pattern.type === "VariableDeclaration") {
    for (const declarator of (pattern.declarations ?? []) as BabelNode[]) {
      collectPattern(declarator.id as BabelNode, names);
    }
    return;
  }
  collectPattern(pattern, names);
}

function paramBindingsOf(node: BabelNode): BabelNode[] {
  if (
    node.type === "ArrowFunctionExpression" ||
    node.type === "FunctionExpression" ||
    node.type === "FunctionDeclaration"
  ) {
    return (node.params ?? []) as BabelNode[];
  }
  return [];
}

function loopBindingOf(node: BabelNode): BabelNode | undefined {
  if (
    node.type === "ForStatement" ||
    node.type === "ForInStatement" ||
    node.type === "ForOfStatement"
  ) {
    return (node.init ?? node.left) as BabelNode | undefined;
  }
  return undefined;
}

function boundNamesOf(node: BabelNode): Set<string> {
  const names = new Set<string>();
  for (const param of paramBindingsOf(node)) {
    collectPattern(param, names);
  }
  if (node.type === "CatchClause") {
    collectPattern(node.param as BabelNode, names);
  }
  collectBinding(node, names);
  collectBinding(loopBindingOf(node), names);
  return names;
}

function ownRangeOf(
  node: BabelNode,
  names: ReadonlySet<string>,
  bound: ReadonlySet<string>,
): { start: number; end: number } | undefined {
  if (node.type !== "Identifier" || typeof node.name !== "string") {
    return undefined;
  }
  if (!names.has(node.name) || bound.has(node.name)) {
    return undefined;
  }
  return { start: node.start, end: node.end };
}

function blockedFor(node: BabelNode, blocked: ReadonlySet<string>): Set<string> {
  const next = new Set(blocked);
  if (isShadowScope(node) || node.type === "VariableDeclaration") {
    for (const name of boundNamesOf(node)) {
      next.add(name);
    }
  }
  return next;
}

const SKIPPED_CHILD_KEYS = new Set([
  "loc",
  "start",
  "end",
  "typeAnnotation",
  "typeParameters",
  "typeArguments",
  "returnType",
  "implements",
]);
const TYPE_ONLY_STATEMENTS = new Set([
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
  "TSDeclareFunction",
]);
const MEMBER_TYPES = new Set(["MemberExpression", "OptionalMemberExpression"]);
const OBJECT_ENTRY_TYPES = new Set(["ObjectProperty", "ObjectMethod"]);
const NAMED_ENTRY_TYPES = new Set([
  "TSPropertySignature",
  "TSMethodSignature",
  "TSEnumMember",
  "ClassProperty",
  "ClassMethod",
  "ClassPrivateProperty",
  "ClassPrivateMethod",
]);

function isNamedChild(node: BabelNode, key: string): boolean {
  return NAMED_ENTRY_TYPES.has(node.type) && (key === "key" || key === "id") && !node.computed;
}

function isSkippedChild(node: BabelNode, key: string): boolean {
  if (SKIPPED_CHILD_KEYS.has(key)) {
    return true;
  }
  if (MEMBER_TYPES.has(node.type) && key === "property" && !node.computed) {
    return true;
  }
  if (OBJECT_ENTRY_TYPES.has(node.type) && key === "key" && !node.computed) {
    return true;
  }
  return isNamedChild(node, key) || (node.type === "TSQualifiedName" && key === "right");
}

type StateReplacement = { start: number; end: number; text?: string };

function shorthandReplacement(
  node: BabelNode,
  names: ReadonlySet<string>,
  bound: ReadonlySet<string>,
): StateReplacement | undefined {
  if (node.type !== "ObjectProperty" || node.shorthand !== true) {
    return undefined;
  }
  const value = node.value as BabelNode | undefined;
  const key = node.key as BabelNode | undefined;
  if (!value || !key || value.type !== "Identifier" || typeof value.name !== "string") {
    return undefined;
  }
  if (!names.has(value.name) || bound.has(value.name)) {
    return undefined;
  }
  return { start: key.start, end: value.end, text: `${value.name}: this.${value.name}` };
}

function addDeclaredNames(statement: BabelNode, bound: Set<string>): void {
  if (statement.type === "VariableDeclaration") {
    for (const name of boundNamesOf(statement)) {
      bound.add(name);
    }
    return;
  }
  if (statement.type === "FunctionDeclaration" || statement.type === "ClassDeclaration") {
    const id = statement.id as BabelNode | undefined;
    if (id && typeof id.name === "string") {
      bound.add(id.name);
    }
  }
}

function blockRanges(
  statements: BabelNode[],
  names: ReadonlySet<string>,
  seen: Set<object>,
  blocked: ReadonlySet<string>,
): StateReplacement[] {
  const current = new Set(blocked);
  const ranges: StateReplacement[] = [];
  for (const statement of statements) {
    ranges.push(...stateRangesIn(statement, names, seen, current));
    addDeclaredNames(statement, current);
  }
  return ranges;
}

function nodeRanges(
  node: BabelNode,
  names: ReadonlySet<string>,
  seen: Set<object>,
  blocked: ReadonlySet<string>,
): StateReplacement[] {
  const bound = blockedFor(node, blocked);
  const shorthand = shorthandReplacement(node, names, bound);
  if (shorthand) {
    return [shorthand];
  }
  const own = ownRangeOf(node, names, bound);
  const childRanges = Object.entries(node)
    .filter(([key]) => !isSkippedChild(node, key))
    .flatMap(([, child]) => stateRangesIn(child, names, seen, bound));
  return own ? [own, ...childRanges] : childRanges;
}

function stateRangesIn(
  value: unknown,
  names: ReadonlySet<string>,
  seen: Set<object>,
  blocked: ReadonlySet<string>,
): StateReplacement[] {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return [];
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.flatMap((item) => stateRangesIn(item, names, seen, blocked));
  }
  const node = value as BabelNode;
  if (!isNode(node)) {
    return Object.values(value).flatMap((child) => stateRangesIn(child, names, seen, blocked));
  }
  if (TYPE_ONLY_STATEMENTS.has(node.type)) {
    return [];
  }
  if (node.type === "BlockStatement" || node.type === "Program" || node.type === "StaticBlock") {
    return blockRanges((node.body ?? []) as BabelNode[], names, seen, blocked);
  }
  return nodeRanges(node, names, seen, blocked);
}

function rewriteStateRefs(code: string, names: ReadonlySet<string>): string {
  if (names.size === 0 || code.trim() === "") {
    return code;
  }
  let ast: BabelNode;
  try {
    ast = parse(code, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
    }) as unknown as BabelNode;
  } catch {
    return code;
  }
  const ranges = stateRangesIn(ast, names, new Set(), new Set()).sort((a, b) => a.start - b.start);
  let result = "";
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) {
      continue;
    }
    result +=
      code.slice(cursor, range.start) +
      (range.text ?? "this." + code.slice(range.start, range.end));
    cursor = range.end;
  }
  return result + code.slice(cursor);
}

function parseScript(code: string, context: Context): BabelNode[] {
  let program: BabelNode;
  try {
    const ast = parse(code, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
    }) as unknown as BabelNode;
    program = ast.program as BabelNode;
  } catch (error) {
    const babelError = error as { loc?: BabelPosition | null; message?: string };
    if (babelError.loc) {
      const line = context.line + babelError.loc.line - 1;
      throw new HerdrCompileError(
        context.file,
        line,
        babelError.loc.column + 1,
        babelError.message ?? "invalid script",
      );
    }
    throw new HerdrCompileError(context.file, context.line, 1, "invalid script");
  }
  return (program.body as BabelNode[] | undefined) ?? [];
}

function callName(node: BabelNode): string | undefined {
  if (node.type !== "CallExpression" && node.type !== "OptionalCallExpression") {
    return undefined;
  }
  const callee = node.callee as BabelNode | undefined;
  if (!callee || callee.type !== "Identifier" || typeof callee.name !== "string") {
    return undefined;
  }
  return callee.name;
}

function isMacroCall(node: BabelNode | undefined): boolean {
  if (!node) {
    return false;
  }
  const name = callName(node);
  return name === "defineProps" || name === "defineEmits";
}

function checkCall(node: BabelNode, context: Context): void {
  const name = callName(node);
  if (!name) {
    return;
  }
  if (name === "defineProps" || name === "defineEmits") {
    if (!node.typeParameters) {
      failAt(context, node, `${name} needs a type literal`);
    }
    return;
  }
  if (name === "emit") {
    failAt(context, node, "emit is only allowed inside a native event handler");
  }
  if (context.kind !== "function") {
    return;
  }
  if (name === "onInit") {
    failAt(context, node, "onInit is only allowed in View Components");
  }
  if (name === "onClose") {
    failAt(context, node, "onClose is only allowed in View Components");
  }
  if (name === "createAsyncState") {
    failAt(context, node, "createAsyncState is only allowed in View Components");
  }
}

function checkStatement(statement: BabelNode, context: Context): void {
  if (
    context.kind === "function" &&
    statement.type === "VariableDeclaration" &&
    (statement.kind === "let" || statement.kind === "var")
  ) {
    failAt(
      context,
      statement,
      "function Components cannot hold state; bind this Component to a role or move the state to its View",
    );
  }
  walk(
    statement,
    (node) => {
      checkCall(node, context);
    },
    new Set(),
  );
}

function slice(code: string, node: BabelNode): string {
  return code.slice(node.start, node.end);
}

function declarationsOf(statement: BabelNode): BabelNode[] {
  return (statement.declarations as BabelNode[] | undefined) ?? [];
}

function declarationText(code: string, statement: BabelNode): string | null {
  if (statement.type !== "VariableDeclaration") {
    return slice(code, statement);
  }
  const kept = declarationsOf(statement).filter(
    (declarator) => !isMacroCall(declarator.init as BabelNode | undefined),
  );
  if (kept.length === 0) {
    return null;
  }
  return `${statement.kind as string} ${kept.map((declarator) => slice(code, declarator)).join(", ")};`;
}

function declaratorName(declarator: BabelNode): string | undefined {
  const id = declarator.id as BabelNode | undefined;
  if (!id || id.type !== "Identifier" || typeof id.name !== "string") {
    return undefined;
  }
  return id.name;
}

function exportsText(code: string, statements: BabelNode[]): string {
  return statements
    .filter(
      (statement) =>
        statement.type === "ExportNamedDeclaration" || statement.type === "ExportAllDeclaration",
    )
    .map((statement) => slice(code, statement))
    .join("\n");
}

function importsText(code: string, statements: BabelNode[]): string {
  return statements
    .filter((statement) => statement.type === "ImportDeclaration")
    .map((statement) => slice(code, statement))
    .join("\n");
}

function functionModule(sfc: HerdrSfc, code: string, statements: BabelNode[], jsx: string): string {
  const body = statements
    .filter(
      (statement) =>
        statement.type !== "ImportDeclaration" &&
        statement.type !== "ExportNamedDeclaration" &&
        statement.type !== "ExportAllDeclaration",
    )
    .map((statement) => declarationText(code, statement))
    .filter((text): text is string => text !== null)
    .join("\n");
  const parts = [
    importsText(code, statements),
    exportsText(code, statements),
    `export default function ${sfc.name}(props) {`,
    body,
    `return (${jsx});`,
    "}",
  ];
  return parts.filter((part) => part.trim() !== "").join("\n");
}

function stateNamesOf(statements: BabelNode[]): Set<string> {
  const names = new Set<string>();
  for (const statement of statements) {
    if (
      statement.type === "VariableDeclaration" &&
      (statement.kind === "let" || statement.kind === "var")
    ) {
      for (const declarator of declarationsOf(statement)) {
        if (isMacroCall(declarator.init as BabelNode | undefined)) {
          continue;
        }
        const name = declaratorName(declarator);
        if (name) {
          names.add(name);
        }
      }
    }
  }
  return names;
}

function isStateStatement(statement: BabelNode): boolean {
  return (
    statement.type === "VariableDeclaration" &&
    (statement.kind === "let" || statement.kind === "var")
  );
}

function viewMethodNamesOf(statements: BabelNode[]): Set<string> {
  const names = new Set<string>();
  const imported = new Set<string>();
  for (const statement of statements) {
    if (statement.type === "FunctionDeclaration") {
      const id = statement.id as BabelNode | undefined;
      if (id && typeof id.name === "string") {
        names.add(id.name);
      }
    }
    if (statement.type === "ImportDeclaration") {
      for (const specifier of (statement.specifiers ?? []) as BabelNode[]) {
        const local = specifier.local as BabelNode | undefined;
        if (local && typeof local.name === "string") {
          imported.add(local.name);
        }
      }
    }
  }
  for (const name of imported) {
    names.delete(name);
  }
  return names;
}

function viewMethodParams(code: string, statement: BabelNode): string {
  return ((statement.params ?? []) as BabelNode[]).map((param) => slice(code, param)).join(", ");
}

function rewrittenBodyInner(rewritten: string): string {
  const fallback = rewritten.slice(rewritten.indexOf("{") + 1, rewritten.lastIndexOf("}"));
  try {
    const ast = parse(rewritten, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
    }) as unknown as BabelNode;
    const program = ast.program as BabelNode | undefined;
    const declaration = (program?.body as BabelNode[] | undefined)?.[0];
    const body = declaration?.body as BabelNode | undefined;
    if (body && typeof body.start === "number" && typeof body.end === "number") {
      return rewritten.slice(body.start + 1, body.end - 1);
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function viewMethodLines(
  code: string,
  statement: BabelNode,
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): string[] {
  const id = statement.id as BabelNode;
  const name = id.name as string;
  const body = statement.body as BabelNode | undefined;
  const bodyText = body ? slice(code, body) : "{}";
  const inner = bodyText.startsWith("{") ? bodyText.slice(1, -1) : bodyText;
  const asyncPrefix = statement.async === true ? "async " : "";
  const wrapped = `${asyncPrefix}function __method(${viewMethodParams(code, statement)}) {${inner}}`;
  const rewritten = rewriteMethodCalls(rewriteStateRefs(wrapped, stateNames), methodNames);
  const rewrittenInner = rewrittenBodyInner(rewritten);
  return [`${asyncPrefix}${name}(${viewMethodParams(code, statement)}) {${rewrittenInner}}`];
}

function viewMethodLinesOf(
  code: string,
  statements: BabelNode[],
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): string[] {
  return statements.flatMap((statement) =>
    statement.type === "FunctionDeclaration"
      ? viewMethodLines(code, statement, stateNames, methodNames)
      : [],
  );
}

function rewriteMethodCalls(code: string, methodNames: ReadonlySet<string>): string {
  if (methodNames.size === 0 || code.trim() === "") {
    return code;
  }
  let ast: BabelNode;
  try {
    ast = parse(code, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
    }) as unknown as BabelNode;
  } catch {
    return code;
  }
  const ranges: { start: number; end: number }[] = [];
  walk(
    ast,
    (node) => {
      const callee = node.callee as BabelNode | undefined;
      if (
        (node.type === "CallExpression" || node.type === "OptionalCallExpression") &&
        callee &&
        callee.type === "Identifier" &&
        typeof callee.name === "string" &&
        methodNames.has(callee.name)
      ) {
        ranges.push({ start: callee.start, end: callee.end });
      }
    },
    new Set(),
  );
  ranges.sort((a, b) => a.start - b.start);
  let result = "";
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) {
      continue;
    }
    result += code.slice(cursor, range.start) + "this." + code.slice(range.start, range.end);
    cursor = range.end;
  }
  return result + code.slice(cursor);
}

function stateFieldLines(
  code: string,
  statement: BabelNode,
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): { fields: string[]; patterns: BabelNode[] } {
  const fields: string[] = [];
  const patterns: BabelNode[] = [];
  for (const declarator of declarationsOf(statement)) {
    if (isMacroCall(declarator.init as BabelNode | undefined)) {
      continue;
    }
    const name = declaratorName(declarator);
    if (!name) {
      patterns.push(declarator);
      continue;
    }
    if (!stateNames.has(name)) {
      continue;
    }
    const init = declarator.init as BabelNode | undefined;
    if (init) {
      const prefix = `this.${name} = `;
      const rewrittenLine = rewriteMethodCalls(
        rewriteStateRefs(`${prefix}${slice(code, init)};`, stateNames),
        methodNames,
      );
      fields.push(`${name} = ${rewrittenLine.slice(prefix.length)}`);
    }
  }
  return { fields, patterns };
}

function stateFieldLinesFor(
  code: string,
  statements: BabelNode[],
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): { fields: string[]; patterns: string[] } {
  const fields: string[] = [];
  const patterns: string[] = [];
  for (const statement of statements) {
    if (!isStateStatement(statement)) {
      continue;
    }
    const collected = stateFieldLines(code, statement, stateNames, methodNames);
    fields.push(...collected.fields);
    if (collected.patterns.length > 0) {
      patterns.push(
        `${statement.kind as string} ${collected.patterns.map((declarator) => slice(code, declarator)).join(", ")};`,
      );
    }
  }
  return { fields, patterns };
}

function viewInitBody(
  code: string,
  statements: BabelNode[],
  stateNames: ReadonlySet<string>,
  registersClose: boolean,
): string[] {
  const initBody: string[] = ["const onInit = (callback: (cx: any) => void) => { callback(cx); };"];
  if (registersClose) {
    initBody.push(
      "const onClose = (callback: (cx: any) => void) => { this.__closeCallbacks.push(callback); };",
    );
  }
  for (const statement of statements) {
    if (statement.type === "ImportDeclaration") {
      continue;
    }
    if (statement.type === "ExportNamedDeclaration" || statement.type === "ExportAllDeclaration") {
      continue;
    }
    if (isStateStatement(statement)) {
      continue;
    }
    if (statement.type === "FunctionDeclaration") {
      continue;
    }
    const text = declarationText(code, statement);
    if (text) {
      initBody.push(text);
    }
  }
  return initBody;
}

function usesOnClose(statements: BabelNode[]): boolean {
  let found = false;
  for (const statement of statements) {
    walk(
      statement,
      (node) => {
        if (
          (node.type === "CallExpression" || node.type === "OptionalCallExpression") &&
          callName(node) === "onClose"
        ) {
          found = true;
        }
      },
      new Set(),
    );
  }
  return found;
}

function viewModule(sfc: HerdrSfc, code: string, statements: BabelNode[], jsx: string): string {
  const stateNames = stateNamesOf(statements);
  const methodNames = viewMethodNamesOf(statements);
  const registersClose = usesOnClose(statements);
  const stateFields = stateFieldLinesFor(code, statements, stateNames, methodNames);
  const rewrittenInit = viewInitBody(code, statements, stateNames, registersClose).map((line) =>
    rewriteMethodCalls(rewriteStateRefs(line, stateNames), methodNames),
  );
  const rewrittenPatterns = stateFields.patterns.map((line) =>
    rewriteMethodCalls(rewriteStateRefs(line, stateNames), methodNames),
  );
  const methods = viewMethodLinesOf(code, statements, stateNames, methodNames).map((line) =>
    rewriteMethodCalls(line, methodNames),
  );
  const parts = [
    importsText(code, statements),
    exportsText(code, statements),
    `export default class ${sfc.name} {`,
    ...(registersClose ? ["private __closeCallbacks: Array<(cx: any) => void> = [];"] : []),
    ...stateFields.fields,
    "init(props, cx) {",
    [...rewrittenPatterns, ...rewrittenInit].join("\n"),
    "}",
    "render(cx) {",
    `return (${rewriteMethodCalls(rewriteStateRefs(jsx, stateNames), methodNames)});`,
    "}",
    ...(registersClose
      ? [
          "async close(cx) { for (const callback of this.__closeCallbacks) { await callback(cx); } }",
        ]
      : []),
    ...methods,
    "}",
  ];
  return parts.filter((part) => part.trim() !== "").join("\n");
}

function rootExpression(jsx: string): string {
  const trimmed = jsx.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed.slice(1, -1);
  }
  return jsx;
}

export function compileComponent(
  sfc: HerdrSfc,
  options: { kind: ComponentKind; profile: BuildProfile; arity: ReadonlyMap<string, number> },
): CompiledComponent {
  const context: Context = {
    file: sfc.file,
    line: sfc.script?.line ?? 1,
    kind: options.kind,
  };
  const code = scriptCode(sfc);
  const statements = sfc.script ? parseScript(code, context) : [];
  for (const statement of statements) {
    checkStatement(statement, context);
  }
  const jsx = rootExpression(lowerTemplate(sfc));
  const moduleCode =
    options.kind === "view"
      ? viewModule(sfc, code, statements, jsx)
      : functionModule(sfc, code, statements, jsx);
  const compiled = compileNativeJsx(moduleCode, sfc.file, {
    profile: options.profile,
    layout: false,
    arity: options.arity,
    template:
      options.kind === "view"
        ? { marker: "render(cx)", enclosed: true }
        : { marker: `function ${sfc.name}(`, enclosed: true },
  });
  const diagnostic = compiled.diagnostics[0];
  if (diagnostic) {
    throw new HerdrCompileError(
      diagnostic.file,
      diagnostic.line,
      diagnostic.column,
      diagnostic.message,
    );
  }
  return {
    code: compiled.code,
    map: compiled.map,
    kind: options.kind,
    name: sfc.name,
    sources: compiled.sources,
  };
}
