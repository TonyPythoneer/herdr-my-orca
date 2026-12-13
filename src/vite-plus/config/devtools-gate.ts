import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function defaultIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function devtoolsMarkerPath(root: string): string {
  return join(root, ".vite", "herdr-inspect", "devtools.pid");
}

export function devtoolsActive(
  root: string,
  isAlive: (pid: number) => boolean = defaultIsAlive,
): boolean {
  const marker = devtoolsMarkerPath(root);
  if (!existsSync(marker)) return false;
  try {
    const parsed = JSON.parse(readFileSync(marker, "utf8")) as { pid?: unknown };
    const pid = parsed.pid;
    if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return false;
    return isAlive(pid);
  } catch {
    return false;
  }
}
