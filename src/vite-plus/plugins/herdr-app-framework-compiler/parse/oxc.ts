import { parseSync } from "vite-plus";

export type OxcNode = {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
};

export type OxcError = { message: string; labels?: Array<{ start: number }> };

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
