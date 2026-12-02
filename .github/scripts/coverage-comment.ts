import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

type CoverageMetric = { pct: number };
type CoverageTotal = Record<string, CoverageMetric>;

const METRICS: ReadonlyArray<readonly [label: string, key: string]> = [
  ["Statements", "statements"],
  ["Branches", "branches"],
  ["Functions", "functions"],
  ["Lines", "lines"],
];

const pct = (value: number): string => `${value.toFixed(2)}%`;

const signed = (value: number): string => {
  if (Number(value.toFixed(2)) === 0) return "0.00 pts";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)} pts`;
};

const loadTotal = (path: string): CoverageTotal => JSON.parse(readFileSync(path, "utf8")).total;

export const repository = (): string => {
  const fromEnvironment = process.env.GITHUB_REPOSITORY;
  if (fromEnvironment) return fromEnvironment;
  const remote = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  return remote
    .replace(/\.git$/, "")
    .replace(/^.*?:/, "")
    .replace(/^.*?github\.com\//, "");
};

export const commitUrl = (repo: string, sha: string): string =>
  `https://github.com/${repo}/commit/${sha}`;

export const render = (
  current: CoverageTotal,
  baseline: CoverageTotal | null,
  baseUrl: string,
  headUrl: string,
): string => {
  const lines = [
    "<!-- herdr-coverage-report -->",
    "## Coverage (informational, never fails CI)",
    "",
    `| Metric | [Base](${baseUrl}) | [Head](${headUrl}) | Delta |`,
    "|---|---:|---:|---:|",
  ];
  for (const [label, key] of METRICS) {
    const now = current[key].pct;
    const before = baseline?.[key]?.pct;
    if (before === undefined) lines.push(`| ${label} | N/A | ${pct(now)} | N/A |`);
    else lines.push(`| ${label} | ${pct(before)} | ${pct(now)} | ${signed(now - before)} |`);
  }
  if (baseline === null) {
    lines.push(
      "",
      "No baseline: the base commit has no coverage artifact and could not be measured. " +
        "Deltas are N/A.",
    );
  }
  return `${lines.join("\n")}\n`;
};

export const buildReport = (argv: string[]): string => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      "base-sha": { type: "string" },
      "head-sha": { type: "string" },
    },
  });
  const [currentPath, baselinePath] = positionals;
  if (positionals.length !== 2 || !values["base-sha"] || !values["head-sha"]) {
    throw new Error(
      "usage: coverage-comment.ts <current-summary.json> <baseline-summary.json> --base-sha SHA --head-sha SHA",
    );
  }
  const baseline = existsSync(baselinePath) ? loadTotal(baselinePath) : null;
  const repo = repository();
  return render(
    loadTotal(currentPath),
    baseline,
    commitUrl(repo, values["base-sha"]),
    commitUrl(repo, values["head-sha"]),
  );
};

if (import.meta.main) process.stdout.write(buildReport(process.argv.slice(2)));
