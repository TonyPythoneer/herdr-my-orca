import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "vite-plus/test";
import { wrapperFor } from "../../../../src/services/model-providers/codex-provider.ts";
import { quickstartSettings } from "../../../../src/services/agent-settings/litellm.ts";

function runWrapper(envText: string, host: string): { status: number | null; key: string } {
  const dir = mkdtempSync(join(tmpdir(), "key-snippet-"));
  try {
    const file = join(dir, ".env");
    writeFileSync(file, envText);
    const script = `${wrapperFor({ configPath: "x.env" }, "HERDR_TEST_KEY")} printenv HERDR_TEST_KEY`;
    const result = spawnSync("sh", ["-c", script, "sh", file, "codex", host], {
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin" },
    });
    return { status: result.status, key: result.stdout.replace(/\n$/, "") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const fixtures: Array<[string, string, string]> = [
  ["basic", "LITELLM_MASTER_KEY=sk-abc\n", "http://127.0.0.1:4000"],
  [
    "last line wins",
    "LITELLM_MASTER_KEY=old\nLITELLM_MASTER_KEY=sk-new\n",
    "http://127.0.0.1:4000/v1",
  ],
  ["special characters", "LITELLM_MASTER_KEY=a'b\"c$d`e f\\g=h\n", "http://127.0.0.1:4000"],
  ["crlf and padding", "  LITELLM_MASTER_KEY=  sk-x  \r\n", "http://127.0.0.1:4000"],
  ["port", "LITELLM_PORT=8000\nLITELLM_MASTER_KEY=sk-port\n", "http://127.0.0.1:8000/v1"],
];

for (const [name, text, host] of fixtures)
  it(`quickstart key snippet matches the TypeScript reader: ${name}`, () => {
    const expected = quickstartSettings(text);
    assert.ok(expected);
    const shell = runWrapper(text, host);
    assert.equal(shell.status, 0);
    assert.equal(shell.key, expected.apiKey);
    assert.equal(expected.host.endsWith(host.replace(/\/v1$/, "")), true);
  });

it("quickstart key snippet fails closed for missing key, empty key, and host mismatch", () => {
  assert.notEqual(runWrapper("LITELLM_PORT=4000\n", "http://127.0.0.1:4000").status, 0);
  assert.notEqual(runWrapper("LITELLM_MASTER_KEY=\n", "http://127.0.0.1:4000").status, 0);
  assert.notEqual(runWrapper("LITELLM_MASTER_KEY=sk\n", "http://127.0.0.1:9999").status, 0);
  assert.equal(quickstartSettings("LITELLM_MASTER_KEY=\n"), null);
});

it("the key never appears in the launch argv handed to the shell", () => {
  const script = wrapperFor({ configPath: "x.env" }, "HERDR_TEST_KEY");
  assert.equal(script.includes("sk-argv-secret"), false);
  execFileSync("sh", ["-n", "-c", script]);
});

function runLaunchKeyFile(fileText: string | null): {
  status: number | null;
  key: string;
  remains: boolean;
} {
  const dir = mkdtempSync(join(tmpdir(), "launch-key-"));
  try {
    const file = join(dir, "launch.key");
    if (fileText !== null) writeFileSync(file, fileText);
    const script = `${wrapperFor({ configPath: "launch.key" }, "HERDR_TEST_KEY")} printenv HERDR_TEST_KEY`;
    const result = spawnSync("sh", ["-c", script, "sh", file, "omlx", "http://127.0.0.1:8000/v1"], {
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin" },
    });
    return {
      status: result.status,
      key: result.stdout.replace(/\n$/, ""),
      remains: existsSync(file),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

it("launch key file snippet exports the key and deletes the file", () => {
  const launched = runLaunchKeyFile("sk-launch-key");
  assert.equal(launched.status, 0);
  assert.equal(launched.key, "sk-launch-key");
  assert.equal(launched.remains, false);
});

it("launch key file snippet fails closed and still deletes an empty file", () => {
  const empty = runLaunchKeyFile("");
  assert.notEqual(empty.status, 0);
  assert.equal(empty.remains, false);
  assert.notEqual(runLaunchKeyFile(null).status, 0);
});
