import { APP_PREFIX } from "../../../config/definitions/app.js";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  TOGGLE_SWITCH__HEIGHT_PX,
  TOGGLE_SWITCH__WIDTH_PX,
} from "../../../config/ui-settings/primitives/toggle-switch-geometry.js";

const mod = new URL(`../../../../dist/mods/${APP_PREFIX}-sidebar-projects/`, import.meta.url);
const delivered = readFileSync(new URL("main.js", mod), "utf8");

it("the delivered enable switch clickable area is exactly the visible 27 x 17 track", () => {
  assert.equal(TOGGLE_SWITCH__WIDTH_PX, 27);
  assert.equal(TOGGLE_SWITCH__HEIGHT_PX, 17);
  assert.ok(delivered.includes(".w(27).h(17)"));
  assert.ok(delivered.includes(".left(LOGO_BUTTON_RIGHT - 27).top(38)"));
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
