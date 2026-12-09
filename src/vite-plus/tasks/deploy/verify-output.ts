import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parse } from "@babel/parser";
import { type BuildEntry, HOST_MODULES } from "@/vite-plus/tasks/deploy/build-manifests";

type AstNode = {
  type?: string;
  source?: AstNode;
  value?: unknown;
  callee?: AstNode;
  arguments?: AstNode[];
  [key: string]: unknown;
};
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name);
    return item.isDirectory() ? walk(path) : [path];
  });
}

function importSource(node: AstNode): AstNode | undefined {
  if (
    ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(
      String(node.type),
    )
  )
    return node.source;
  if (node.type === "CallExpression" && node.callee?.type === "Import") return node.arguments?.[0];
  return undefined;
}

function importSpecifiers(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((child) => importSpecifiers(child, found));
  else if (node && typeof node === "object") {
    const ast = node as AstNode;
    const source = importSource(ast);
    if (source?.type === "StringLiteral" && typeof source.value === "string")
      found.push(source.value);
    for (const [key, child] of Object.entries(ast))
      if (key !== "loc" && key !== "start" && key !== "end") importSpecifiers(child, found);
  }
  return found;
}

export function assertModLocalImports(candidate: string, entry: BuildEntry): void {
  const file = join(candidate, entry.output);
  const modDir = join(candidate, dirname(entry.output));
  const ast = parse(readFileSync(file, "utf8"), { sourceType: "module" });
  for (const specifier of importSpecifiers(ast.program)) {
    if (specifier.startsWith(".")) {
      const target = resolve(dirname(file), specifier);
      assert.ok(
        target.startsWith(`${modDir}${sep}`),
        `${entry.output} imports outside its mod: ${specifier}`,
      );
      assert.ok(existsSync(target), `${entry.output} imports a missing file: ${specifier}`);
    } else {
      assert.ok(
        HOST_MODULES.includes(specifier),
        `${entry.output} imports unsupported module: ${specifier}`,
      );
    }
  }
}

export async function verifyCandidate(
  candidate: string,
  entries: readonly BuildEntry[],
  installFiles: readonly string[],
): Promise<void> {
  assert.deepEqual(
    walk(candidate)
      .map((file) => relative(candidate, file).split(sep).join("/"))
      .sort(),
    [...installFiles].sort(),
    "candidate host inventory",
  );
  for (const entry of entries) assertModLocalImports(candidate, entry);
}
