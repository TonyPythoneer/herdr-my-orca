import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const ZIP_NAME = "herdr-my-orca.zip";
export const MANIFEST_NAME = "manifest.json";

export function buildManifest(options: {
  zipPath: string;
  commit: string;
  prHeadSha?: string;
  baseRef?: string;
  runId?: string;
  runAttempt?: string;
  versions: { node: string; vite_plus: string; pnpm: string; herdr_app: string };
}) {
  return {
    schema: 2,
    commit: options.commit,
    pr_head_sha: options.prHeadSha || null,
    base_ref: options.baseRef || null,
    github_run_id: options.runId || null,
    github_run_attempt: options.runAttempt || null,
    zip: ZIP_NAME,
    zip_sha256: createHash("sha256").update(readFileSync(options.zipPath)).digest("hex"),
    ...options.versions,
  };
}

function vitePlusVersion(): string {
  const { devDependencies } = JSON.parse(readFileSync("package.json", "utf8"));
  const specifier: string = devDependencies["vite-plus"];
  if (!specifier.startsWith("catalog:")) return specifier;
  const name = specifier.slice("catalog:".length) || "vite-plus";
  const workspace = readFileSync("pnpm-workspace.yaml", "utf8");
  const catalogBlock = workspace.split(/^catalog:\s*$/m)[1]?.split(/^\S/m)[0] ?? "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const version = catalogBlock.match(new RegExp("^  " + escaped + ":\\s*(\\S+)", "m"))?.[1];
  if (!version) throw new Error(`vite-plus catalog entry not found: ${specifier}`);
  return version.replace(/^npm:@voidzero-dev\/vite-plus-core@/, "");
}

function main(directory: string): void {
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const { packageManager } = JSON.parse(readFileSync("package.json", "utf8"));
  const host = JSON.parse(readFileSync("src/types/herdr/release.json", "utf8"));
  const manifest = buildManifest({
    zipPath: join(directory, ZIP_NAME),
    commit,
    prHeadSha: process.env.PR_HEAD_SHA,
    baseRef: process.env.BASE_REF,
    runId: process.env.GITHUB_RUN_ID,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT,
    versions: {
      node: process.version,
      vite_plus: vitePlusVersion(),
      pnpm: packageManager,
      herdr_app: host.version,
    },
  });
  writeFileSync(join(directory, MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`);
}

if (import.meta.main) {
  const directory = process.argv[2];
  if (!directory) throw new Error("usage: write-manifest.ts <artifact directory>");
  main(directory);
}
