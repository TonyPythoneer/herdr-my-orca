import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  CiFailure,
  type CiRun,
  DEADLINE_SECONDS,
  POLL_SECONDS,
  fetchDelivery,
  verify,
} from "./ci-delivery.ts";
import { buildManifest } from "./write-manifest.ts";

const HEAD = "a".repeat(40);
const REPO = "owner/repo";

const writeArtifact = (
  directory: string,
  options: { zipBytes?: string; schema?: number; head?: string } = {},
): void => {
  const digest = createHash("sha256").update("zip").digest("hex");
  const head = options.head ?? HEAD;
  writeFileSync(join(directory, "herdr-my-orca.zip"), options.zipBytes ?? "zip");
  writeFileSync(join(directory, "herdr-my-orca.zip.sha256"), `${digest}  herdr-my-orca.zip\n`);
  writeFileSync(
    join(directory, "manifest.json"),
    JSON.stringify({
      schema: options.schema ?? 1,
      pr_head_sha: head,
      commit: head,
      zip_sha256: digest,
    }),
  );
};

const run = (runId: number, status: string, conclusion: string | null = null): CiRun => ({
  databaseId: runId,
  headSha: HEAD,
  status,
  conclusion,
});

class FakeClock {
  now = 0;
  sleeps: number[] = [];

  nowSeconds = (): number => this.now;

  sleepSeconds = async (seconds: number): Promise<void> => {
    this.sleeps.push(seconds);
    this.now += seconds;
  };
}

describe("verify", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "ci-delivery-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("accepts a matching artifact", () => {
    writeArtifact(dir);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => verify(dir, HEAD)).not.toThrow();
  });

  it("rejects a tampered zip", () => {
    writeArtifact(dir, { zipBytes: "tampered" });
    expect(() => verify(dir, HEAD)).toThrow(CiFailure);
  });

  it("rejects another head", () => {
    writeArtifact(dir);
    expect(() => verify(dir, "b".repeat(40))).toThrow(/pr_head_sha/);
  });

  it("rejects an unknown schema", () => {
    writeArtifact(dir, { schema: 2 });
    expect(() => verify(dir, HEAD)).toThrow(/unsupported manifest schema/);
  });

  it("accepts the manifest written by write-manifest", () => {
    writeArtifact(dir);
    writeFileSync(
      join(dir, "manifest.json"),
      JSON.stringify(
        buildManifest({
          zipPath: join(dir, "herdr-my-orca.zip"),
          commit: HEAD,
          prHeadSha: HEAD,
          baseRef: "main",
        }),
        null,
        2,
      ),
    );
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => verify(dir, HEAD)).not.toThrow();
  });
});

describe("fetchDelivery", () => {
  let dir: string;
  let clock: FakeClock;
  let downloads: number[];

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "ci-delivery-"));
    clock = new FakeClock();
    downloads = [];
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  const download = (_repo: string, runId: number, _head: string, directory: string): void => {
    downloads.push(runId);
    writeArtifact(directory);
  };

  const fetch = (runs: Array<CiRun | null>) => {
    const remaining = [...runs];
    const listRuns = (): CiRun | null => (remaining.length > 1 ? remaining.shift()! : remaining[0]);
    return fetchDelivery(dir, HEAD, REPO, { listRuns, download, clock });
  };

  it("waits through in-progress runs then downloads the successful one", async () => {
    await fetch([null, run(7, "in_progress"), run(7, "completed", "success")]);
    expect(downloads).toEqual([7]);
    expect(clock.sleeps).toEqual([POLL_SECONDS, POLL_SECONDS]);
  });

  it("fails without download when the run concluded unsuccessfully", async () => {
    await expect(fetch([run(9, "completed", "failure")])).rejects.toThrow(/concluded 'failure'/);
    expect(downloads).toEqual([]);
    expect(clock.sleeps).toEqual([]);
  });

  it("times out after the deadline without a completed run", async () => {
    await expect(fetch([null])).rejects.toThrow(/within 60 minutes/);
    expect(downloads).toEqual([]);
    expect(clock.sleeps.length).toBe(DEADLINE_SECONDS / POLL_SECONDS);
    expect(clock.now).toBe(DEADLINE_SECONDS);
  });
});
