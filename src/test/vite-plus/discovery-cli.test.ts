import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vitest";
import { main } from "@/vite-plus/tasks/discovery/ui";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const SCRIPT = "src/vite-plus/tasks/discovery/ui.ts";

type CliResult = { code: number | null; stdout: string; stderr: string };

function runCli(args: string[]): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--tsconfig-override=tsconfig.layout.json", SCRIPT, ...args],
      {
        cwd: ROOT,
        env: { ...process.env },
      },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

async function runMain(args: string[]): Promise<CliResult> {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...values: unknown[]) => {
    stdout.push(values.map((value) => String(value)).join(" "));
  };
  console.error = (...values: unknown[]) => {
    stderr.push(values.map((value) => String(value)).join(" "));
  };
  try {
    const code = await main(args);
    return { code, stdout: stdout.join("\n"), stderr: stderr.join("\n") };
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
}

test.for([
  {
    name: "no command prints usage",
    args: [] as string[],
    code: 0,
    match:
      /usage: bun --tsconfig-override=tsconfig.layout.json src\/vite-plus\/tasks\/discovery\/ui.ts/,
  },
  {
    name: "help prints usage",
    args: ["help"],
    code: 0,
    match:
      /usage: bun --tsconfig-override=tsconfig.layout.json src\/vite-plus\/tasks\/discovery\/ui.ts/,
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
    const result = await runMain(args);
    assert.equal(result.code, code);
    const output = `${result.stdout}\n${result.stderr}`;
    assert.match(output, match);
  },
  180_000,
);

test("an unknown command fails with usage via the CLI entrypoint", async () => {
  const result = await runCli(["nope"]);
  assert.equal(result.code, 1);
  const output = `${result.stdout}\n${result.stderr}`;
  assert.match(output, /unknown command "nope"/);
  assert.match(
    output,
    /usage: bun --tsconfig-override=tsconfig.layout.json src\/vite-plus\/tasks\/discovery\/ui.ts/,
  );
}, 180_000);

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
}, 180_000);
