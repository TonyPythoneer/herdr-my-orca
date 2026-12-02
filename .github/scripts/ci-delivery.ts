import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ARTIFACT_ZIP = "herdr-my-orca.zip";
export const CHECKSUM_FILE = "herdr-my-orca.zip.sha256";
export const DEADLINE_SECONDS = 3600;
export const POLL_SECONDS = 30;

export class CiFailure extends Error {
  readonly annotate: boolean;

  constructor(message: string, annotate: boolean) {
    super(message);
    this.annotate = annotate;
  }
}

const failure = (message: string): CiFailure => new CiFailure(message, false);
const annotatedFailure = (message: string): CiFailure => new CiFailure(message, true);

export type CiRun = {
  databaseId: number;
  headSha: string;
  status: string;
  conclusion?: string | null;
};
export type ListRuns = (repo: string, head: string) => CiRun | null;
export type DownloadRun = (repo: string, runId: number, head: string, directory: string) => void;

export const requireEnv = (...names: string[]): Record<string, string> => {
  const values: Record<string, string> = {};
  for (const name of names) {
    const value = process.env[name];
    if (!value) throw failure(`${name} is required`);
    values[name] = value;
  }
  return values;
};

export const verify = (directory: string, head: string): void => {
  const [expectedDigest, expectedName] = readFileSync(join(directory, CHECKSUM_FILE), "utf8")
    .trim()
    .split(/\s+/);
  if (expectedName !== ARTIFACT_ZIP) {
    throw failure(`checksum file names '${expectedName}', expected '${ARTIFACT_ZIP}'`);
  }
  const digest = createHash("sha256")
    .update(readFileSync(join(directory, ARTIFACT_ZIP)))
    .digest("hex");
  if (digest !== expectedDigest) throw failure(`${ARTIFACT_ZIP}: checksum mismatch`);

  const manifest = JSON.parse(readFileSync(join(directory, "manifest.json"), "utf8"));
  if (manifest.schema !== 1)
    throw failure(`unsupported manifest schema: ${JSON.stringify(manifest)}`);
  if (manifest.pr_head_sha !== head) {
    throw failure(`manifest pr_head_sha ${manifest.pr_head_sha} != ${head}`);
  }
  if (manifest.commit !== head) throw failure(`manifest commit ${manifest.commit} != ${head}`);
  if (manifest.zip_sha256 !== digest) throw failure("zip digest does not match manifest");
  console.log(`verified commit ${head}, zip sha256 ${digest}`);
};

export const latestRun: ListRuns = (repo, head) => {
  const listing = execFileSync(
    "gh",
    [
      "run",
      "list",
      "--repo",
      repo,
      "--workflow",
      "ci.yml",
      "--event",
      "pull_request",
      "--limit",
      "100",
      "--json",
      "databaseId,headSha,status,conclusion",
    ],
    { encoding: "utf8" },
  );
  return (JSON.parse(listing) as CiRun[]).find((run) => run.headSha === head) ?? null;
};

export const downloadArtifact: DownloadRun = (repo, runId, head, directory) => {
  execFileSync(
    "gh",
    [
      "run",
      "download",
      String(runId),
      "--repo",
      repo,
      "-n",
      `herdr-delivery-${head}`,
      "-D",
      directory,
    ],
    { stdio: "inherit" },
  );
};

export type Clock = { nowSeconds: () => number; sleepSeconds: (seconds: number) => Promise<void> };

const systemClock: Clock = {
  nowSeconds: () => Date.now() / 1000,
  sleepSeconds: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
};

export const waitForSuccessfulRun = async (
  repo: string,
  head: string,
  listRuns: ListRuns,
  clock: Clock,
): Promise<number> => {
  const deadline = clock.nowSeconds() + DEADLINE_SECONDS;
  for (;;) {
    const run = listRuns(repo, head);
    if (run?.status === "completed") {
      if (run.conclusion !== "success") {
        throw annotatedFailure(
          `CI run ${run.databaseId} concluded '${run.conclusion ?? ""}' for ${head}`,
        );
      }
      return run.databaseId;
    }
    if (clock.nowSeconds() >= deadline) {
      throw annotatedFailure(`no completed CI run for ${head} within 60 minutes`);
    }
    console.log(
      `waiting for CI on ${head} (run=${run?.databaseId ?? "none"}, status=${run?.status ?? "none"})`,
    );
    await clock.sleepSeconds(POLL_SECONDS);
  }
};

export const fetchDelivery = async (
  directory: string,
  head: string,
  repo: string,
  options: { listRuns?: ListRuns; download?: DownloadRun; clock?: Clock } = {},
): Promise<void> => {
  const runId = await waitForSuccessfulRun(
    repo,
    head,
    options.listRuns ?? latestRun,
    options.clock ?? systemClock,
  );
  (options.download ?? downloadArtifact)(repo, runId, head, directory);
  verify(directory, head);
};

export const main = async (argv: string[]): Promise<void> => {
  const [mode, directory] = argv;
  if (argv.length !== 2 || (mode !== "fetch" && mode !== "verify")) {
    throw failure("usage: ci-delivery.ts fetch|verify <dir>");
  }
  const head = requireEnv("HEAD_SHA").HEAD_SHA;
  if (mode === "verify") {
    verify(directory, head);
    return;
  }
  await fetchDelivery(directory, head, requireEnv("GH_TOKEN", "REPO").REPO);
};

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    if (error instanceof CiFailure) {
      if (error.annotate) console.log(`::error::${error.message}`);
      else console.error(error.message);
      process.exitCode = 1;
      return;
    }
    throw error;
  });
}
