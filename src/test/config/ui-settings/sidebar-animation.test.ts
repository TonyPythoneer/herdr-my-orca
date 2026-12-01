import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import * as settings from "../../../../src/config/ui-settings/sidebar-animation.js";

it("sidebar animation settings keep the established duration and content translate", () => {
  assert.equal(settings.SIDEBAR_ANIMATION__DURATION_MS, 500);
  assert.equal(settings.SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX, 28);
});
