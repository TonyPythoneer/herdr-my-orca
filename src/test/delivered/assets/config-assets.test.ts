import { APP_PREFIX } from "../../../config/definitions/app.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { it } from "vite-plus/test";

it("the merged asset consumer bundle compiles", () => {
  const path = new URL(`../../../../dist/mods/${APP_PREFIX}/main.js`, import.meta.url);
  execFileSync(process.execPath, ["--check", fileURLToPath(path)]);
});
