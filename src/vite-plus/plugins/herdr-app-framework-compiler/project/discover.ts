import { existsSync, readdirSync } from "node:fs";
import { relative, sep } from "node:path";
import {
  APP_ROOT,
  type HerdrFile,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/project";

function nameOf(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.endsWith(".herdr") ? base.slice(0, -".herdr".length) : base;
}

function collect(directory: string, root: string, found: HerdrFile[]): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      collect(full, root, found);
    } else if (entry.isFile() && entry.name.endsWith(".herdr")) {
      const path = relative(root, full).split(sep).join("/");
      found.push({ path, name: nameOf(path) });
    }
  }
}

export function discoverHerdr(root: string): HerdrFile[] {
  const directory = `${root}/${APP_ROOT}`;
  if (!existsSync(directory)) return [];
  const found: HerdrFile[] = [];
  collect(directory, root, found);
  return found.sort((left, right) => left.path.localeCompare(right.path));
}
