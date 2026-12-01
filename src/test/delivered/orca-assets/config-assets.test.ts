import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { it } from "vite-plus/test";

it("asset consumer modules compile", () => {
  for (const path of [
    "../../../../.vite/typed/orca-files-main.js",
    "../../../../.vite/typed/orca-bottom-status-bar-main.js",
    "../../../../.vite/typed/components/agent-settings/page-view.js",
  ])
    execFileSync(process.execPath, ["--check", fileURLToPath(new URL(path, import.meta.url))]);
});
