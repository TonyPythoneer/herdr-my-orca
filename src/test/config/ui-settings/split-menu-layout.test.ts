import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as UI from "../../../../src/config/ui-settings/split-menu-layout.js";

it("split menu geometry and spacing settings preserve their existing values", () => {
  assert.equal(UI.SPLIT_MENU__ROW_HEIGHT_PX, 28);
  assert.equal(UI.SPLIT_MENU__ROW_PADDING_X_PX, 10);
  assert.equal(UI.SPLIT_MENU__ROW_GAP_PX, 10);
  assert.equal(UI.SPLIT_MENU__ROW_RADIUS_PX, 6);
  assert.equal(UI.SPLIT_MENU__ROW_LINE_HEIGHT_PX, 16);
  assert.equal(UI.SPLIT_MENU__SHORTCUT_PADDING_LEFT_PX, 14);
  assert.equal(UI.SPLIT_MENU__SHORTCUT_TEXT_SIZE_PX, 11);
  assert.equal(UI.SPLIT_MENU__ICON_SIZE_PX, 14);
  assert.equal(UI.SPLIT_MENU__SEPARATOR_MARGIN_X_PX, 8);
  assert.equal(UI.SPLIT_MENU__SEPARATOR_MARGIN_Y_PX, 4);
  assert.equal(UI.SPLIT_MENU__SEPARATOR_HEIGHT_PX, 1);
  assert.equal(UI.SPLIT_MENU__ROOT_PADDING_PX, 6);
  assert.equal(UI.SPLIT_MENU__ROOT_TEXT_SIZE_PX, 13);
  assert.equal(UI.SPLIT_MENU__HEADER_PADDING_X_PX, 10);
  assert.equal(UI.SPLIT_MENU__HEADER_PADDING_TOP_PX, 4);
  assert.equal(UI.SPLIT_MENU__HEADER_PADDING_BOTTOM_PX, 6);
  assert.equal(UI.SPLIT_MENU__HEADER_LABEL_TEXT_SIZE_PX, 11);
  assert.equal(UI.SPLIT_MENU__HEADER_HINT_TEXT_SIZE_PX, 10);
});
