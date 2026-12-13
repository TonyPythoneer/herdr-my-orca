import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const VPX = join(ROOT, "node_modules/.bin/vpx");
const SCRIPT = "src/vite-plus/tasks/discovery/ui.ts";

type CliResult = { code: number | null; stdout: string; stderr: string };

function runCli(args: string[]): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(VPX, ["--tsconfig", "tsconfig.layout.json", SCRIPT, ...args], {
      cwd: ROOT,
      env: { ...process.env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

test.concurrent.for([
  {
    name: "no command prints usage",
    args: [] as string[],
    code: 0,
    match: /usage: vp run discovery/,
  },
  { name: "help prints usage", args: ["help"], code: 0, match: /usage: vp run discovery/ },
  {
    name: "an unknown command fails with usage",
    args: ["nope"],
    code: 1,
    match: /unknown command "nope"/,
  },
  {
    name: "config list prints config declarations",
    args: ["config", "list"],
    code: 0,
    match: /src\/settings\//,
  },
  {
    name: "find prints matches",
    args: ["find", "Agent Launch Options"],
    code: 0,
    match: /agent-launch-options|nothing matches/,
  },
  {
    name: "where resolves a component",
    args: ["where", "Menu"],
    code: 0,
    match: /menu/,
  },
  {
    name: "impact resolves a source file",
    args: ["impact", "src/app/components/right-sidebar/file-explorer/content-search.ts"],
    code: 0,
    match: /search\.ts/,
  },
  {
    name: "outline reports an unknown mod",
    args: ["outline", "nonexistent-mod"],
    code: 0,
    match: /unknown mod/,
  },
  {
    name: "mod reports a real mod",
    args: ["mod", "orca-header"],
    code: 0,
    match: /orca-header/,
  },
  { name: "pages lists layout blocks", args: ["pages"], code: 0, match: /.+/ },
  {
    name: "audit prints the interactive report",
    args: ["audit"],
    code: 0,
    match: /interactive builders/,
  },
  {
    name: "index prints a summary",
    args: ["index"],
    code: 0,
    match: /mods, .* components/,
  },
  {
    name: "recording without a path fails",
    args: ["recording"],
    code: 1,
    match: /recording needs a JSON file path/,
  },
])(
  "$name",
  async ({ args, code, match }) => {
    const result = await runCli(args);
    assert.equal(result.code, code);
    const output = `${result.stdout}\n${result.stderr}`;
    assert.match(output, match);
  },
  180_000,
);

test("index writes the whole index to --out", async () => {
  const dir = await mkdtemp(join(tmpdir(), "discovery-index-"));
  try {
    const out = join(dir, "index.json");
    const result = await runCli(["index", "--out", out]);
    assert.equal(result.code, 0);
    const written = JSON.parse(await readFile(out, "utf8")) as Record<string, unknown>;
    assert.ok(Array.isArray(written.components));
    assert.ok(written.mods);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
