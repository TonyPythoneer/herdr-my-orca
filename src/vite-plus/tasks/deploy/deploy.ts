import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const deployTests = [
  "src/test/config/static-config.test.ts",
  "src/test/vite-plus/delivery-inventory.test.ts",
  "src/test/vite-plus/deploy.test.ts",
  "src/test/vite-plus/layout-svg.test.ts",
  "src/test/vite-plus/mod-manifests.test.ts",
  "src/test/vite-plus/pack-delivery.test.ts",
  "src/test/vite-plus/verify-output.test.ts",
  "src/test/vite-plus/verify-output-pipeline.test.ts",
];
const deploySources = [
  "src/vite-plus/tasks/deploy/build-manifests.ts",
  "src/vite-plus/tasks/deploy/deploy.ts",
  "src/vite-plus/tasks/deploy/layout-svg.ts",
  "src/vite-plus/tasks/deploy/pack-delivery.ts",
  "src/vite-plus/tasks/deploy/static-config.ts",
  "src/vite-plus/tasks/deploy/verify-output.ts",
  "src/vite-plus/config/mod-manifests.ts",
  "src/test/config/static-config.test.ts",
  "vite.config.ts",
];

export const DEPLOY_STEPS = [
  [
    "pnpm",
    ["exec", "vp", "lint", "--type-aware", "--type-check", "--max-warnings", "0", ...deploySources],
  ],
  ["pnpm", ["exec", "vp", "test", "run", ...deployTests]],
  ["pnpm", ["exec", "vp", "run", "check:config"]],
  ["pnpm", ["exec", "vp", "pack"]],
  ["pnpm", ["exec", "vpx", "src/vite-plus/tasks/deploy/pack-delivery.ts", "--packed"]],
] as const;

export function runDeploySteps(run: (bin: string, args: readonly string[]) => void): void {
  for (const [bin, args] of DEPLOY_STEPS) run(bin, args);
}

function runCommand(bin: string, args: readonly string[]): void {
  const result = spawnSync(bin, [...args], { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${bin} ${args.join(" ")} failed`);
}

function isDirectEntry(entry: string | undefined): boolean {
  return entry === fileURLToPath(import.meta.url);
}

if (isDirectEntry(process.argv[1])) runDeploySteps(runCommand);
