import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as UI from "../../../../src/config/ui-settings/pane-header.js";
import * as System from "../../../../src/config/system-settings/pane-header-policy.js";

it("pane header geometry and interaction settings preserve their existing values", () => {
  assert.equal(UI.PANE_HEADER__HEIGHT_PX, 32);
  assert.equal(UI.PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX, 22);
  assert.equal(UI.PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX, 36);
  assert.equal(UI.PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX, 24);
  assert.equal(UI.PANE_HEADER__TITLE_HEIGHT_PX, 26);
  assert.equal(UI.PANE_HEADER__MENU_WIDTH_PX, 240);
  assert.equal(UI.PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX, 300);
  assert.equal(UI.PANE_HEADER__DRAG_START_DISTANCE_PX, 8);
  assert.equal(UI.PANE_HEADER__TAB_BAR_HEIGHT_PX, 48);
  assert.equal(UI.PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT, 3);
  assert.equal(UI.PANE_HEADER__DRAG_STILL_TICK_COUNT, 15);
  assert.equal(UI.PANE_HEADER__INACTIVE_OPACITY, 0.95);
  assert.equal(UI.PANE_HEADER__ACTION_INACTIVE_OPACITY, 0.6);
  assert.equal(UI.PANE_HEADER__ACTION_ACTIVE_OPACITY, 1);
});

it("pane header polling intervals preserve their existing cadence", () => {
  assert.equal(System.PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, 1000);
  assert.equal(System.PANE_HEADER__DRAG_POLL_INTERVAL_MS, 16);
});
