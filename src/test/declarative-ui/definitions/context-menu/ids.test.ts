import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { CONTEXT_MENU__COMMAND_ID_PREFIX } from "../../../../config/definitions/ui-ids/context-menu-ids.js";
import { CONTEXT_MENU__COMMAND_ID } from "../../../../config/ui-settings/context-menu.js";
import { itemIdentity } from "../../../../declarative-ui/definitions/context-menu/context-menu.js";

it("context menu command ID migration has a unique reverse mapping", () => {
  const identities = [
    `${APP_PREFIX}.terminal.copy[]`,
    `${APP_PREFIX}.pane.split[["direction","right"],["pane","p1"]]`,
    `${APP_PREFIX}.pane.split[["direction","down"],["pane","p1"]]`,
  ];
  const migration = identities.map(
    (identity) =>
      [`context-menu--item-${identity}`, `${CONTEXT_MENU__COMMAND_ID_PREFIX}${identity}`] as const,
  );
  const reverse = new Map(migration.map(([oldId, newId]) => [newId, oldId]));
  assert.equal(reverse.size, migration.length);
  for (const [oldId, newId] of migration) assert.equal(reverse.get(newId), oldId);
});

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
