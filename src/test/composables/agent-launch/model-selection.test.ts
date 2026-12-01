import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  SPECS,
  getAvailableModelsForSource,
  getSelectedModel,
} from "../../../../src/services/agent-launch/agent-launch.js";
import {
  selectModelAndEffort,
  type ValueState,
} from "../../../../src/composables/agent-launch/model-selection.js";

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
