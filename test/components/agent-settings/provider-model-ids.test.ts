import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import {
  providerModelItemId,
  providerModelNames,
} from "../../../src/components/agent-settings/provider-model-ids.ts";

vi.mock("herdr", () => ({ appHome: () => "", theme: () => ({}) }));

test("provider and model identities use an unambiguous stable tuple", () => {
  assert.notEqual(providerModelItemId("a-b", "c"), providerModelItemId("a", "b-c"));
  assert.equal(providerModelItemId("provider", "model"), providerModelItemId("provider", "model"));
});

test("provider model rows contain unique string model identities", () => {
  assert.deepEqual(providerModelNames(["model", "model", {}, null]), ["model"]);
});
