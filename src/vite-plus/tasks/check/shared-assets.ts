import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = fileURLToPath(new URL("../../../../dist", import.meta.url));

function svgFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return svgFiles(path);
    return entry.name.endsWith(".svg") ? [path] : [];
  });
}

export function auditSharedAssets(root: string) {
  const byHash = new Map<string, string[]>();
  const sizes = new Map<string, number>();
  const namesToHashes = new Map<string, Set<string>>();
  for (const path of svgFiles(join(root, "mods")).sort()) {
    const data = readFileSync(path);
    const digest = createHash("sha256").update(data).digest("hex");
    byHash.set(digest, [...(byHash.get(digest) ?? []), relative(root, path).split("\\").join("/")]);
    sizes.set(digest, data.length);
    const name = path.split("/").pop() ?? path;
    namesToHashes.set(name, (namesToHashes.get(name) ?? new Set()).add(digest));
  }
  const duplicates = [...byHash]
    .filter(([, paths]) => paths.length > 1)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sha256, paths]) => ({
      sha256,
      paths,
      potential_saved_bytes: (sizes.get(sha256) ?? 0) * (paths.length - 1),
    }));
  return {
    schema: 1,
    scope: "shipped mods only; exact byte equality",
    svg_files: [...byHash.values()].reduce((total, paths) => total + paths.length, 0),
    unique_contents: byHash.size,
    duplicate_groups: duplicates,
    potential_saved_bytes: duplicates.reduce(
      (total, group) => total + group.potential_saved_bytes,
      0,
    ),
    same_name_different_contents: [...namesToHashes]
      .filter(([, hashes]) => hashes.size > 1)
      .map(([name]) => name)
      .sort(),
  };
}

function main(argv: string[]): void {
  const rootIndex = argv.indexOf("--root");
  const root = resolve(rootIndex >= 0 ? (argv[rootIndex + 1] ?? "") : DEFAULT_ROOT);
  if (!existsSync(join(root, "mods")) || !statSync(join(root, "mods")).isDirectory()) {
    throw new Error(`check:shared-assets: missing ${join(root, "mods")}; run vp run deploy first`);
  }
  const report = auditSharedAssets(root);
  if (!report.svg_files)
    throw new Error(`check:shared-assets: no SVG files under ${join(root, "mods")}`);
  console.log(JSON.stringify(report, null, 2));
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
