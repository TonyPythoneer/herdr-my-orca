import { readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";

const delivered = readFileSync("mods/orca-sidebar-projects/agent-list-view.js", "utf8");
const deliveredAgentSettingsSidebarSource = readFileSync("mods/orca-sidebar-projects/agent-list.js", "utf8");

it("the delivered enable switch clickable area is exactly the visible 27 x 17 track", () => {
  assert.ok(delivered.includes("const switchLeft = LOGO_BUTTON_RIGHT - 27"));
  assert.ok(delivered.includes(".left(switchLeft).top(38).w(27).h(17)"));
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_WIDTH"), false);
  assert.equal(delivered.includes("ENABLE_SWITCH__HIT_HEIGHT"), false);
  assert.equal(deliveredAgentSettingsSidebarSource.includes("hitWidth"), false);
});
