import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadBuildEntries } from "./build-manifests.js";
import { deliverVerified } from "./pack-delivery.js";
import { verifyCandidate } from "./verify-output.js";
import { staticAssetSources } from "./static-assets.js";
import { staticConfigFiles } from "./static-config.js";
import { modManifestFiles } from "../../config/mod-manifests.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

export type DeployStep = {
  bin: string;
  args: readonly string[];
  env?: Readonly<Record<string, string>>;
};

const deployTests = [
  "src/test/config/programs.test.ts",
  "src/test/config/static-config.test.ts",
  "src/test/vite-plus/build-entries.test.ts",
  "src/test/vite-plus/check-config.test.ts",
  "src/test/vite-plus/deploy.test.ts",
  "src/test/vite-plus/layout-svg.test.ts",
  "src/test/vite-plus/mod-manifests.test.ts",
  "src/test/vite-plus/pack-delivery.test.ts",
  "src/test/vite-plus/product-assets.test.ts",
  "src/test/vite-plus/static-assets.test.ts",
  "src/test/vite-plus/verify-output.test.ts",
];

const deploySources = [
  "src/config/definitions/app.ts",
  "src/config/programs.ts",
  "src/vite-plus/config/mod-manifests.ts",
  "src/vite-plus/tasks/check/check-config-core.ts",
  "src/vite-plus/tasks/deploy/build-manifests.ts",
  "src/vite-plus/tasks/deploy/deploy.ts",
  "src/vite-plus/tasks/deploy/layout-svg.ts",
  "src/vite-plus/tasks/deploy/pack-delivery.ts",
  "src/vite-plus/tasks/deploy/static-assets.ts",
  "src/vite-plus/tasks/deploy/static-config.ts",
  "src/vite-plus/tasks/deploy/verify-output.ts",
  "vite.config.ts",
];

export const SOURCE_GATE_STEPS: readonly DeployStep[] = [
  {
    bin: "pnpm",
    args: [
      "exec",
      "vp",
      "lint",
      "--type-aware",
      "--type-check",
      "--max-warnings",
      "0",
      ...deploySources,
    ],
  },
  { bin: "pnpm", args: ["exec", "vp", "test", "run", ...deployTests] },
  { bin: "pnpm", args: ["exec", "vp", "run", "check:config"] },
];

const PACK_STEP: DeployStep = { bin: "pnpm", args: ["exec", "vp", "run", "bundle"] };

export function candidateCheckSteps(candidate: string): readonly DeployStep[] {
  return [
    {
      bin: "pnpm",
      args: ["exec", "vpx", "src/vite-plus/tasks/check/shared-assets.ts", "--root", candidate],
    },
    {
      bin: "pnpm",
      args: [
        "exec",
        "vpx",
        "src/vite-plus/tasks/diagnostics/titlebar-height.ts",
        "--root",
        candidate,
        "--check",
      ],
    },
    {
      bin: "pnpm",
      args: ["exec", "vp", "test", "run", "src/test/vite-plus/delivery-bundles.test.ts"],
      env: { HERDR_DELIVERY_CANDIDATE: candidate },
    },
  ];
}

export function runCandidateChecks(candidate: string): void {
  candidateCheckSteps(candidate).forEach(runStep);
}

function runStep({ bin, args, env }: DeployStep): void {
  const result = spawnSync(bin, [...args], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${bin} ${args.join(" ")} failed`);
}

export async function deploy(): Promise<void> {
  SOURCE_GATE_STEPS.forEach(runStep);
  const typedDir = join(root, ".vite/typed");
  rmSync(typedDir, { recursive: true, force: true });
  runStep(PACK_STEP);
  const entries = loadBuildEntries(root);
  const installed = await deliverVerified(
    {
      entries,
      assets: staticAssetSources(root),
      generated: new Map([...staticConfigFiles(), ...modManifestFiles()]),
    },
    {
      typedDir,
      candidateDir: join(root, ".vite/delivery-candidate"),
      outputDir: join(root, "dist"),
    },
    async (candidate, candidateEntries, candidateFiles) => {
      await verifyCandidate(candidate, candidateEntries, candidateFiles);
      runCandidateChecks(candidate);
    },
  );
  console.log(
    JSON.stringify({ installationFiles: installed.length, compiledOutputs: entries.length }),
  );
}

function isDirectEntry(): boolean {
  const invoked = process.argv[1];
  return (
    invoked !== undefined && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
  );
}

if (isDirectEntry()) await deploy();
