import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, platform, release } from "node:os";
import { join } from "node:path";

type Samples = { count: number; p50_ms: number; p95_ms: number; samples_ms: number[] };

const BEFORE = [
  "--no-optional-locks",
  "-c",
  "core.fsmonitor=false",
  "status",
  "--porcelain=v2",
  "--branch",
];
const AFTER = [...BEFORE, "--untracked-files=no"];

function git(cwd: string, args: string[]): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

function measure(cwd: string, args: string[]): { elapsed: number; headers: string[] } {
  const start = process.hrtime.bigint();
  const output = git(cwd, args);
  const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
  return { elapsed, headers: output.split("\n").filter((line) => line.startsWith("# branch.")) };
}

function percentile(sorted: number[], fraction: number): number {
  return sorted[Math.ceil(sorted.length * fraction) - 1];
}

function stats(samples: number[]): Samples {
  const sorted = [...samples].sort((a, b) => a - b);
  const median =
    sorted.length % 2
      ? sorted[(sorted.length - 1) / 2]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  return {
    count: samples.length,
    p50_ms: round(median),
    p95_ms: round(percentile(sorted, 0.95)),
    samples_ms: samples,
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function option(argv: string[], name: string, fallback: string): string {
  const index = argv.indexOf(name);
  return index >= 0 ? (argv[index + 1] ?? fallback) : fallback;
}

function createFixture(root: string, files: number): void {
  git(root, ["init", "-q", "-b", "main"]);
  git(root, [
    "-c",
    "user.name=Benchmark",
    "-c",
    "user.email=benchmark@example.invalid",
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "fixture",
  ]);
  for (let i = 0; i < files; i++) {
    const folder = join(root, `dir-${String(Math.floor(i / 100)).padStart(5, "0")}`);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `file-${i}`), "");
  }
}

function sample(
  root: string,
  samples: number,
  results: Record<"before" | "after", number[]>,
): void {
  const expected = measure(root, BEFORE).headers;
  const actual = measure(root, AFTER).headers;
  if (JSON.stringify(expected) !== JSON.stringify(actual) || !actual.includes("# branch.head main"))
    throw new Error("branch headers differ between the before and after arguments");
  for (let i = 0; i < samples; i++) {
    const order: ["before" | "after", string[]][] = [
      ["before", BEFORE],
      ["after", AFTER],
    ];
    if (i % 2) order.reverse();
    for (const [name, args] of order) {
      const measured = measure(root, args);
      if (JSON.stringify(measured.headers) !== JSON.stringify(expected))
        throw new Error(`${name} branch headers changed during sampling`);
      results[name].push(measured.elapsed);
    }
  }
}

export function runGitStatusBenchmark(argv: string[]): string {
  const samples = Number(option(argv, "--samples", "30"));
  const files = Number(option(argv, "--files", "10000"));
  if (!(samples >= 30) || !(files >= 1))
    throw new Error("at least 30 samples and 1 untracked file required");

  const root = mkdtempSync(join(tmpdir(), "benchmark-git-status-"));
  const results: Record<"before" | "after", number[]> = { before: [], after: [] };
  try {
    createFixture(root, files);
    sample(root, samples, results);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }

  const before = stats(results.before);
  const after = stats(results.after);
  const reduction = (metric: "p50_ms" | "p95_ms") =>
    round((100 * (before[metric] - after[metric])) / before[metric]);
  const report = {
    scope: "synthetic git subprocess, not application latency",
    git_version: git(process.cwd(), ["--version"]).trim(),
    platform: `${platform()} ${release()}`,
    untracked_files: files,
    branch_headers_equal: true,
    before_args: BEFORE,
    after_args: AFTER,
    before,
    after,
    p50_ms_reduction_pct: reduction("p50_ms"),
    p95_ms_reduction_pct: reduction("p95_ms"),
  };
  const rendered = `${JSON.stringify(report, null, 2)}\n`;
  const output = option(argv, "--output", "");
  if (output) writeFileSync(output, rendered);
  return rendered;
}

if (import.meta.main) {
  process.stdout.write(runGitStatusBenchmark(process.argv.slice(2)));
}
