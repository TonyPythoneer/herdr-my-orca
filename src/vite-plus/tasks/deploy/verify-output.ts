import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseOxc } from "@/vite-plus/plugins/herdr-app-framework-compiler/parse/oxc";
import { type BuildEntry, HOST_MODULES } from "@/vite-plus/tasks/deploy/build-manifests";
import { entryChunks, importSpecifiers } from "@/vite-plus/tasks/deploy/entry-chunks";

export { importSpecifiers };
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name);
    return item.isDirectory() ? walk(path) : [path];
  });
}

export function assertModLocalImports(candidate: string, output: string, modDir: string): void {
  const file = join(candidate, output);
  const resolvedModDir = isAbsolute(modDir) ? resolve(modDir) : resolve(join(candidate, modDir));
  const source = readFileSync(file, "utf8");
  const parsed = parseOxc(source, "ts");
  if (parsed.errors.length > 0) throw new Error(parsed.errors[0]!.message);
  const ast = parsed.program;
  for (const specifier of importSpecifiers(ast)) {
    if (specifier.startsWith(".")) {
      const target = resolve(dirname(file), specifier);
      assert.ok(
        target.startsWith(`${resolvedModDir}${sep}`),
        `${output} imports outside its mod: ${specifier}`,
      );
      assert.ok(existsSync(target), `${output} imports a missing file: ${specifier}`);
    } else {
      assert.ok(
        HOST_MODULES.includes(specifier),
        `${output} imports unsupported module: ${specifier}`,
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
  for (const entry of entries)
    assertModLocalImports(candidate, entry.output, join(candidate, dirname(entry.output)));
  for (const chunk of entryChunks(candidate, entries))
    assertModLocalImports(candidate, chunk, join(candidate, dirname(chunk)));
}
