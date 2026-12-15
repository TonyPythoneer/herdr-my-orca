import { APP_PREFIX } from "@/settings/definitions/app";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  TOGGLE_SWITCH__HEIGHT_PX,
  TOGGLE_SWITCH__WIDTH_PX,
} from "@/settings/ui-settings/primitives/toggle-switch-geometry";
import {
  AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX,
  ENABLE_SWITCH__TOP_OFFSET_PX,
  SIDEBAR__WIDTH_PX,
} from "@/settings/ui-settings/agent-settings/sidebar";

const mod = new URL(`../../../../dist/mods/${APP_PREFIX}/`, import.meta.url);
const delivered = readFileSync(new URL("main.js", mod), "utf8");

it("the delivered enable switch clickable area is exactly the visible 27 x 17 track", () => {
  assert.match(delivered, new RegExp(`widthPx\\?\\?${TOGGLE_SWITCH__WIDTH_PX}`));
  assert.match(delivered, new RegExp(`heightPx\\?\\?${TOGGLE_SWITCH__HEIGHT_PX}`));
  const expectedLeft =
    (SIDEBAR__WIDTH_PX + AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX) / 2 - TOGGLE_SWITCH__WIDTH_PX;
  const minifiedPosition = `.absolute().left(${expectedLeft}).top(${ENABLE_SWITCH__TOP_OFFSET_PX})`;
  const unminifiedPosition = `.absolute().left(LOGO_BUTTON_RIGHT - ${TOGGLE_SWITCH__WIDTH_PX}).top(${ENABLE_SWITCH__TOP_OFFSET_PX})`;
  assert.ok(delivered.includes(minifiedPosition) || delivered.includes(unminifiedPosition));
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_WIDTH"), false);
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_HEIGHT"), false);
  assert.equal(delivered.includes("hitWidth"), false);
});

it("the delivered switch imports resolve inside the mod", () => {
  const files = readdirSync(mod, { recursive: true }).filter((file) => file.endsWith(".js"));
  assert.ok(files.length > 0);
  for (const file of files) {
    const fileUrl = new URL(file, mod);
    for (const [, specifier] of readFileSync(fileUrl, "utf8").matchAll(/from "(\.\/[^"]+)"/g)) {
      assert.ok(existsSync(new URL(specifier, fileUrl)), specifier);
    }
  }
});
