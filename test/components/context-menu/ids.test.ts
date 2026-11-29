import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { CONTEXT_MENU__COMMAND_ID_PREFIX } from "../../../src/config/definitions/ui-ids/context-menu-ids.js";

it("context menu command ID migration has a unique reverse mapping", () => {
  const identities = [
    "orca.terminal.copy[]",
    'orca.pane.split[["direction","right"],["pane","p1"]]',
    'orca.pane.split[["direction","down"],["pane","p1"]]',
  ];
  const migration = identities.map(
    (identity) =>
      [`context-menu--item-${identity}`, `${CONTEXT_MENU__COMMAND_ID_PREFIX}${identity}`] as const,
  );
  const reverse = new Map(migration.map(([oldId, newId]) => [newId, oldId]));
  assert.equal(reverse.size, migration.length);
  for (const [oldId, newId] of migration) assert.equal(reverse.get(newId), oldId);
});
