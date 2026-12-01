import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { APP_DEFAULT, validateAppConfig } from "../../config/definitions/app.js";
import { modManifestFiles } from "../../vite-plus/config/mod-manifests.js";

test("typed mod metadata generates the host manifest inventory", () => {
  const files = modManifestFiles(APP_DEFAULT);
  assert.equal(files.size, 24);
  assert.deepEqual(JSON.parse(String(files.get("mods/orca-agent-settings/mod.json"))), {
    place: "none",
    focusable: true,
  });
  assert.deepEqual(JSON.parse(String(files.get("mods/orca-context-menu/mod.json"))), {
    place: "none",
    overlay: { width: 240 },
  });
  assert.deepEqual(JSON.parse(String(files.get("mods/orca-welcome-page/mod.json"))), {
    place: "none",
    title: "Landing",
    focusable: false,
  });
  for (const [path, bytes] of files) {
    assert.match(path, /^mods\/orca-[^/]+\/mod\.json$/);
    assert.ok(JSON.parse(String(bytes)).place === "none");
  }
});

test("typed mod metadata derives product mod paths without changing host-fixed files", () => {
  const app = validateAppConfig({ app_name: "Brain", app_prefix: "brain" });
  const files = modManifestFiles(app);
  assert.equal(files.size, 24);
  assert.ok(files.has("mods/brain-agent-settings/mod.json"));
  assert.ok(!files.has("mods/orca-agent-settings/mod.json"));
});
