import { parseSync } from "vite-plus";

export type OxcNode = {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
};

export type OxcError = { message: string; labels?: Array<{ start: number }> };

export function isNode(value: unknown): value is OxcNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { type?: unknown }).type === "string" &&
    typeof (value as { start?: unknown }).start === "number" &&
    typeof (value as { end?: unknown }).end === "number"
  );
}

export type OxcVisitor = (node: OxcNode, parent: OxcNode | undefined, key: string) => void;

function walkValue(
  value: unknown,
  visit: OxcVisitor,
  seen: Set<object>,
  parent: OxcNode | undefined,
  key: string,
): void {
  if (!value || typeof value !== "object" || seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      walkValue(item, visit, seen, parent, key);
    }
    return;
  }
  if (isNode(value)) {
    visit(value, parent, key);
    for (const [childKey, child] of Object.entries(value)) {
      walkValue(child, visit, seen, value, childKey);
    }
    return;
  }
  for (const child of Object.values(value)) {
    walkValue(child, visit, seen, parent, key);
  }
}

export function walk(value: unknown, visit: OxcVisitor): void {
  walkValue(value, visit, new Set(), undefined, "");
}

export function parseOxc(code: string, lang: "ts" | "tsx" = "tsx") {
  const parsed = parseSync(lang === "tsx" ? "file.tsx" : "file.ts", code, {
    lang,
    sourceType: "module",
  });
  if (parsed.errors.length > 0 && lang === "ts") {
    const fallback = parseSync("file.tsx", code, { lang: "tsx", sourceType: "module" });
    if (fallback.errors.length === 0) return fallback;
  }
  if (parsed.errors.length > 0 && lang === "tsx") {
    const fallback = parseSync("file.ts", code, { lang: "ts", sourceType: "module" });
    if (fallback.errors.length === 0) return fallback;
  }
  return parsed;
}

export function parseOrThrow(code: string, lang: "ts" | "tsx" = "tsx") {
  const parsed = parseOxc(code, lang);
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  return parsed;
}

export function importedNames(value: unknown): Map<string, string> {
  const names = new Map<string, string>();
  walk(value, (node) => {
    if (node.type === "ImportDeclaration") {
      const source = (node.source as OxcNode | undefined)?.value;
      if (typeof source !== "string") return;
      for (const specifier of (node.specifiers ?? []) as OxcNode[]) {
        const local = (specifier.local as OxcNode | undefined)?.name;
        if (typeof local === "string") names.set(local, source);
      }
      return;
    }
    if (node.type === "FunctionDeclaration") {
      const name = (node.id as OxcNode | undefined)?.name;
      if (typeof name === "string" && !names.has(name)) names.set(name, "");
    }
  });
  return names;
}

export function positionAt(code: string, offset: number): { line: number; column: number } {
  const bounded = Math.max(0, Math.min(offset, code.length));
  let line = 1;
  let lineStart = 0;
  for (let index = 0; index < bounded; index += 1) {
    if (code[index] === "\n") {
      line += 1;
      lineStart = index + 1;
    }
  }
  return { line, column: bounded - lineStart };
}

export function oxcError(
  code: string,
  errors: readonly OxcError[],
): { line: number; column: number; message: string } | undefined {
  const first = errors[0];
  if (!first) return undefined;
  const offset = first.labels?.[0]?.start ?? 0;
  const position = positionAt(code, offset);
  return { line: position.line, column: position.column, message: first.message };
}
