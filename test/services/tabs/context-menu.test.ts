import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { COMMAND, LABEL, MENU } from "../../../src/config/ui-settings/context-menu.js";
import {
  moveTabRows,
  section,
  spaceBreak,
  tabBreak,
  paneBreak,
  groupBreak,
  globalBreak,
  worktreeFacts,
  worktreeRows,
} from "../../../src/services/tabs/context-menu.js";
import type {
  MenuProps,
  MenuTarget,
  Row,
} from "../../../src/components/context-menu/native-context-menu.js";

const row = (label: string, command: string): Row => [label, command, {}];

const tg = (id: string): MenuTarget => ({ id });

it("worktreeFacts keeps an explicit link and otherwise follows the probe", () => {
  assert.deepEqual(worktreeFacts({ linked: true } as MenuTarget, null), {
    linked: true,
    repo: true,
  });
  assert.deepEqual(worktreeFacts({ linked: false } as MenuTarget, "main"), {
    linked: false,
    repo: true,
  });
  assert.deepEqual(worktreeFacts({} as MenuTarget, "linked"), { linked: true, repo: true });
  assert.deepEqual(worktreeFacts({} as MenuTarget, "main"), { linked: false, repo: true });
  assert.deepEqual(worktreeFacts({} as MenuTarget, null), { linked: false, repo: false });
});

it("worktreeRows builds the repo and linked rows in order", () => {
  const args: RowArgs = {};
  assert.deepEqual(worktreeRows(args, true, false), [
    ["New worktree", COMMAND.worktree, { ...args, action: "new" }],
    ["Open worktree", COMMAND.worktree, { ...args, action: "open" }],
    ["Checkout branch", COMMAND.worktree, { ...args, action: "switch" }],
  ]);
  assert.deepEqual(worktreeRows(args, false, true), [
    ["Remove worktree", COMMAND.worktree, { ...args, action: "remove" }],
  ]);
  assert.deepEqual(worktreeRows(args, true, true), [
    ["New worktree", COMMAND.worktree, { ...args, action: "new" }],
    ["Open worktree", COMMAND.worktree, { ...args, action: "open" }],
    ["Checkout branch", COMMAND.worktree, { ...args, action: "switch" }],
    ["Remove worktree", COMMAND.worktree, { ...args, action: "remove" }],
  ]);
  assert.deepEqual(worktreeRows(args, false, false), []);
});

it("moveTabRows builds one row per direction in fixed order", () => {
  assert.deepEqual(moveTabRows(tg("t1")), [
    ["Move Tab to Split Right", COMMAND.moveTabSplit, { id: "t1", direction: "right" }],
    ["Move Tab to Split Left", COMMAND.moveTabSplit, { id: "t1", direction: "left" }],
    ["Move Tab to Split Down", COMMAND.moveTabSplit, { id: "t1", direction: "down" }],
    ["Move Tab to Split Up", COMMAND.moveTabSplit, { id: "t1", direction: "up" }],
  ]);
  assert.deepEqual(moveTabRows(tg("nope"))[0][2], { id: "nope", direction: "right" });
});

it("paneBreak splits between split, swap, zoom, title and clear groups", () => {
  const split = row("Split Terminal Right", COMMAND.paneSplit);
  const swap = row("Swap with Left", COMMAND.paneSwap);
  const zoom = row("Collapse Pane", COMMAND.paneZoom);
  const title = row(LABEL.setTitle, COMMAND.tabRename);
  const clear = row("Clear Screen", COMMAND.clearScreen);
  const plain = row("Copy", COMMAND.terminalCopy);

  assert.ok(paneBreak(split, plain));
  assert.ok(!paneBreak(split, split));
  assert.ok(paneBreak(swap, plain));
  assert.ok(!paneBreak(swap, swap));
  assert.ok(paneBreak(zoom, plain));
  assert.ok(!paneBreak(zoom, zoom));
  assert.ok(paneBreak(title, plain));
  assert.ok(!paneBreak(title, title));
  assert.ok(paneBreak(clear, plain));
  assert.ok(paneBreak(clear, clear));
  assert.ok(!paneBreak(plain, split));
});

it("tabBreak breaks on settle, unpin, close split and title change", () => {
  assert.ok(tabBreak(row("Pin Tab", COMMAND.tabSettle)));
  assert.ok(tabBreak(row("Unpin Tab", COMMAND.tabUnsettle)));
  assert.ok(tabBreak(row("Close split pane", COMMAND.closeSplitPanes)));
  assert.ok(tabBreak([LABEL.changeTitle, "something", {}] as Row));
  assert.ok(!tabBreak(row("Copy Tab ID", COMMAND.copyTabId)));
});

it("spaceBreak breaks around worktree runs and on terminal, unread and forget rows", () => {
  const wt = row("New worktree", COMMAND.worktree);
  const plain = row("Open in Terminal", COMMAND.terminalOpen);

  assert.ok(spaceBreak(wt, plain));
  assert.ok(!spaceBreak(wt, wt));
  assert.ok(spaceBreak(row("Open in Terminal", COMMAND.terminalOpen), plain));
  assert.ok(spaceBreak(row("Mark Unread", COMMAND.toggleUnread), plain));
  assert.ok(spaceBreak(row("Remove Project from Sidebar", COMMAND.forgetProject), plain));
  assert.ok(!spaceBreak(row("Copy Path", COMMAND.copyPath), plain));
});

it("groupBreak breaks on copy path, rename and forget rows", () => {
  assert.ok(groupBreak(row("Copy Path", COMMAND.copyPath)));
  assert.ok(groupBreak(row("Rename workspace", COMMAND.spaceRename)));
  assert.ok(groupBreak(row("Remove Project from Sidebar", COMMAND.forgetProject)));
  assert.ok(!groupBreak(row("New worktree", COMMAND.worktree)));
});

it("globalBreak breaks on help and on theme changes only", () => {
  const help = row("Keybinds", COMMAND.appHelp);
  const theme = row("Theme: graphite", COMMAND.appTheme);
  assert.ok(globalBreak(help, plainRow()));
  assert.ok(globalBreak(theme, help));
  assert.ok(!globalBreak(theme, theme));
  assert.ok(!globalBreak(plainRow(), help));
});

function plainRow(): Row {
  return row("New space", COMMAND.spaceNew);
}

it("section applies the break rule of the active menu", () => {
  const p = (tab: string): MenuProps => ({ tab, overlay: "ov" });
  const rows: Row[] = [
    row("Open in Terminal", COMMAND.terminalOpen),
    row("New worktree", COMMAND.worktree),
    row("Open worktree", COMMAND.worktree),
  ];

  assert.ok(section(p(MENU.space), rows, 1));
  assert.ok(!section(p(MENU.space), rows, 2));
  assert.ok(!section(p(MENU.group), rows, 1));
  assert.ok(!section(p(MENU.group), rows, 2));
  assert.ok(!section(p(MENU.tab), rows, 1));
  assert.ok(
    section(
      p(MENU.pane),
      [row("Copy", COMMAND.terminalCopy), row("Clear Screen", COMMAND.clearScreen)],
      1,
    ),
  );
  assert.ok(
    !section(
      p(MENU.pane),
      [row("Clear Screen", COMMAND.clearScreen), row("Copy", COMMAND.terminalCopy)],
      1,
    ),
  );
  assert.ok(
    section(
      p(MENU.global),
      [row("Keybinds", COMMAND.appHelp), row("Keybinds", COMMAND.appHelp)],
      1,
    ),
  );
  assert.ok(
    !section(
      p(MENU.global),
      [row("Theme: graphite", COMMAND.appTheme), row("Theme: ink", COMMAND.appTheme)],
      1,
    ),
  );
  assert.ok(
    section(
      p(MENU.global),
      [row("Copy Path", COMMAND.copyPath), row("Theme: ink", COMMAND.appTheme)],
      1,
    ),
  );
  const themes = [
    row("Theme: graphite", COMMAND.appTheme),
    row("Theme: graphite", COMMAND.appTheme),
    row("Theme: ink", COMMAND.appTheme),
  ];
  assert.ok(!section(p(MENU.global), themes, 1));
  assert.ok(!section(p(MENU.global), themes, 2));

  // no props falls back to the global menu
  assert.ok(
    section(undefined, [row("Keybinds", COMMAND.appHelp), row("Keybinds", COMMAND.appHelp)], 1),
  );

  // deleteAllTabs always breaks; a close row breaks only after it
  const del = row("Delete all tabs", COMMAND.deleteAllTabs);
  const closeGroup = row("Close workspace", "orca-context-menu.close-group");
  assert.ok(!section(p(MENU.group), [del, closeGroup], 0));
  assert.ok(!section(p(MENU.group), [del, closeGroup], 1));
  assert.ok(section(p(MENU.group), [row("Copy Path", COMMAND.copyPath), closeGroup], 1));
});
