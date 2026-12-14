import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { CONTEXT_MENU__COMMAND_ID } from "@/settings/ui-settings/context-menu";
import { itemIdentity } from "@/app/overlays/context-menu/context-menu";

it("context menu action IDs follow stable targets and distinguish action variants", () => {
  const initial = itemIdentity(
    CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
    { ids: ["space-a", "space-b"], disabled: true, path: "/old" },
    { id: "group-root", path: "/old" },
  );
  const updated = itemIdentity(
    CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
    { path: "/new", disabled: false, ids: ["space-c"] },
    { path: "/new", id: "group-root" },
  );
  assert.equal(updated, initial);

  assert.notEqual(
    itemIdentity(CONTEXT_MENU__COMMAND_ID.deleteAllTabs, { ids: ["space-a"] }, { id: "other" }),
    initial,
  );
  assert.notEqual(
    itemIdentity(CONTEXT_MENU__COMMAND_ID.paneSplit, { pane: "pane-a", direction: "right" }),
    itemIdentity(CONTEXT_MENU__COMMAND_ID.paneSplit, { pane: "pane-a", direction: "down" }),
  );
  assert.notEqual(
    itemIdentity(CONTEXT_MENU__COMMAND_ID.worktree, { id: "space-a", action: "open" }),
    itemIdentity(CONTEXT_MENU__COMMAND_ID.worktree, { id: "space-a", action: "remove" }),
  );
  assert.notEqual(
    itemIdentity(CONTEXT_MENU__COMMAND_ID.appTheme, { name: "graphite" }),
    itemIdentity(CONTEXT_MENU__COMMAND_ID.appTheme, { name: "ink" }),
  );
});
