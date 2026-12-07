import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { profileFromArgs, type BuildProfile } from "@/vite-plus/config/build-profile";
import { modManifestFiles } from "@/vite-plus/config/mod-manifests";
import { loadBuildEntries } from "@/vite-plus/tasks/deploy/build-manifests";
import { deliverVerified, type DeliveryPaths } from "@/vite-plus/tasks/deploy/pack-delivery";
import { staticAssetSources } from "@/vite-plus/tasks/deploy/static-assets";
import { staticConfigFiles } from "@/vite-plus/tasks/deploy/static-config";
import { verifyCandidate } from "@/vite-plus/tasks/deploy/verify-output";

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

function pack(profile: BuildProfile): void {
  const args = ["exec", "vp", "pack"];
  const result = spawnSync("pnpm", args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ORCA_BUILD_PROFILE: profile },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `pnpm ${args.join(" ")} failed`);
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

function checkProfileArtifact(
  candidate: string,
  profile: BuildProfile,
  entries: readonly { file: string; output: string }[],
): void {
  const outputs = entries.map((entry) => ({
    ...entry,
    content: readFileSync(join(candidate, entry.output), "utf8"),
  }));
  const main = outputs.find(({ file }) => file === "main.js");
  assert.ok(main, "delivery has no main View entry");
  const observabilityMarkers = [
    "wall-clock-epoch-ms",
    "view.update",
    "component.render",
    "store.action",
    "invalidation.request",
    "storage.read",
    "storage.write",
    "Orca DevTools recording saved",
  ];
  if (profile === "production") {
    for (const output of outputs)
      for (const marker of observabilityMarkers)
        assert.equal(
          output.content.includes(marker),
          false,
          `production output ${output.output} contains ${marker}`,
        );
  } else {
    for (const marker of observabilityMarkers)
      assert.equal(
        outputs.some((output) => output.content.includes(marker)),
        true,
        `${profile} outputs are missing ${marker}`,
      );
    assert.match(
      main.content,
      /observeInvalidationRequest\("src\/.+?#L\d+:C\d+",/,
      `${profile} output is missing compiled Context.notify callsites`,
    );
    assert.ok(
      main.content.includes("src/ui/pages/workspace-settings/project-folder-review-view.tsx"),
      `${profile} output is missing JSX source locations`,
    );
  }
}

export async function build(profile: BuildProfile): Promise<void> {
  const paths = deliveryPaths(root, profile);
  rmSync(paths.typedDir, { recursive: true, force: true });
  pack(profile);
  const entries = loadBuildEntries(root);
  const installed = await deliverVerified(
    {
      entries,
      assets: staticAssetSources(root),
      generated: new Map([...staticConfigFiles(), ...modManifestFiles()]),
    },
    paths,
    async (candidate, candidateEntries, candidateFiles) => {
      await verifyCandidate(candidate, candidateEntries, candidateFiles);
      checkProfileArtifact(candidate, profile, candidateEntries);
      checkQuickJs(candidate);
    },
  );
  console.log(
    JSON.stringify({
      profile,
      installationFiles: installed.length,
      compiledOutputs: entries.length,
    }),
  );
}

function isDirectEntry(): boolean {
  const invoked = process.argv[1];
  return (
    invoked !== undefined && realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url))
  );
}

if (isDirectEntry()) await build(profileFromArgs(process.argv.slice(2)));
