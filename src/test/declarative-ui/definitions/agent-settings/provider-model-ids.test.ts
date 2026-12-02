import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import {
  providerModelItemId,
  providerModelNames,
} from "../../../../declarative-ui/definitions/agent-settings/provider-model-ids.ts";

vi.mock("herdr", () => ({ appHome: () => "", theme: () => ({}) }));

test("provider and model identities use an unambiguous stable tuple", () => {
  assert.notEqual(providerModelItemId("a-b", "c"), providerModelItemId("a", "b-c"));
  assert.equal(providerModelItemId("provider", "model"), providerModelItemId("provider", "model"));
});

test("provider model rows contain unique string model identities", () => {
  assert.deepEqual(providerModelNames(["model", "model", {}, null]), ["model"]);
});

test("provider model IDs remain tied to models when rows are reordered or filtered", () => {
  const before = providerModelNames(["alpha", "beta", "removed"]);
  const beforeIds = new Map(before.map((model) => [model, providerModelItemId("provider", model)]));
  const after = providerModelNames(["inserted", "beta", "alpha"]);

  for (const model of after.filter((model) => beforeIds.has(model))) {
    assert.equal(providerModelItemId("provider", model), beforeIds.get(model));
  }
  assert.equal(
    providerModelItemId("provider", "alpha"),
    beforeIds.get("alpha"),
    "filtering another model leaves alpha's ID unchanged",
  );
  assert.notEqual(providerModelItemId("provider", "inserted"), beforeIds.get("alpha"));
});
