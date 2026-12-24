import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { MAIN_LAYOUT_FILE_NAME } from "@/vite-plus/config/main-layout";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { profileFromArgs, type BuildProfile } from "@/vite-plus/config/build-profile";
import { modManifestFiles } from "@/vite-plus/config/mod-manifests";
import { loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { entryChunks } from "@/vite-plus/tasks/deploy/entry-chunks";
import { deliverVerified, type DeliveryPaths } from "@/vite-plus/tasks/deploy/pack-delivery";
import { staticAssetSources } from "@/vite-plus/tasks/deploy/static-assets";
import { assertAppNaming, staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";
import type { SfcDiagnostic } from "@/vite-plus/plugins/herdr-app-framework-compiler/sfc/compile";
import { checkSfc } from "@/vite-plus/tasks/check/sfc";
import { verifyCandidate } from "@/vite-plus/tasks/deploy/verify-output";
import { verifyProfileArtifact } from "@/vite-plus/tasks/deploy/verify-profile";

const root = fileURLToPath(new URL("../../../../", import.meta.url));

export function deliveryPaths(workspaceRoot: string, profile: BuildProfile): DeliveryPaths {
  const base = profile === "production" ? ".vite" : `.vite/${profile}`;
  return {
    typedDir: join(workspaceRoot, base, "typed"),
    candidateDir: join(workspaceRoot, base, "delivery-candidate"),
    outputDir:
      profile === "production" ? join(workspaceRoot, "dist") : join(workspaceRoot, base, "dist"),
  };
}

function writeAotLayout(): string {
  const file = join(root, ".vite", "debug", "aot-layout.json");
  const layout = staticConfigFiles().get(`layouts/${MAIN_LAYOUT_FILE_NAME}.json`);
  assert.ok(layout, "the AOT layout must be part of the static config files");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, layout);
  return file;
}

function pack(profile: BuildProfile, aotLayoutFile: string | undefined): void {
  const args = ["src/vite-plus/tasks/deploy/pack.ts"];
  const result = spawnSync("bun", args, {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      ORCA_BUILD_PROFILE: profile,
      ...(aotLayoutFile === undefined ? {} : { ORCA_AOT_LAYOUT_FILE: aotLayoutFile }),
    },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `bun ${args.join(" ")} failed`);
}

function checkQuickJs(candidate: string): void {
  const scratch = mkdtempSync(join(tmpdir(), "herdr-build-check-"));
  try {
    cpSync(join(candidate, "mods"), join(scratch, "mods"), { recursive: true });
    const mods = readdirSync(join(scratch, "mods"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(scratch, "mods", entry.name))
      .filter((mod) => existsSync(join(mod, "main.js")));
    for (const mod of mods) {
      const result = spawnSync("herdr-app", ["check", mod], {
        cwd: root,
        encoding: "utf8",
        stdio: "inherit",
        env: { ...process.env, HERDR_APP_HOME: scratch },
      });
      if (result.error && "code" in result.error && result.error.code === "ENOENT") {
        console.log(`quickjs-check: skipped; herdr-app is unavailable (${mod})`);
        continue;
      }
      if (result.error) throw result.error;
      assert.equal(result.status, 0, `herdr-app check failed for ${mod}`);
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export async function build(profile: BuildProfile): Promise<void> {
  assertAppNaming();
  const paths = deliveryPaths(root, profile);
  rmSync(paths.typedDir, { recursive: true, force: true });
  pack(profile, profile === "debug" ? writeAotLayout() : undefined);
  const entries = loadBuildEntries(root);
  const installed = await deliverVerified(
    {
      entries,
      chunks: entryChunks(paths.typedDir, entries),
      assets: staticAssetSources(root),
      generated: new Map([...staticConfigFiles(), ...modManifestFiles(profile)]),
    },
    paths,
    async (candidate, candidateEntries, candidateFiles) => {
      await verifyCandidate(candidate, candidateEntries, candidateFiles);
      verifyProfileArtifact(candidate, profile, candidateEntries);
      checkQuickJs(candidate);
    },
  );
  verifySfcDiagnostics(paths);
  console.log(
    JSON.stringify({
      profile,
      installationFiles: installed.length,
      compiledOutputs: entries.length,
    }),
  );
}

function verifySfcDiagnostics(paths: DeliveryPaths): void {
  const file = join(paths.typedDir, "..", "sfc-diagnostics.json");
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    throw new Error(`sfc diagnostics are missing; run the pack step first: ${file}`);
  }
  const diagnostics = JSON.parse(text) as SfcDiagnostic[];
  const { errors } = checkSfc(diagnostics);
  if (errors.length) throw new Error(`sfc diagnostics failed:\n${errors.join("\n")}`);
}

function isDirectEntry(): boolean {
  const invoked = process.argv[1];
  return (
    invoked !== undefined && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
  );
}

if (isDirectEntry()) await build(profileFromArgs(process.argv.slice(2)));
