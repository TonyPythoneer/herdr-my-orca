import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  SPECS,
  getAvailableModelsForSource,
  getSelectedModel,
} from "@/app/services/agent/agent-launch";
import { orderedProviderEntries } from "@/app/overlays/agent-launch-options/provider-list";
import { selectModelAndEffort, type ValueState } from "@/app/services/agent/model-selection";

it("keeps valid effort and clears unsupported fast mode for a new model", () => {
  const values: ValueState = { model: "old", effort: "high", fast: true };
  selectModelAndEffort(values, SPECS.claude, "none", {
    id: "new",
    label: "New",
    efforts: ["low", "high"],
  });
  assert.equal(values.model, "new");
  assert.equal(values.effort, "high");
  assert.equal(values.fast, false);
  selectModelAndEffort(values, SPECS.claude, "none", null);
  assert.equal(values.model, null);
  assert.equal(values.effort, null);
});

it("keeps the saved provider order first and appends unlisted providers", () => {
  const record = (name: string) => ({ name });
  const providers = {
    omlx: record("oMLX"),
    kilo: record("kilo"),
    other: record("Other"),
  };
  assert.deepEqual(orderedProviderEntries(providers, ["kilo", "omlx"]), [
    ["kilo", providers.kilo],
    ["omlx", providers.omlx],
    ["other", providers.other],
  ]);
  assert.deepEqual(orderedProviderEntries(providers, []), Object.entries(providers));
});

it("deduplicates provider model ids when listing models for pi", () => {
  const models = getAvailableModelsForSource(SPECS.pi, "pi", "kilo", null, {
    models: ["a", "a", ""],
    modelInfo: {
      a: { contextWindow: 128_000, maxTokens: 8_192 },
      "": { contextWindow: 128_000, maxTokens: 8_192 },
    },
  });
  assert.deepEqual(models, [{ id: "a", label: "a", efforts: [] }]);
});

it("keeps kilo models without stored model info visible for pi", () => {
  const models = getAvailableModelsForSource(SPECS.pi, "pi", "kilo", null, {
    models: ["kilo-auto/free", "anthropic/claude-opus-5.5", "tiny-model"],
    modelInfo: {
      "anthropic/claude-opus-5.5": { contextWindow: 1_000_000, maxTokens: 128_000 },
      "tiny-model": { contextWindow: 4_096, maxTokens: 1_024 },
    },
  });
  assert.deepEqual(
    models?.map((model) => model.id),
    ["kilo-auto/free", "anthropic/claude-opus-5.5"],
  );
});

it("keeps the native catalog when the native source is selected", () => {
  const models = [{ id: "a", label: "A", efforts: [] }];
  assert.equal(
    getAvailableModelsForSource(SPECS.claude, "claude", "none", models, undefined),
    models,
  );
});

it("returns the selected model from the active catalog", () => {
  const models = [
    { id: "a", label: "A", efforts: [] },
    { id: "b", label: "B", efforts: [] },
  ];
  assert.equal(getSelectedModel(models, "b"), models[1]);
  assert.equal(getSelectedModel(models, null), undefined);
});
