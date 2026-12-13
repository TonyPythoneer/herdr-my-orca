import { parse } from "@babel/parser";
import { compileNativeJsx, type NativeJsxMap } from "@/vite-plus/compiler/native-jsx/compile";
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

function boundNamesOf(node: BabelNode): Set<string> {
  const names = new Set<string>();
  if (
    node.type === "ArrowFunctionExpression" ||
    node.type === "FunctionExpression" ||
    node.type === "FunctionDeclaration"
  ) {
    for (const param of (node.params ?? []) as BabelNode[]) {
      collectPattern(param, names);
    }
  }
  if (node.type === "CatchClause") {
    collectPattern(node.param as BabelNode, names);
  }
  if (node.type === "VariableDeclaration") {
    for (const declarator of (node.declarations ?? []) as BabelNode[]) {
      collectPattern(declarator.id as BabelNode, names);
    }
  }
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

function isSkippedChild(node: BabelNode, key: string): boolean {
  if (key === "loc" || key === "start" || key === "end") {
    return true;
  }
  const isMember = node.type === "MemberExpression" || node.type === "OptionalMemberExpression";
  if (isMember && key === "property" && !node.computed) {
    return true;
  }
  const isObjectEntry = node.type === "ObjectProperty" || node.type === "ObjectMethod";
  return isObjectEntry && key === "key" && !node.computed;
}

function stateRangesIn(
  value: unknown,
  names: ReadonlySet<string>,
  seen: Set<object>,
  blocked: ReadonlySet<string>,
): { start: number; end: number }[] {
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
  const bound = blockedFor(node, blocked);
  const own = ownRangeOf(node, names, bound);
  const childRanges = Object.entries(node)
    .filter(([key]) => !isSkippedChild(node, key))
    .flatMap(([, child]) => stateRangesIn(child, names, seen, bound));
  return own ? [own, ...childRanges] : childRanges;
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
    result += code.slice(cursor, range.start) + "this." + code.slice(range.start, range.end);
    cursor = range.end;
  }
  return result + code.slice(cursor);
}

function parseScript(code: string, context: Context): BabelNode[] {
  let program: BabelNode;
  try {
    const ast = parse(code, {
      sourceType: "module",
      plugins: ["typescript"],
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

function importsText(code: string, statements: BabelNode[]): string {
  return statements
    .filter((statement) => statement.type === "ImportDeclaration")
    .map((statement) => slice(code, statement))
    .join("\n");
}

function functionModule(sfc: HerdrSfc, code: string, statements: BabelNode[], jsx: string): string {
  const body = statements
    .filter((statement) => statement.type !== "ImportDeclaration")
    .map((statement) => declarationText(code, statement))
    .filter((text): text is string => text !== null)
    .join("\n");
  const parts = [
    importsText(code, statements),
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

function stateStatementLines(
  code: string,
  statement: BabelNode,
  stateNames: ReadonlySet<string>,
): string[] {
  const lines: string[] = [];
  const patterns: BabelNode[] = [];
  for (const declarator of declarationsOf(statement)) {
    if (isMacroCall(declarator.init as BabelNode | undefined)) {
      continue;
    }
    const name = declaratorName(declarator);
    if (name && stateNames.has(name)) {
      const init = declarator.init as BabelNode | undefined;
      lines.push(`this.${name} = ${init ? slice(code, init) : "undefined"};`);
    } else if (!name) {
      patterns.push(declarator);
    }
  }
  if (patterns.length > 0) {
    lines.push(
      `${statement.kind as string} ${patterns.map((declarator) => slice(code, declarator)).join(", ")};`,
    );
  }
  return lines;
}

function viewInitBody(
  code: string,
  statements: BabelNode[],
  stateNames: ReadonlySet<string>,
): string[] {
  const initBody: string[] = [
    "this.props = props;",
    "const onInit = (callback: (cx: any) => void) => { callback(cx); };",
    "const onClose = (callback: (cx: any) => void) => { this.__closeCallbacks.push(callback); };",
  ];
  for (const statement of statements) {
    if (statement.type === "ImportDeclaration") {
      continue;
    }
    if (isStateStatement(statement)) {
      initBody.push(...stateStatementLines(code, statement, stateNames));
      continue;
    }
    const text = declarationText(code, statement);
    if (text) {
      initBody.push(text);
    }
  }
  return initBody;
}

function viewModule(sfc: HerdrSfc, code: string, statements: BabelNode[], jsx: string): string {
  const stateNames = stateNamesOf(statements);
  const fields: string[] = [
    "private props: any;",
    "private __closeCallbacks: Array<(cx: any) => void> = [];",
    ...[...stateNames].map((field) => `private ${field}: any;`),
  ];
  const rewrittenInit = viewInitBody(code, statements, stateNames).map((line) =>
    rewriteStateRefs(line, stateNames),
  );
  const parts = [
    importsText(code, statements),
    `export default class ${sfc.name} {`,
    `constructor(props) { this.props = props; }`,
    fields.join("\n"),
    "init(props, cx) {",
    rewrittenInit.join("\n"),
    "}",
    "render(cx) {",
    "const props = this.props;",
    `return (${rewriteStateRefs(jsx, stateNames)});`,
    "}",
    "update(props) { this.props = props; }",
    "async close(cx) { for (const callback of this.__closeCallbacks) { await callback(cx); } }",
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
  return { code: compiled.code, map: compiled.map, kind: options.kind, name: sfc.name };
}
