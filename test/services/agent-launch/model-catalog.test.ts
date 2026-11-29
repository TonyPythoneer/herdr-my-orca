import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  discoverModelCatalog,
  parseSavedAgentSettings,
} from "../../../src/services/agent-launch/model-catalog.js";
import type { AgentSpec } from "../../../src/services/agent-launch/agent-flyout.js";

test("parseSavedAgentSettings reads one agent and defaults missing input", () => {
  const snapshot = JSON.stringify({ claude: { model: "m" }, codex: { effort: "high" } });
  assert.deepEqual(parseSavedAgentSettings(snapshot, "claude").saved, { model: "m" });
  assert.deepEqual(parseSavedAgentSettings(snapshot, "absent").saved, {});
  assert.deepEqual(parseSavedAgentSettings(null, "claude"), { all: {}, saved: {} });
  assert.throws(() => parseSavedAgentSettings("{", "claude"));
});

test("discoverModelCatalog rejects an empty model list and falls back on the version", async () => {
  const spec = { command: "__no_such_cli__" } as AgentSpec;
  await assert.rejects(
    () => discoverModelCatalog(spec, "1.0", async () => []),
    /no models available/,
  );
  const found = await discoverModelCatalog(spec, "1.0", async () => [
    { id: "a", label: "a", efforts: [], fallbackEffort: "" },
  ]);
  assert.equal(found.version, "1.0");
  assert.equal(found.models.length, 1);
});
