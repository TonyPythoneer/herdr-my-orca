import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { buildReport, commitUrl, render, repository } from "./coverage-comment.ts";

const BASE = "b".repeat(40);
const HEAD = "h".repeat(40);
const REPO = "owner/repo";
const BASE_URL = commitUrl(REPO, BASE);
const HEAD_URL = commitUrl(REPO, HEAD);

const total = (statements: number, branches = 50, functions = 60, lines = 70) => ({
  statements: { pct: statements },
  branches: { pct: branches },
  functions: { pct: functions },
  lines: { pct: lines },
});

const summaryFile = (statements: number) => JSON.stringify({ total: total(statements) });

describe("render", () => {
  it("reports delta against the base commit", () => {
    const text = render(total(81), total(80), BASE_URL, HEAD_URL);
    expect(text).toContain("| Statements | 80.00% | 81.00% | +1.00 pts |");
  });

  it("shows zero delta for identical totals", () => {
    const totals = total(80);
    expect(render(totals, totals, BASE_URL, HEAD_URL)).toContain(
      "| Lines | 70.00% | 70.00% | 0.00 pts |",
    );
  });

  it("renders N/A when there is no baseline", () => {
    const text = render(total(80), null, BASE_URL, HEAD_URL);
    expect(text).toContain("| Statements | N/A | 80.00% | N/A |");
    expect(text).toContain("could not be measured");
  });

  it("links the headers to commit pages", () => {
    const text = render(total(80), total(80), BASE_URL, HEAD_URL);
    expect(text).toContain(`| Metric | [Base](${BASE_URL}) | [Head](${HEAD_URL}) | Delta |`);
    expect(BASE_URL).toBe(`https://github.com/owner/repo/commit/${BASE}`);
    expect(text).not.toContain("utm_");
  });

  it("omits footer commit lines", () => {
    const text = render(total(80), total(80), BASE_URL, HEAD_URL);
    expect(text).not.toContain("Base commit:");
    expect(text).not.toContain("Head commit:");
  });

  it("never mentions a main branch baseline", () => {
    expect(render(total(80), null, BASE_URL, HEAD_URL)).not.toContain("main");
  });

  it("starts with the marker and ends with a newline", () => {
    const text = render(total(80), null, BASE_URL, HEAD_URL);
    expect(text.startsWith("<!-- herdr-coverage-report -->\n")).toBe(true);
    expect(text.endsWith("\n")).toBe(true);
  });
});

describe("repository", () => {
  const original = process.env.GITHUB_REPOSITORY;

  beforeEach(() => {
    process.env.GITHUB_REPOSITORY = REPO;
  });

  afterEach(() => {
    if (original === undefined) delete process.env.GITHUB_REPOSITORY;
    else process.env.GITHUB_REPOSITORY = original;
  });

  it("reads GITHUB_REPOSITORY", () => {
    expect(repository()).toBe(REPO);
  });
});

describe("buildReport", () => {
  let dir: string;
  const original = process.env.GITHUB_REPOSITORY;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "coverage-comment-"));
    process.env.GITHUB_REPOSITORY = REPO;
    writeFileSync(join(dir, "current.json"), summaryFile(80));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    if (original === undefined) delete process.env.GITHUB_REPOSITORY;
    else process.env.GITHUB_REPOSITORY = original;
  });

  const argv = (baseline: string) => [
    join(dir, "current.json"),
    baseline,
    "--base-sha",
    BASE,
    "--head-sha",
    HEAD,
  ];

  it("does not borrow a baseline from a missing file", () => {
    const text = buildReport(argv(join(dir, "absent.json")));
    expect(text).toContain("| Lines | N/A | 70.00% | N/A |");
  });

  it("compares against a present baseline file", () => {
    writeFileSync(join(dir, "baseline.json"), summaryFile(75));
    const text = buildReport(argv(join(dir, "baseline.json")));
    expect(text).toContain("| Statements | 75.00% | 80.00% | +5.00 pts |");
  });

  it("rejects a missing commit sha", () => {
    expect(() => buildReport([join(dir, "current.json"), join(dir, "absent.json")])).toThrow(
      /usage/,
    );
  });
});
