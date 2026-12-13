import { parseExpression } from "@babel/parser";
import type { SourceLocation } from "@vue/compiler-core";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import {
  hostEvent,
  KEY_EVENT_ELEMENTS,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/host-events";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";

type BabelPosition = { line: number; column: number };
type BabelLoc = { start: BabelPosition; end: BabelPosition } | null | undefined;
type BabelNode = {
  type: string;
  start: number;
  end: number;
  loc?: BabelLoc;
  [key: string]: unknown;
};

type EmitCall = { node: BabelNode; start: number; end: number; name: string };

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

function failAt(file: string, loc: SourceLocation, node: BabelNode, text: string): never {
  const start = node.loc?.start;
  if (!start) {
    throw new HerdrCompileError(file, loc.start.line, loc.start.column, text);
  }
  const line = loc.start.line + start.line - 1;
  const column = start.line === 1 ? loc.start.column + start.column : start.column + 1;
  throw new HerdrCompileError(file, line, column, text);
}

function parseTemplateExpression(expression: string, loc: SourceLocation, file: string): BabelNode {
  try {
    return parseExpression(expression, { plugins: ["typescript", "jsx"] }) as unknown as BabelNode;
  } catch (error) {
    const babelError = error as { loc?: BabelPosition | null; message?: string };
    if (babelError.loc) {
      const line = loc.start.line + babelError.loc.line - 1;
      const column =
        babelError.loc.line === 1
          ? loc.start.column + babelError.loc.column
          : babelError.loc.column + 1;
      throw new HerdrCompileError(file, line, column, babelError.message ?? "invalid expression");
    }
    throw new HerdrCompileError(file, loc.start.line, loc.start.column, "invalid expression");
  }
}

function isExecuteMember(node: BabelNode): boolean {
  if (node.type !== "MemberExpression" && node.type !== "OptionalMemberExpression") {
    return false;
  }
  const property = node.property as BabelNode | undefined;
  if (!property) {
    return false;
  }
  if (!node.computed) {
    return property.type === "Identifier" && property.name === "execute";
  }
  return property.type === "StringLiteral" && property.value === "execute";
}

function isExecuteCall(node: BabelNode): boolean {
  if (node.type !== "CallExpression" && node.type !== "OptionalCallExpression") {
    return false;
  }
  const callee = node.callee as BabelNode | undefined;
  return !!callee && callee.type === "Identifier" && callee.name === "execute";
}

function isExecute(node: BabelNode): boolean {
  return isExecuteMember(node) || isExecuteCall(node);
}

function emitCall(node: BabelNode, loc: SourceLocation, file: string): EmitCall | null {
  if (node.type !== "CallExpression" && node.type !== "OptionalCallExpression") {
    return null;
  }
  const callee = node.callee as BabelNode | undefined;
  if (!callee || callee.type !== "Identifier" || callee.name !== "emit") {
    return null;
  }
  const args = (node.arguments as BabelNode[] | undefined) ?? [];
  const first = args[0];
  if (!first || first.type !== "StringLiteral" || typeof first.value !== "string") {
    failAt(file, loc, node, "emit needs a string literal event name");
  }
  return { node, start: node.start, end: node.end, name: first.value as string };
}

function renderRange(code: string, calls: readonly EmitCall[], start: number, end: number): string {
  const top = calls
    .filter(
      (call) =>
        call.start >= start &&
        call.end <= end &&
        !calls.some(
          (other) =>
            other !== call &&
            other.start >= start &&
            other.end <= end &&
            other.start <= call.start &&
            other.end >= call.end &&
            (other.start < call.start || other.end > call.end),
        ),
    )
    .sort((a, b) => a.start - b.start);
  let result = "";
  let cursor = start;
  for (const call of top) {
    result += code.slice(cursor, call.start);
    const args = ((call.node.arguments as BabelNode[] | undefined) ?? []).slice(1);
    const parts = args.map((arg) => renderRange(code, calls, arg.start, arg.end));
    parts.push("cx");
    result += `props.on_${call.name}?.(${parts.join(", ")})`;
    cursor = call.end;
  }
  result += code.slice(cursor, end);
  return result;
}

export function validateHostEvent(
  tag: string,
  event: string,
  loc: SourceLocation,
  file: string,
): void {
  if (!Object.hasOwn(NATIVE_TAGS, tag)) {
    return;
  }
  if (!hostEvent(event)) {
    throw new HerdrCompileError(
      file,
      loc.start.line,
      loc.start.column,
      `${event} is not a Herdr event`,
    );
  }
  if ((event === "key_down" || event === "key_up") && !KEY_EVENT_ELEMENTS.has(tag)) {
    throw new HerdrCompileError(
      file,
      loc.start.line,
      loc.start.column,
      `${event} is not wired on ${tag}`,
    );
  }
}

export function transformExpression(
  expression: string,
  loc: SourceLocation,
  file: string,
  nativeHandler: boolean,
): string {
  if (expression.trim() === "") {
    return expression;
  }
  const ast = parseTemplateExpression(expression, loc, file);
  walk(
    ast,
    (node) => {
      if (isExecute(node)) {
        failAt(file, loc, node, "execute() is not allowed in templates");
      }
    },
    new Set(),
  );
  const calls: EmitCall[] = [];
  walk(
    ast,
    (node) => {
      const call = emitCall(node, loc, file);
      if (call) {
        calls.push(call);
      }
    },
    new Set(),
  );
  if (calls.length === 0) {
    return expression;
  }
  if (!nativeHandler) {
    const first = [...calls].sort((a, b) => a.start - b.start)[0]!;
    failAt(file, loc, first.node, "emit is only allowed inside a native event handler");
  }
  return renderRange(expression, calls, 0, expression.length);
}
