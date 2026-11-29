import { readFileSync } from "node:fs";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";

const delivered = readFileSync("mods/orca-sidebar-projects/agent-rail-view.js", "utf8");
const deliveredRail = readFileSync("mods/orca-sidebar-projects/agent-rail.js", "utf8");

it("the delivered enable switch clickable area is exactly the visible 27 x 17 track", () => {
  assert.ok(delivered.includes(`.left(avatarRight - RAIL.switchWidth).top(38)`));
  assert.ok(delivered.includes(`.w(RAIL.switchWidth).h(RAIL.switchHeight)`));
  assert.equal(delivered.includes("RAIL.hitWidth"), false);
  assert.equal(delivered.includes("RAIL.hitHeight"), false);
  assert.equal(deliveredRail.includes("hitWidth"), false);
});
