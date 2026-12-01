import { existsSync, readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";

const mod = "mods/orca-sidebar-projects";
const delivered = readFileSync(`${mod}/agent-list-view.js`, "utf8");
const deliveredSwitch = readFileSync(`${mod}/toggle-switch.js`, "utf8");
const deliveredGeometry = readFileSync(`${mod}/toggle-switch-geometry.js`, "utf8");
const deliveredAgentSettingsSidebarSource = readFileSync(`${mod}/agent-list.js`, "utf8");

it("the delivered enable switch clickable area is exactly the visible 27 x 17 track", () => {
  assert.ok(deliveredGeometry.includes("TOGGLE_SWITCH__WIDTH_PX = 27"));
  assert.ok(deliveredGeometry.includes("TOGGLE_SWITCH__HEIGHT_PX = 17"));
  assert.ok(deliveredSwitch.includes(".w(27).h(17)"));
  assert.ok(delivered.includes(".left(LOGO_BUTTON_RIGHT - 27).top(38)"));
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_WIDTH"), false);
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_HEIGHT"), false);
  assert.equal(deliveredAgentSettingsSidebarSource.includes("hitWidth"), false);
});

it("the delivered switch imports resolve inside the mod", () => {
  for (const source of [delivered, deliveredSwitch]) {
    for (const [, specifier] of source.matchAll(/from "(\.\/[^"]+)"/g)) {
      assert.ok(existsSync(`${mod}/${specifier}`), specifier);
    }
  }
});
