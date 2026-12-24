import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { MANIFEST_NAME, ZIP_NAME } from "./write-manifest";

export const CHECKSUM_NAME = `${ZIP_NAME}.sha256`;
export const RELEASE_METADATA = "release-manifest.json";
export const SHA = /^[a-f0-9]{40}$/;
const DIGEST = /^[a-f0-9]{64}$/;

const runtimePath =
  /^(?:README\.md|(?:keys|programs|settings)\.json|layouts\/[\w-]+\.(?:json|svg)|themes\/[\w-]+\.json|mods\/[\w-]+\/(?:[\w-]+\/)*(?:[\w.-]+\.(?:js|sh|svg|png|jpe?g|webp|gif|ico|avif|txt)|mod\.json|LICENSE-[\w-]+))$/;

export function checkRuntimePaths(paths: string[], published = false): void {
  const required = ["README.md", "keys.json", "programs.json", "settings.json"];
  if (published) required.push(RELEASE_METADATA);
  assert.equal(new Set(paths.map((path) => path.toLowerCase())).size, paths.length);
  for (const path of paths) {
    assert.ok(
      runtimePath.test(path) || (published && path === RELEASE_METADATA),
      `unexpected distribution path: ${path}`,
    );
    assert.ok(
      !/(?:^|\/)(?:node_modules|src|tests?)(?:\/|$)|\.(?:test|spec|config)\.js$/i.test(path),
      `development path in distribution: ${path}`,
    );
  }
  for (const path of required) assert.ok(paths.includes(path), `missing ${path}`);
  for (const root of ["layouts/", "themes/", "mods/"])
    assert.ok(
      paths.some((path) => path.startsWith(root)),
      `missing ${root}`,
    );
}

export function checkSourceBranch(): void {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0");
  const generated = files.filter((file) =>
    /\.(?:[cm]?js|jsx)(?:\.map)?$|^(?:mods|dist|node_modules|\.vite)\//i.test(file),
  );
  assert.deepEqual(generated, [], "tracked JavaScript or runtime output in the source tree");
}

const VERSION_FIELDS = new Map<unknown, string[]>([
  [2, ["node", "vite_plus", "pnpm", "herdr_app"]],
  [3, ["bun", "herdr_app"]],
]);

export function checkReleaseManifest(value: unknown): void {
  assert.ok(value && typeof value === "object", "missing release metadata");
  const manifest = value as Record<string, unknown>;
  const versionFields = VERSION_FIELDS.get(manifest.schema);
  assert.ok(versionFields, "unsupported delivery manifest schema");
  assert.ok(typeof manifest.commit === "string" && SHA.test(manifest.commit), "invalid source SHA");
  assert.ok(
    typeof manifest.zip_sha256 === "string" && DIGEST.test(manifest.zip_sha256),
    "invalid ZIP checksum",
  );
  assert.equal(manifest.zip, ZIP_NAME);
  for (const name of versionFields)
    assert.ok(typeof manifest[name] === "string" && manifest[name], `missing ${name} version`);
}

function unpackedPaths(directory: string, prefix = ""): string[] {
  return readdirSync(directory).flatMap((name) => {
    const file = join(directory, name);
    const path = prefix + name;
    const stat = lstatSync(file);
    if (stat.isDirectory()) return unpackedPaths(file, `${path}/`);
    assert.ok(stat.isFile(), `non-regular distribution entry: ${path}`);
    return [path];
  });
}

export function unpackDelivery(directory: string, destination: string, head: string): void {
  assert.ok(SHA.test(head), "expected a full source SHA");
  assert.ok(!existsSync(destination), `delivery destination already exists: ${destination}`);
  const zip = join(directory, ZIP_NAME);
  const checksum = createHash("sha256").update(readFileSync(zip)).digest("hex");
  const checksumFile = readFileSync(join(directory, CHECKSUM_NAME), "utf8").trim();
  assert.equal(checksumFile, `${checksum}  ${ZIP_NAME}`, "ZIP checksum mismatch");
  const manifest = JSON.parse(readFileSync(join(directory, MANIFEST_NAME), "utf8"));
  checkReleaseManifest(manifest);
  assert.equal(manifest.commit, head, "delivery source SHA mismatch");
  assert.equal(manifest.zip_sha256, checksum, "manifest ZIP checksum mismatch");

  const paths = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trimEnd().split("\n");
  checkRuntimePaths(paths);
  mkdirSync(destination);
  execFileSync("unzip", ["-q", zip, "-d", destination]);
  assert.deepEqual(unpackedPaths(destination).sort(), paths.sort(), "extracted archive inventory");
}

if (import.meta.main) {
  const [mode, directory, destination, head] = process.argv.slice(2);
  if (mode === "source" && !directory) checkSourceBranch();
  else if (mode === "unpack" && directory && destination && head)
    unpackDelivery(directory, destination, head);
  else
    throw new Error("usage: ci-delivery.ts source | unpack <artifact> <destination> <source SHA>");
}
