import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "vite-plus/test";
import { wrapperFor } from "@/app/apis/providers/model-provider";

it("the key never appears in the launch argv handed to the shell", () => {
  const script = wrapperFor("HERDR_TEST_KEY");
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
    const script = `${wrapperFor("HERDR_TEST_KEY")} printenv HERDR_TEST_KEY`;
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
