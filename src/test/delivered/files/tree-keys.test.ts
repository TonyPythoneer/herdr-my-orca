import { APP_PREFIX } from "../../../config/definitions/app.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";

test("file explorer tree navigation module compiles", () => {
  execFileSync(process.execPath, [
    "--check",
    fileURLToPath(
      new URL(`../../../../.vite/typed/mods/${APP_PREFIX}-files/main.js`, import.meta.url),
    ),
  ]);
});
