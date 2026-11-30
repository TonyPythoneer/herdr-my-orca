import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

const script = fileURLToPath(
  new URL("../../scripts/migrate-mod-id-config-test.py", import.meta.url),
);

test("Mod ID configuration and runtime command migration", () => {
  execFileSync("python3", ["-I", script], { stdio: "pipe" });
}, 30_000);
