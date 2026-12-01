import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import {
  SPLIT_MENU__SPLIT_TERMINAL_RIGHT_ID,
  SPLIT_MENU__SPLIT_TERMINAL_LEFT_ID,
  SPLIT_MENU__SPLIT_TERMINAL_DOWN_ID,
  SPLIT_MENU__SPLIT_TERMINAL_UP_ID,
  SPLIT_MENU__SPLIT_RIGHT_WITH_FILE_BROWSER_ID,
  SPLIT_MENU__SPLIT_DOWN_WITH_FILE_BROWSER_ID,
  SPLIT_MENU__SPLIT_RIGHT_WITH_GIT_CHANGES_ID,
  SPLIT_MENU__SPLIT_DOWN_WITH_GIT_CHANGES_ID,
  SPLIT_MENU__SPLIT_IN_FOLDER_RIGHT_ID,
  SPLIT_MENU__SPLIT_IN_FOLDER_DOWN_ID,
  SPLIT_MENU__TOGGLE_PANE_EXPANSION_ID,
  SPLIT_MENU__CLOSE_SPLIT_PANE_ID,
} from "../../../../src/config/definitions/ui-ids/split-menu-ids.js";

const migration = [
  ["split-menu--item-split-right", SPLIT_MENU__SPLIT_TERMINAL_RIGHT_ID],
  ["split-menu--item-split-left", SPLIT_MENU__SPLIT_TERMINAL_LEFT_ID],
  ["split-menu--item-split-down", SPLIT_MENU__SPLIT_TERMINAL_DOWN_ID],
  ["split-menu--item-split-up", SPLIT_MENU__SPLIT_TERMINAL_UP_ID],
  ["split-menu--item-split-right-files", SPLIT_MENU__SPLIT_RIGHT_WITH_FILE_BROWSER_ID],
  ["split-menu--item-split-down-files", SPLIT_MENU__SPLIT_DOWN_WITH_FILE_BROWSER_ID],
  ["split-menu--item-split-right-changes", SPLIT_MENU__SPLIT_RIGHT_WITH_GIT_CHANGES_ID],
  ["split-menu--item-split-down-changes", SPLIT_MENU__SPLIT_DOWN_WITH_GIT_CHANGES_ID],
  ["split-menu--item-split-folder-right", SPLIT_MENU__SPLIT_IN_FOLDER_RIGHT_ID],
  ["split-menu--item-split-folder-down", SPLIT_MENU__SPLIT_IN_FOLDER_DOWN_ID],
  ["split-menu--item-zoom-pane", SPLIT_MENU__TOGGLE_PANE_EXPANSION_ID],
  ["split-menu--item-close-split", SPLIT_MENU__CLOSE_SPLIT_PANE_ID],
] as const;

it("split menu item ID migration has a unique reverse mapping", () => {
  const reverse = new Map(migration.map(([oldId, newId]) => [newId, oldId]));
  assert.equal(reverse.size, migration.length);
  for (const [oldId, newId] of migration) assert.equal(reverse.get(newId), oldId);
});
