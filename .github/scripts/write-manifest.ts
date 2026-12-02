import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

export const ZIP_NAME = "herdr-my-orca.zip";
export const MANIFEST_NAME = "manifest.json";

export type DeliveryManifest = {
  schema: 1;
  commit: string;
  pr_head_sha: string | null;
  base_ref: string | null;
  zip: string;
  zip_sha256: string;
};

export const buildManifest = (options: {
  zipPath: string;
  commit: string;
  prHeadSha: string | undefined;
  baseRef: string | undefined;
}): DeliveryManifest => ({
  schema: 1,
  commit: options.commit,
  pr_head_sha: options.prHeadSha || null,
  base_ref: options.baseRef || null,
  zip: ZIP_NAME,
  zip_sha256: createHash("sha256").update(readFileSync(options.zipPath)).digest("hex"),
});

const main = (): void => {
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const manifest = buildManifest({
    zipPath: ZIP_NAME,
    commit,
    prHeadSha: process.env.PR_HEAD_SHA,
    baseRef: process.env.BASE_REF,
  });
  writeFileSync(MANIFEST_NAME, JSON.stringify(manifest, null, 2));
};

if (import.meta.main) main();
