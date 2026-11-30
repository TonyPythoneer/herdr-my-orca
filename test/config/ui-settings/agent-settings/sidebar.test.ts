import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as SidebarUI from "../../../../src/config/ui-settings/agent-settings/sidebar.js";

it("agent availability switch uses its visible track dimensions", () => {
  assert.equal(SidebarUI.ENABLE_SWITCH__WIDTH_PX, 27);
  assert.equal(SidebarUI.ENABLE_SWITCH__HEIGHT_PX, 17);
  assert.equal(Object.hasOwn(SidebarUI, "hitWidth"), false);
  assert.equal(Object.hasOwn(SidebarUI, "hitHeight"), false);
});
