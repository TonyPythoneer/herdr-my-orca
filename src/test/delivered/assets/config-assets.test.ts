import { APP_PREFIX } from "../../../config/definitions/app.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { it } from "vite-plus/test";

it("asset consumer modules compile", () => {
  for (const path of [
    `../../../../.vite/typed/mods/${APP_PREFIX}-files/main.js`,
    `../../../../.vite/typed/mods/${APP_PREFIX}-bottom-status-bar/main.js`,
    `../../../../.vite/typed/mods/${APP_PREFIX}-agent-settings/main.js`,
  ])
    execFileSync(process.execPath, ["--check", fileURLToPath(new URL(path, import.meta.url))]);
});
