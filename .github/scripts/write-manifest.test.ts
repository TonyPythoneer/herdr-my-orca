import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildManifest } from "./write-manifest";

const COMMIT = "c".repeat(40);
const versions = {
  bun: "1.5.0",
  herdr_app: "0.1.20",
};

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
      versions,
      prHeadSha: "d".repeat(40),
      baseRef: "develop",
      runId: "12345",
      runAttempt: "2",
    });
    expect(manifest).toEqual({
      schema: 3,
      commit: COMMIT,
      pr_head_sha: "d".repeat(40),
      base_ref: "develop",
      github_run_id: "12345",
      github_run_attempt: "2",
      zip: "herdr-my-orca.zip",
      zip_sha256: createHash("sha256").update("zip-bytes").digest("hex"),
      ...versions,
    });
  });

  it("maps empty environment values to null", () => {
    const manifest = buildManifest({
      zipPath,
      commit: COMMIT,
      prHeadSha: "",
      baseRef: undefined,
      versions,
    });
    expect(manifest.pr_head_sha).toBeNull();
    expect(manifest.base_ref).toBeNull();
  });
});
