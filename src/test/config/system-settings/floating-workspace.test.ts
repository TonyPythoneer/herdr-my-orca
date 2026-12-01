import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as System from "../../../../src/config/system-settings/floating-workspace.js";

it("floating workspace poll interval preserves its existing cadence", () => {
  assert.equal(System.FLOATING_WORKSPACE__POLL_INTERVAL_MS, 1_000);
});
