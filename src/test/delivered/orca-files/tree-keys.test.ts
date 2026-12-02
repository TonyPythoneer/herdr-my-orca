import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

test("file explorer tree navigation module compiles", () => {
  execFileSync(process.execPath, [
    "--check",
    fileURLToPath(new URL("../../../../.vite/typed/mods/orca-files/main.js", import.meta.url)),
  ]);
});
