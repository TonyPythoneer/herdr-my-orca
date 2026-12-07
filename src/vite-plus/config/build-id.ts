import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { BuildProfile } from "@/vite-plus/config/build-profile";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}

export function buildId(root: string, profile: BuildProfile): string {
  const files = [
    ...sourceFiles(join(root, "src")),
    join(root, "package.json"),
    join(root, "pnpm-lock.yaml"),
    join(root, "tsconfig.json"),
    join(root, "tsconfig.devtools.json"),
    join(root, "vite.config.ts"),
  ].sort();
  const hash = createHash("sha256").update(profile).update("\0");
  for (const file of files)
    hash.update(relative(root, file)).update("\0").update(readFileSync(file)).update("\0");
  return hash.digest("hex");
}
