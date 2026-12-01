import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const TEST = "src/test/vite-plus/herdr-app-ui-preview.test.ts";

export function runPreviewTask(run = (bin: string, args: string[]) => {
  const result = spawnSync(bin, args, { cwd: ROOT, stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${bin} ${args.join(" ")} failed`);
}): void {
  run("pnpm", ["exec", "vp", "test", "run", TEST]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runPreviewTask();
