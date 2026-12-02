import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vite-plus/test";
import {
  CHECKSUM_NAME,
  RELEASE_METADATA,
  checkRuntimePaths,
  unpackDelivery,
} from "./ci-delivery.ts";
import { prepareRelease } from "./ci-prepare-distribution.ts";
import { MANIFEST_NAME, ZIP_NAME, buildManifest } from "./write-manifest.ts";

const SOURCE = "a".repeat(40);
const bundledEntry = "mods/orca-example/main.js";
const runtime = {
  "README.md": "install",
  "keys.json": "{}",
  "programs.json": "{}",
  "settings.json": "{}",
  "layouts/orca.json": "{}",
  "themes/orca-dark.json": "{}",
  "mods/orca-example/mod.json": "{}",
  [bundledEntry]: "export {};",
  "mods/orca-example/helper.sh": "#!/bin/sh\n",
};

function git(directory: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: directory, encoding: "utf8" }).trimEnd();
}

function artifact(root: string, source = SOURCE, filesToShip = runtime): string {
  const files = join(root, "dist");
  for (const [name, content] of Object.entries(filesToShip)) {
    const file = join(files, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  chmodSync(join(files, "mods/orca-example/helper.sh"), 0o755);
  const zipPath = join(root, ZIP_NAME);
  execFileSync("zip", ["-q", "-X", "-D", "-r", zipPath, "."], { cwd: files });
  const manifest = buildManifest({
    zipPath,
    commit: source,
    versions: { node: "v24.23.0", vite_plus: "1.8.0", pnpm: "pnpm@12.25.1", herdr_app: "0.1.18" },
  });
  writeFileSync(join(root, MANIFEST_NAME), JSON.stringify(manifest));
  writeFileSync(join(root, CHECKSUM_NAME), `${manifest.zip_sha256}  ${ZIP_NAME}\n`);
  return root;
}

test.for([
  "src/main.ts",
  ".github/workflows/ci.yml",
  "mods/orca-example/main.test.js",
  "node_modules/x",
])("rejects development path %s", (path) => {
  expect(() => checkRuntimePaths([...Object.keys(runtime), path])).toThrow(/distribution/);
});

test("checks the actual archive checksum and the source SHA before extraction", () => {
  const root = mkdtempSync(join(tmpdir(), "ci-delivery-"));
  try {
    artifact(root);
    const unpacked = join(root, "unpacked");
    expect(() => unpackDelivery(root, unpacked, "b".repeat(40))).toThrow(/source SHA mismatch/);
    unpackDelivery(root, unpacked, SOURCE);
    expect(readFileSync(join(unpacked, bundledEntry), "utf8")).toBe(runtime[bundledEntry]);
    writeFileSync(join(root, ZIP_NAME), "another delivery");
    expect(() => unpackDelivery(root, join(root, "tampered"), SOURCE)).toThrow(
      /ZIP checksum mismatch/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("publishes an installable tree, keeps distribution history and restores the exact previous tree", () => {
  const root = mkdtempSync(join(tmpdir(), "ci-publish-"));
  try {
    const repository = join(root, "distribution");
    mkdirSync(repository);
    git(repository, "init", "--quiet", "--initial-branch=distribution");
    writeFileSync(join(repository, "legacy.ts"), "old source");
    git(repository, "add", "legacy.ts");
    git(
      repository,
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.org",
      "commit",
      "-qm",
      "Legacy",
    );
    const legacy = git(repository, "rev-parse", "HEAD");
    const first = prepareRelease(
      repository,
      {
        artifact: artifact(join(root, "first")),
        destination: join(root, "first-extracted"),
        source: SOURCE,
      },
      1,
    );
    expect(git(repository, "rev-parse", `${first}^`)).toBe(legacy);
    expect(git(repository, "ls-tree", "-r", "--name-only", first).split("\n").sort()).toEqual(
      [...Object.keys(runtime), RELEASE_METADATA].sort(),
    );
    for (const [name, bytes] of Object.entries(runtime))
      expect(
        execFileSync("git", ["show", `${first}:${name}`], { cwd: repository, encoding: "utf8" }),
      ).toBe(bytes);
    expect(git(repository, "ls-tree", first, "mods/orca-example/helper.sh")).toMatch(/^100755 /);
    git(repository, "update-ref", "refs/heads/distribution", first, legacy);

    const nextSource = "b".repeat(40);
    const upgraded = { ...runtime, [bundledEntry]: "export const version = 2;" };
    const second = prepareRelease(
      repository,
      {
        artifact: artifact(join(root, "second"), nextSource, upgraded),
        destination: join(root, "second-extracted"),
        source: nextSource,
      },
      2,
    );
    git(repository, "update-ref", "refs/heads/distribution", second, first);
    expect(git(repository, "show", `HEAD:${bundledEntry}`)).toBe(upgraded[bundledEntry]);
    const restored = prepareRelease(repository, { rollback: first }, 3);
    expect(git(repository, "rev-parse", `${restored}^`)).toBe(second);
    expect(git(repository, "rev-parse", `${restored}^{tree}`)).toBe(
      git(repository, "rev-parse", `${first}^{tree}`),
    );
    git(repository, "update-ref", "refs/heads/distribution", restored, second);
    expect(git(repository, "show", `HEAD:${bundledEntry}`)).toBe(runtime[bundledEntry]);
    expect(() => prepareRelease(repository, { rollback: second }, 2)).toThrow(/newer distribution/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
