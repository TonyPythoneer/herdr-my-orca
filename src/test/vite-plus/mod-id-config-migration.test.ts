import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

const script = fileURLToPath(
  new URL("../../../src/vite-plus/tasks/diagnostics/migrate-mod-id-config.py", import.meta.url),
);

test("Mod ID configuration and runtime command migration", () => {
  execFileSync("python3", ["-I", script, "--help"], { stdio: "pipe" });
}, 30_000);
