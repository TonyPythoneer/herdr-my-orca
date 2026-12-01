import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import type { AgentSpec } from "../../../../src/services/agent-launch/agent-launch.js";
import {
  discoverModelCatalog,
  modelListErrorMessage,
} from "../../../../src/services/agent-launch/model-catalog.js";

const env = vi.hoisted(() => ({ version: null as string | null }));

vi.mock("herdr", () => ({
  exec: async () => {
    if (env.version === null) throw new Error("not installed");
    return { code: 0, stdout: env.version, stderr: "" };
  },
}));

beforeEach(() => {
  env.version = null;
});

const spec = { command: "agent" } as AgentSpec;
const model = { id: "a", label: "a", efforts: [], fallbackEffort: "" };

test("discoverModelCatalog rejects an empty model list", async () => {
  await assert.rejects(
    () => discoverModelCatalog(spec, "1.0", async () => []),
    /no models available/,
  );
});

test("discoverModelCatalog keeps the fallback version when the probe fails", async () => {
  const found = await discoverModelCatalog(spec, "1.0", async () => [model]);
  assert.deepEqual(found, { version: "1.0", models: [model] });
});

test("discoverModelCatalog prefers the probed version", async () => {
  env.version = "agent 2.3.4\n";
  const found = await discoverModelCatalog(spec, "1.0", async () => [model]);
  assert.equal(found.version, "agent 2.3.4");
});

test("model list failures name the cause", () => {
  assert.equal(modelListErrorMessage(new Error("offline")), "Could not list models: offline");
});
