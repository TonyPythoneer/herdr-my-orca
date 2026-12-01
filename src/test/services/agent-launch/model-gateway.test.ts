import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { applyGatewayRoute } from "../../../../src/services/agent-launch/model-gateway.js";

const provider = { configPath: "/home/model-providers.json", host: "a.test", id: "acme" };

test("a direct route keeps the provider and the model", () => {
  assert.deepEqual(applyGatewayRoute(provider, provider, { direct: true }, "m1"), {
    provider,
    model: "m1",
  });
});

test("a gateway route replaces host, config path, aliases and model", () => {
  const record = { ...provider, modelInfo: { up: { contextWindow: 8 } } };
  const result = applyGatewayRoute(
    provider,
    record,
    {
      host: "127.0.0.1:4000",
      configPath: "/home/gateway.json",
      id: "gw",
      model: "alias-up",
      aliases: { up: "alias-up" },
    },
    "up",
  );
  assert.equal(result.model, "alias-up");
  assert.equal(result.provider.host, "127.0.0.1:4000");
  assert.equal(result.provider.configPath, "/home/gateway.json");
  assert.equal(result.provider.id, "gw");
  assert.deepEqual(result.provider.models, ["alias-up"]);
  assert.deepEqual(result.provider.modelInfo, { "alias-up": { contextWindow: 8 } });
});
