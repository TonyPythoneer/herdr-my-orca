import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

test("file explorer editor module compiles", () => {
  execFileSync(process.execPath, [
    "--check",
    fileURLToPath(new URL("../../../../.vite/typed/orca-files-main.js", import.meta.url)),
  ]);
});
