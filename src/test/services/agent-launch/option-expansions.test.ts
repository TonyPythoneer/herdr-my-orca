import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import {
  EXPANSIONS,
  resolveSelectedExpansions,
} from "../../../../src/services/agent-launch/option-expansions.js";

const options = {
  tools: { items: [{ id: "codex-mcp", expand: "codexMcp" }, { id: "plain" }] },
};

test("an expansion runs only when its selected item is in the option values", async () => {
  const spy = vi.spyOn(EXPANSIONS, "codexMcp").mockResolvedValue(["-c", "mcp=off"]);
  assert.deepEqual(await resolveSelectedExpansions(options, { tools: ["plain"] }), {});
  assert.equal(spy.mock.calls.length, 0);
  assert.deepEqual(await resolveSelectedExpansions(options, { tools: ["codex-mcp"] }), {
    codexMcp: ["-c", "mcp=off"],
  });
  assert.equal(spy.mock.calls.length, 1);
  spy.mockRestore();
});

test("options without a value list select nothing", async () => {
  assert.deepEqual(await resolveSelectedExpansions(options, {}), {});
});
