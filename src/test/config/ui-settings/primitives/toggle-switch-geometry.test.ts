import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as Geometry from "../../../../../src/config/ui-settings/primitives/toggle-switch-geometry.js";

it("toggle switch keeps the visible 27 x 17 track with an 11px thumb", () => {
  assert.equal(Geometry.TOGGLE_SWITCH__WIDTH_PX, 27);
  assert.equal(Geometry.TOGGLE_SWITCH__HEIGHT_PX, 17);
  assert.equal(Geometry.TOGGLE_SWITCH_THUMB__SIZE_PX, 11);
  assert.equal(Geometry.TOGGLE_SWITCH_THUMB__INSET_PX, 2);
  assert.equal(Geometry.TOGGLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX, 4);
});
