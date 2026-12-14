import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseOxc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import type { BuildEntry } from "@/vite-plus/tasks/deploy/build-manifests";

type AstNode = {
  type?: string;
  source?: AstNode;
  value?: unknown;
  callee?: AstNode;
  arguments?: AstNode[];
  [key: string]: unknown;
};

function importSource(node: AstNode): AstNode | undefined {
  if (
    ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(
      String(node.type),
    )
  )
    return node.source;
  if (node.type === "ImportExpression") return node.source;
  return undefined;
}

function dynamicImportSpecifier(source: AstNode | undefined): string {
  if (source?.type === "Literal" && typeof source.value === "string") return source.value;
  if (source?.type === "TemplateLiteral") {
    const expressions = source.expressions;
    const quasis = source.quasis;
    if (Array.isArray(expressions) && expressions.length === 0 && Array.isArray(quasis)) {
      const cooked = (quasis[0]?.value as { cooked?: unknown } | undefined)?.cooked;
      if (typeof cooked === "string") return cooked;
    }
  }
  throw new Error("non-literal dynamic import");
}

function staticSpecifier(source: AstNode | undefined): string | undefined {
  return source?.type === "Literal" && typeof source.value === "string" ? source.value : undefined;
}

function specifierOf(ast: AstNode): string | undefined {
  if (ast.type === "ImportExpression") return dynamicImportSpecifier(ast.source);
  return staticSpecifier(importSource(ast));
}

function isSkippedKey(key: string): boolean {
  return key === "loc" || key === "start" || key === "end";
}

export function importSpecifiers(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((child) => importSpecifiers(child, found));
  else if (node && typeof node === "object") {
    const ast = node as AstNode;
    const specifier = specifierOf(ast);
    if (specifier !== undefined) found.push(specifier);
    for (const [key, child] of Object.entries(ast))
      if (!isSkippedKey(key)) importSpecifiers(child, found);
  }
  return found;
}

function reachableTarget(
  dir: string,
  file: string,
  modDir: string,
  specifier: string,
): { target: string; relativePath: string } | undefined {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return undefined;
  const target = resolve(dirname(file), specifier);
  if (!target.startsWith(`${modDir}${sep}`)) return undefined;
  if (!existsSync(target)) return undefined;
  return { target, relativePath: relative(dir, target).split(sep).join("/") };
}

export function entryChunks(dir: string, entries: readonly BuildEntry[]): string[] {
  const entryOutputs = new Set(entries.map(({ output }) => output));
  const visited = new Set<string>();
  const chunks = new Set<string>();
  const queue: Array<{ file: string; modDir: string }> = [];
  for (const entry of entries) {
    const file = resolve(join(dir, entry.output));
    if (!visited.has(file)) {
      visited.add(file);
      queue.push({ file, modDir: resolve(join(dir, dirname(entry.output))) });
    }
  }
  for (let index = 0; index < queue.length; index += 1) {
    const { file, modDir } = queue[index]!;
    if (!existsSync(file)) continue;
    const parsed = parseOxc(readFileSync(file, "utf8"), "ts");
    if (parsed.errors.length > 0) continue;
    for (const specifier of importSpecifiers(parsed.program)) {
      const reached = reachableTarget(dir, file, modDir, specifier);
      if (!reached || visited.has(reached.target)) continue;
      visited.add(reached.target);
      if (!entryOutputs.has(reached.relativePath)) chunks.add(reached.relativePath);
      queue.push({ file: reached.target, modDir });
    }
  }
  return [...chunks].sort();
}
