import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { it } from "vite-plus/test";

it("asset consumer modules compile", () => {
  for (const path of [
    "../../../../.vite/typed/mods/orca-files/main.js",
    "../../../../.vite/typed/mods/orca-bottom-status-bar/main.js",
    "../../../../.vite/typed/mods/orca-agent-settings/main.js",
  ])
    execFileSync(process.execPath, ["--check", fileURLToPath(new URL(path, import.meta.url))]);
});
