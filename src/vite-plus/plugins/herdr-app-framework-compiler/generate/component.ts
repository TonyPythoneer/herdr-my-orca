import {
  compileNativeJsx,
  RUNTIME_MODULE,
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

import {
  oxcError,
  parseOxc,
  positionAt,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";

type Context = { file: string; line: number; kind: ComponentKind; code: string };

function failAt(context: Context, node: OxcNode, text: string): never {
  const position = positionAt(context.code, node.start);
  const line = context.line + position.line - 1;
  const column = position.column + 1;
  throw new HerdrCompileError(context.file, line, column, text);
}

function isNode(value: unknown): value is OxcNode {
  return (
    !!value &&
    typeof value === "object" &&
    "type" in value &&
    typeof (value as { type: unknown }).type === "string"
  );
}

function walk(value: unknown, visit: (node: OxcNode) => void, seen: Set<object>): void {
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

function isShadowScope(node: OxcNode): boolean {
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

function patternChildren(pattern: OxcNode): OxcNode[] {
  if (pattern.type === "ObjectPattern") {
    return ((pattern.properties ?? []) as OxcNode[]).map((child) =>
      child.type === "Property" ? (child.value as OxcNode) : child,
    );
  }
  if (pattern.type === "ArrayPattern") {
    return (pattern.elements ?? []) as OxcNode[];
  }
  if (pattern.type === "AssignmentPattern") {
    return [pattern.left as OxcNode];
  }
  if (pattern.type === "RestElement") {
    return [pattern.argument as OxcNode];
  }
  return [];
}

function collectPattern(pattern: OxcNode | undefined, names: Set<string>): void {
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

function collectBinding(pattern: OxcNode | undefined, names: Set<string>): void {
  if (!pattern) {
    return;
  }
  if (pattern.type === "VariableDeclaration") {
    for (const declarator of (pattern.declarations ?? []) as OxcNode[]) {
      collectPattern(declarator.id as OxcNode, names);
    }
    return;
  }
  collectPattern(pattern, names);
}

function paramBindingsOf(node: OxcNode): OxcNode[] {
  if (
    node.type === "ArrowFunctionExpression" ||
    node.type === "FunctionExpression" ||
    node.type === "FunctionDeclaration"
  ) {
    return (node.params ?? []) as OxcNode[];
  }
  return [];
}

function loopBindingOf(node: OxcNode): OxcNode | undefined {
  if (
    node.type === "ForStatement" ||
    node.type === "ForInStatement" ||
    node.type === "ForOfStatement"
  ) {
    return (node.init ?? node.left) as OxcNode | undefined;
  }
  return undefined;
}

function boundNamesOf(node: OxcNode): Set<string> {
  const names = new Set<string>();
  for (const param of paramBindingsOf(node)) {
    collectPattern(param, names);
  }
  if (node.type === "CatchClause") {
    collectPattern(node.param as OxcNode, names);
  }
  collectBinding(node, names);
  collectBinding(loopBindingOf(node), names);
  return names;
}

function ownRangeOf(
  node: OxcNode,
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

function blockedFor(node: OxcNode, blocked: ReadonlySet<string>): Set<string> {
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
const MEMBER_TYPES = new Set(["MemberExpression"]);
const OBJECT_ENTRY_TYPES = new Set(["Property"]);
const NAMED_ENTRY_TYPES = new Set([
  "TSPropertySignature",
  "TSMethodSignature",
  "TSEnumMember",
  "PropertyDefinition",
  "MethodDefinition",
]);

function isNamedChild(node: OxcNode, key: string): boolean {
  return NAMED_ENTRY_TYPES.has(node.type) && (key === "key" || key === "id") && !node.computed;
}

function isSkippedChild(node: OxcNode, key: string): boolean {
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
  node: OxcNode,
  names: ReadonlySet<string>,
  bound: ReadonlySet<string>,
): StateReplacement | undefined {
  if (node.type !== "Property" || node.shorthand !== true) {
    return undefined;
  }
  const value = node.value as OxcNode | undefined;
  const key = node.key as OxcNode | undefined;
  if (!value || !key || value.type !== "Identifier" || typeof value.name !== "string") {
    return undefined;
  }
  if (!names.has(value.name) || bound.has(value.name)) {
    return undefined;
  }
  return { start: key.start, end: value.end, text: `${value.name}: __view.${value.name}` };
}

function addDeclaredNames(statement: OxcNode, bound: Set<string>): void {
  if (statement.type === "VariableDeclaration") {
    for (const name of boundNamesOf(statement)) {
      bound.add(name);
    }
    return;
  }
  if (statement.type === "FunctionDeclaration" || statement.type === "ClassDeclaration") {
    const id = statement.id as OxcNode | undefined;
    if (id && typeof id.name === "string") {
      bound.add(id.name);
    }
  }
}

function blockRanges(
  statements: OxcNode[],
  names: ReadonlySet<string>,
  seen: Set<object>,
  blocked: ReadonlySet<string>,
): StateReplacement[] {
  const current = new Set(blocked);
  for (const statement of statements) addDeclaredNames(statement, current);
  return statements.flatMap((statement) => stateRangesIn(statement, names, seen, current));
}

function nodeRanges(
  node: OxcNode,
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
  const node = value as OxcNode;
  if (!isNode(node)) {
    return Object.values(value).flatMap((child) => stateRangesIn(child, names, seen, blocked));
  }
  if (TYPE_ONLY_STATEMENTS.has(node.type)) {
    return [];
  }
  if (node.type === "BlockStatement" || node.type === "Program" || node.type === "StaticBlock") {
    return blockRanges((node.body ?? []) as OxcNode[], names, seen, blocked);
  }
  return nodeRanges(node, names, seen, blocked);
}

function rewriteStateRefs(code: string, names: ReadonlySet<string>): string {
  if (names.size === 0 || code.trim() === "") {
    return code;
  }
  const parsed = parseOxc(code);
  if (parsed.errors.length > 0) return code;
  const ast = parsed.program as unknown as OxcNode;
  const ranges = stateRangesIn(ast, names, new Set(), new Set()).filter((range) => {
    const text = code.slice(range.start, range.end);
    return text === "__view" || !text.startsWith("__view.");
  });
  let result = "";
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) {
      continue;
    }
    result +=
      code.slice(cursor, range.start) +
      (range.text ?? "__view." + code.slice(range.start, range.end));
    cursor = range.end;
  }
  return result + code.slice(cursor);
}

function parseScript(code: string, context: Context): OxcNode[] {
  const parsed = parseOxc(code);
  const error = oxcError(code, parsed.errors);
  if (error) {
    throw new HerdrCompileError(
      context.file,
      context.line + error.line - 1,
      error.column + 1,
      error.message,
    );
  }
  return (parsed.program.body as OxcNode[] | undefined) ?? [];
}

function callName(node: OxcNode): string | undefined {
  if (node.type !== "CallExpression") {
    return undefined;
  }
  const callee = node.callee as OxcNode | undefined;
  if (!callee || callee.type !== "Identifier" || typeof callee.name !== "string") {
    return undefined;
  }
  return callee.name;
}

function isMacroCall(node: OxcNode | undefined): boolean {
  if (!node) {
    return false;
  }
  const name = callName(node);
  return name === "defineProps" || name === "defineEmits";
}

function checkCall(node: OxcNode, context: Context): void {
  const name = callName(node);
  if (!name) {
    return;
  }
  if (name === "defineProps" || name === "defineEmits") {
    if (!node.typeArguments) {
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

function checkStatement(statement: OxcNode, context: Context): void {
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

function slice(code: string, node: OxcNode): string {
  return code.slice(node.start, node.end);
}

function declarationsOf(statement: OxcNode): OxcNode[] {
  return (statement.declarations as OxcNode[] | undefined) ?? [];
}

function declarationText(code: string, statement: OxcNode): string | null {
  if (statement.type !== "VariableDeclaration") {
    return slice(code, statement);
  }
  const kept = declarationsOf(statement).filter(
    (declarator) => !isMacroCall(declarator.init as OxcNode | undefined),
  );
  if (kept.length === 0) {
    return null;
  }
  return `${statement.kind as string} ${kept.map((declarator) => slice(code, declarator)).join(", ")};`;
}

function declaratorName(declarator: OxcNode): string | undefined {
  const id = declarator.id as OxcNode | undefined;
  if (!id || id.type !== "Identifier" || typeof id.name !== "string") {
    return undefined;
  }
  return id.name;
}

function exportsText(code: string, statements: OxcNode[]): string {
  return statements
    .filter(
      (statement) =>
        statement.type === "ExportNamedDeclaration" || statement.type === "ExportAllDeclaration",
    )
    .map((statement) => slice(code, statement))
    .join("\n");
}

function importsText(code: string, statements: OxcNode[]): string {
  return statements
    .filter((statement) => statement.type === "ImportDeclaration")
    .map((statement) => slice(code, statement))
    .join("\n");
}

function functionModule(sfc: HerdrSfc, code: string, statements: OxcNode[], jsx: string): string {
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

type ThisContext = {
  names: ReadonlySet<string>;
  edits: StateReplacement[];
  seen: Set<object>;
};

function isBlock(node: OxcNode): boolean {
  return node.type === "BlockStatement" || node.type === "Program" || node.type === "StaticBlock";
}

function thisMemberName(node: OxcNode): string | undefined {
  const property = node.property as OxcNode | undefined;
  return typeof property?.name === "string" ? property.name : undefined;
}

function isThisOrViewMember(node: OxcNode): boolean {
  const object = node.object as OxcNode | undefined;
  return (
    node.type === "MemberExpression" &&
    !node.computed &&
    (object?.type === "ThisExpression" ||
      (object?.type === "Identifier" && object.name === "__view"))
  );
}

function memberEdit(node: OxcNode, text: string): StateReplacement {
  const object = node.object as OxcNode;
  const property = node.property as OxcNode;
  return { start: object.start, end: property.end, text };
}

function visitBlock(node: OxcNode, context: ThisContext, bound: ReadonlySet<string>): void {
  const current = new Set(bound);
  const statements = (node.body ?? []) as OxcNode[];
  for (const statement of statements) addDeclaredNames(statement, current);
  for (const statement of statements) visitThis(statement, context, current);
}

function visitThisChildren(node: OxcNode, context: ThisContext, bound: ReadonlySet<string>): void {
  const next = blockedFor(node, bound);
  for (const [key, child] of Object.entries(node)) {
    if (!isSkippedChild(node, key)) visitThis(child, context, next);
  }
}

function visitThisNode(node: OxcNode, context: ThisContext, bound: ReadonlySet<string>): boolean {
  if (node.type === "ClassDeclaration" || node.type === "ClassExpression") {
    return true;
  }
  if (isThisOrViewMember(node)) {
    const name = thisMemberName(node);
    if (name && context.names.has(name)) {
      const text = bound.has(name) ? `__view.${name}` : name;
      context.edits.push(memberEdit(node, text));
      return true;
    }
  }
  if (node.type === "ThisExpression") {
    context.edits.push({ start: node.start, end: node.end, text: "__view" });
    return true;
  }
  return false;
}

function visitThis(value: unknown, context: ThisContext, bound: ReadonlySet<string>): void {
  if (!value || typeof value !== "object" || context.seen.has(value)) {
    return;
  }
  context.seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) visitThis(item, context, bound);
    return;
  }
  if (!isNode(value)) {
    for (const child of Object.values(value)) visitThis(child, context, bound);
    return;
  }
  if (isBlock(value)) {
    visitBlock(value, context, bound);
    return;
  }
  if (!visitThisNode(value, context, bound)) visitThisChildren(value, context, bound);
}

function applyEdits(code: string, edits: StateReplacement[]): string {
  const sorted = [...edits].sort((a, b) => a.start - b.start);
  let result = "";
  let cursor = 0;
  for (const edit of sorted) {
    if (edit.start < cursor) continue;
    result += code.slice(cursor, edit.start) + (edit.text ?? "");
    cursor = edit.end;
  }
  return result + code.slice(cursor);
}

function rewriteThisRefs(
  code: string,
  names: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): string {
  void methodNames;
  if (code.trim() === "") return code;
  const parsed = parseOxc(code);
  if (parsed.errors.length > 0) return code;
  const context: ThisContext = { names, edits: [], seen: new Set() };
  visitThis(parsed.program as unknown as OxcNode, context, new Set());
  return applyEdits(code, context.edits);
}

function stateNamesOf(statements: OxcNode[]): Set<string> {
  const names = new Set<string>();
  for (const statement of statements) {
    if (
      statement.type === "VariableDeclaration" &&
      (statement.kind === "let" || statement.kind === "var")
    ) {
      for (const declarator of declarationsOf(statement)) {
        if (isMacroCall(declarator.init as OxcNode | undefined)) {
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

function isStateStatement(statement: OxcNode): boolean {
  return (
    statement.type === "VariableDeclaration" &&
    (statement.kind === "let" || statement.kind === "var")
  );
}

function viewMethodNamesOf(statements: OxcNode[]): Set<string> {
  const names = new Set<string>();
  const imported = new Set<string>();
  for (const statement of statements) {
    if (statement.type === "FunctionDeclaration") {
      const id = statement.id as OxcNode | undefined;
      if (id && typeof id.name === "string") {
        names.add(id.name);
      }
    }
    if (statement.type === "ImportDeclaration") {
      for (const specifier of (statement.specifiers ?? []) as OxcNode[]) {
        const local = specifier.local as OxcNode | undefined;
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

function viewMethodParams(code: string, statement: OxcNode): string {
  return ((statement.params ?? []) as OxcNode[]).map((param) => slice(code, param)).join(", ");
}

function rewrittenBodyInner(rewritten: string): string {
  const fallback = rewritten.slice(rewritten.indexOf("{") + 1, rewritten.lastIndexOf("}"));
  try {
    const parsed = parseOxc(rewritten);
    if (parsed.errors.length > 0) return fallback;
    const program = parsed.program as unknown as OxcNode;
    const declaration = (program.body as OxcNode[] | undefined)?.[0];
    const body = declaration?.body as OxcNode | undefined;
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
  statement: OxcNode,
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): string[] {
  const id = statement.id as OxcNode;
  const name = id.name as string;
  const body = statement.body as OxcNode | undefined;
  const bodyText = body ? slice(code, body) : "{}";
  const inner = bodyText.startsWith("{") ? bodyText.slice(1, -1) : bodyText;
  const asyncPrefix = statement.async === true ? "async " : "";
  const wrapped = `${asyncPrefix}function __method(${viewMethodParams(code, statement)}) {${inner}}`;
  const rewritten = rewriteThisRefs(
    rewriteMethodCalls(rewriteStateRefs(wrapped, stateNames), methodNames),
    stateNames,
    methodNames,
  );
  const rewrittenInner = rewrittenBodyInner(rewritten);
  return [`${asyncPrefix}${name}(${viewMethodParams(code, statement)}) {${rewrittenInner}}`];
}

function viewMethodLinesOf(
  code: string,
  statements: OxcNode[],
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
  const parsed = parseOxc(code);
  if (parsed.errors.length > 0) return code;
  const ast = parsed.program as unknown as OxcNode;
  const ranges: { start: number; end: number }[] = [];
  walk(
    ast,
    (node) => {
      const callee = node.callee as OxcNode | undefined;
      if (
        node.type === "CallExpression" &&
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
    result += code.slice(cursor, range.start) + "__view." + code.slice(range.start, range.end);
    cursor = range.end;
  }
  return result + code.slice(cursor);
}

function stateFieldLines(
  code: string,
  statement: OxcNode,
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): { fields: string[]; patterns: OxcNode[] } {
  const fields: string[] = [];
  const patterns: OxcNode[] = [];
  for (const declarator of declarationsOf(statement)) {
    if (isMacroCall(declarator.init as OxcNode | undefined)) {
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
    const init = declarator.init as OxcNode | undefined;
    if (init) {
      const rewritten = rewriteThisRefs(
        rewriteMethodCalls(rewriteStateRefs(slice(code, init), stateNames), methodNames),
        stateNames,
        methodNames,
      );
      fields.push(`${name} = ${rewritten};`);
    }
  }
  return { fields, patterns };
}

function stateFieldLinesFor(
  code: string,
  statements: OxcNode[],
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
  statements: OxcNode[],
  stateNames: ReadonlySet<string>,
  registersClose: boolean,
): string[] {
  const initBody: string[] = ["const onInit = (callback: (cx: any) => void) => { callback(cx); };"];
  if (registersClose) {
    initBody.push(
      "const onClose = (callback: (cx: any) => void) => { __closeCallbacks.push(callback); };",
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

function usesOnClose(statements: OxcNode[]): boolean {
  let found = false;
  for (const statement of statements) {
    walk(
      statement,
      (node) => {
        if (node.type === "CallExpression" && callName(node) === "onClose") {
          found = true;
        }
      },
      new Set(),
    );
  }
  return found;
}

function rewriteViewCode(
  code: string,
  stateNames: ReadonlySet<string>,
  methodNames: ReadonlySet<string>,
): string {
  return rewriteThisRefs(
    rewriteMethodCalls(rewriteStateRefs(code, stateNames), methodNames),
    stateNames,
    methodNames,
  );
}

function stateFieldsText(
  exposed: string[],
  profile: BuildProfile,
): { inline: string; after: string } {
  if (profile !== "production") {
    const inline = exposed
      .map((name) => `get ${name}() { return ${name}; }, set ${name}(value) { ${name} = value; },`)
      .join("\n");
    return { inline, after: "" };
  }
  if (exposed.length === 0) return { inline: "", after: "" };
  const fields = exposed.map((name) => `${name}: [() => ${name}, (value) => { ${name} = value; }]`);
  return { inline: "", after: `defineViewState(__view, { ${fields.join(", ")} });` };
}

function viewModule(
  sfc: HerdrSfc,
  code: string,
  statements: OxcNode[],
  jsx: string,
  profile: BuildProfile,
): string {
  const stateNames = stateNamesOf(statements);
  const methodNames = viewMethodNamesOf(statements);
  const registersClose = usesOnClose(statements);
  const stateFields = stateFieldLinesFor(code, statements, stateNames, methodNames);
  const rewrite = (line: string) => rewriteViewCode(line, stateNames, methodNames);
  const rewrittenInit = viewInitBody(code, statements, stateNames, registersClose).map(rewrite);
  const rewrittenPatterns = stateFields.patterns.map(rewrite);
  const methods = viewMethodLinesOf(code, statements, stateNames, methodNames).map((line) =>
    rewriteThisRefs(line, stateNames, methodNames),
  );
  const renderedJsx = rewrite(jsx);
  const exposed = [...stateNames].filter((name) => !methodNames.has(name));
  const fields = stateFieldsText(exposed, profile);
  const declarations = stateNames.size > 0 ? `let ${[...stateNames].join(", ")};` : "";
  const parts = [
    importsText(code, statements),
    fields.after ? `import { defineViewState } from "${RUNTIME_MODULE}";` : "",
    exportsText(code, statements),
    `const ${sfc.name} = function () {`,
    ...(registersClose ? ["const __closeCallbacks: Array<(cx: any) => void> = [];"] : []),
    ...(declarations ? [declarations] : []),
    "const __view: any = {",
    ...(registersClose ? ["__closeCallbacks,"] : []),
    fields.inline,
    "init(props, cx) {",
    [...rewrittenPatterns, ...rewrittenInit].join("\n"),
    "},",
    "render(cx) {",
    `return (${renderedJsx});`,
    "},",
    ...(registersClose
      ? ["async close(cx) { for (const callback of __closeCallbacks) { await callback(cx); } },"]
      : []),
    ...methods.map((line) => `${line},`),
    "};",
    fields.after,
    ...stateFields.fields,
    "return __view;",
    "};",
    `export default ${sfc.name};`,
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
    code: scriptCode(sfc),
  };
  const code = scriptCode(sfc);
  const statements = sfc.script ? parseScript(code, context) : [];
  for (const statement of statements) {
    checkStatement(statement, context);
  }
  const jsx = rootExpression(lowerTemplate(sfc));
  const moduleCode =
    options.kind === "view"
      ? viewModule(sfc, code, statements, jsx, options.profile)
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
