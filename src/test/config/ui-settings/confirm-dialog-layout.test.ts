import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import * as UI from "../../../../src/config/ui-settings/confirm-dialog-layout.js";

it("confirm dialog geometry and spacing settings preserve their existing values", () => {
  assert.equal(UI.CONFIRM_DIALOG__RADIUS_PX, 8);
  assert.equal(UI.CONFIRM_DIALOG__HEADER_TITLE_TEXT_SIZE_PX, 15);
  assert.equal(UI.CONFIRM_DIALOG__HINT_TEXT_SIZE_PX, 11);
  assert.equal(UI.CONFIRM_DIALOG__BUTTON_HEIGHT_PX, 32);
  assert.equal(UI.CONFIRM_DIALOG__BUTTON_PADDING_X_PX, 14);
  assert.equal(UI.CONFIRM_DIALOG__BUTTON_HOVER_OPACITY, 0.88);
  assert.equal(UI.CONFIRM_DIALOG__ACTIONS_GAP_PX, 8);
  assert.equal(UI.CONFIRM_DIALOG__ACTIONS_TEXT_SIZE_PX, 12);
  assert.equal(UI.CONFIRM_DIALOG__ROOT_PADDING_PX, 18);
  assert.equal(UI.CONFIRM_DIALOG__ROOT_GAP_PX, 12);
  assert.equal(UI.CONFIRM_DIALOG__ROOT_TEXT_SIZE_PX, 13);
});
