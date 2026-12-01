import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as SidebarUI from "../../../../../src/config/ui-settings/agent-settings/sidebar.js";

it("agent availability switch keeps no separate hit area and the sidebar top offset", () => {
  assert.equal(SidebarUI.ENABLE_SWITCH__TOP_OFFSET_PX, 38);
  assert.equal(Object.hasOwn(SidebarUI, "hitWidth"), false);
  assert.equal(Object.hasOwn(SidebarUI, "hitHeight"), false);
});
