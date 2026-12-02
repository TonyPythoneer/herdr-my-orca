import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { it } from "vite-plus/test";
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
