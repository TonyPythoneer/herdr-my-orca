import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { it } from "vite-plus/test";
import { SPECS } from "../../config/definitions/agent-launch-specs.js";
import { loadBuildEntries } from "../../vite-plus/tasks/deploy/build-manifests.js";
import { runPiProviderContract } from "../../vite-plus/tasks/deploy/verify-output.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const candidate = process.env.HERDR_DELIVERY_CANDIDATE ?? join(root, "dist");
const entries = loadBuildEntries(root);

for (const entry of entries) {
  it(`loads ${entry.output} against the TypeScript host stubs`, async () => {
    await import(pathToFileURL(join(candidate, entry.output)).href);
  });
}

it("the built Pi provider satisfies the registration contract", async () => {
  const pi = entries.find(({ file }) => file === "pi-provider.js");
  assert.ok(pi, "missing Pi provider entry");
  const provider = (await import(pathToFileURL(join(candidate, pi.output)).href)).default;
  runPiProviderContract(provider);
});

it("the new-tab bundle leaves agent launch templates in the agent options bundle", () => {
  const menu = entries.find(({ mod }) => mod === "MOD__NEW_TAB_MENU_ID");
  const options = entries.find(
    ({ mod, file }) => mod === "MOD__AGENT_LAUNCH_OPTIONS_ID" && file === "main.js",
  );
  assert.ok(menu && options);
  const flag = SPECS.pi.options.systemPrompt.argv[0];
  assert.ok(readFileSync(join(candidate, options.output), "utf8").includes(flag));
  assert.ok(!readFileSync(join(candidate, menu.output), "utf8").includes(flag));
});
