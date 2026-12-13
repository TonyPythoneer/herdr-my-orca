import type { SourceLocation } from "@vue/compiler-core";
import { NATIVE_TAGS } from "@/vite-plus/config/native-tags";
import {
  hostEvent,
  KEY_EVENT_ELEMENTS,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/host-events";
import { HerdrCompileError } from "@/vite-plus/plugins/herdr-app-framework-compiler/errors";

import {
  oxcError,
  parseOxc,
  positionAt,
  type OxcNode,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";

type EmitCall = { node: OxcNode; start: number; end: number; name: string };

function chainInner(node: OxcNode): OxcNode {
  return node.type === "ChainExpression" ? (node.expression as OxcNode) : node;
}

function unwrapChain(node: OxcNode): OxcNode | undefined {
  const inner = chainInner(node);
  return inner.type === "CallExpression" ? inner : undefined;
}

function unwrapArguments(args: OxcNode[] | undefined): OxcNode[] {
  return (args ?? []).map((arg) =>
    arg.type === "ChainExpression" ? (arg.expression as OxcNode) : arg,
  );
}

function countNewlines(text: string): number {
  return text.split("\n").length - 1;
}

function columnIn(text: string, offset: number): number {
  const slice = text.slice(0, Math.min(offset, text.length));
  const lastBreak = slice.lastIndexOf("\n");
  return lastBreak === -1 ? offset : offset - lastBreak - 1;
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

function failAt(
  file: string,
  loc: SourceLocation,
  node: OxcNode,
  position: { line: number; column: number },
  text: string,
): never {
  const line = loc.start.line + position.line - 1;
  const column = position.line === 1 ? loc.start.column + position.column : position.column + 1;
  throw new HerdrCompileError(file, line, column, text);
}

function parseTemplateExpression(expression: string, loc: SourceLocation, file: string): OxcNode {
  const wrapped = `const __value = (${expression});`;
  const parsed = parseOxc(wrapped);
  const error = oxcError(wrapped, parsed.errors);
  const rawOffset = parsed.errors[0]?.labels?.[0]?.start ?? 0;
  if (error) {
    const local = positionAt(expression, Math.max(0, rawOffset - 17));
    const line = loc.start.line + local.line - 1;
    const column = local.line === 1 ? loc.start.column + local.column : local.column + 1;
    throw new HerdrCompileError(file, line, column, error.message);
  }
  const body = parsed.program.body as OxcNode[];
  const init = (body[0]?.declarations as OxcNode[])[0]!.init as OxcNode;
  return init.type === "ParenthesizedExpression" ? (init.expression as OxcNode) : init;
}

function isExecuteMember(node: OxcNode): boolean {
  if (node.type !== "MemberExpression") {
    return false;
  }
  const property = node.property as OxcNode | undefined;
  if (!property) {
    return false;
  }
  if (!node.computed) {
    return property.type === "Identifier" && property.name === "execute";
  }
  return property.type === "Literal" && property.value === "execute";
}

function isExecuteCall(node: OxcNode): boolean {
  if (node.type !== "CallExpression") {
    return false;
  }
  const callee = node.callee as OxcNode | undefined;
  return !!callee && callee.type === "Identifier" && callee.name === "execute";
}

function isExecute(node: OxcNode): boolean {
  const inner = chainInner(node);
  return isExecuteMember(inner) || isExecuteCall(inner);
}

function emitCall(node: OxcNode, loc: SourceLocation, file: string): EmitCall | null {
  const call = unwrapChain(node);
  if (!call) return null;
  const callee = call.callee as OxcNode | undefined;
  if (!callee || callee.type !== "Identifier" || callee.name !== "emit") {
    return null;
  }
  const args = unwrapArguments(call.arguments as OxcNode[] | undefined);
  const first = args[0];
  if (!first || first.type !== "Literal" || typeof first.value !== "string") {
    failAt(
      file,
      loc,
      node,
      { line: 1, column: Math.max(0, node.start - 17) },
      "emit needs a string literal event name",
    );
  }
  return { node, start: node.start - 17, end: node.end - 17, name: first.value as string };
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
    const args = unwrapArguments(chainInner(call.node).arguments as OxcNode[] | undefined).slice(1);
    const parts = args.map((arg) => renderRange(code, calls, arg.start - 17, arg.end - 17));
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
        failAt(
          file,
          loc,
          node,
          {
            line: 1 + countNewlines(expression.slice(0, Math.max(0, node.start - 17))),
            column: columnIn(expression, Math.max(0, node.start - 17)),
          },
          "execute() is not allowed in templates",
        );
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
    failAt(
      file,
      loc,
      first.node,
      {
        line: 1 + countNewlines(expression.slice(0, Math.max(0, first.node.start - 17))),
        column: columnIn(expression, Math.max(0, first.node.start - 17)),
      },
      "emit is only allowed inside a native event handler",
    );
  }
  return renderRange(expression, calls, 0, expression.length);
}
