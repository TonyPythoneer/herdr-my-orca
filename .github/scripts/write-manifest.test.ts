import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { buildManifest } from "./write-manifest.ts";

const COMMIT = "c".repeat(40);

describe("buildManifest", () => {
  let dir: string;
  let zipPath: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "write-manifest-"));
    zipPath = join(dir, "herdr-my-orca.zip");
    writeFileSync(zipPath, "zip-bytes");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("has the delivery manifest shape and values", () => {
    const manifest = buildManifest({
      zipPath,
      commit: COMMIT,
      prHeadSha: "d".repeat(40),
      baseRef: "main",
    });
    expect(Object.keys(manifest)).toEqual([
      "schema",
      "commit",
      "pr_head_sha",
      "base_ref",
      "zip",
      "zip_sha256",
    ]);
    expect(manifest).toEqual({
      schema: 1,
      commit: COMMIT,
      pr_head_sha: "d".repeat(40),
      base_ref: "main",
      zip: "herdr-my-orca.zip",
      zip_sha256: createHash("sha256").update("zip-bytes").digest("hex"),
    });
  });

  it("maps empty environment values to null", () => {
    const manifest = buildManifest({ zipPath, commit: COMMIT, prHeadSha: "", baseRef: undefined });
    expect(manifest.pr_head_sha).toBeNull();
    expect(manifest.base_ref).toBeNull();
  });
});
