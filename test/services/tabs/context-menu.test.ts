import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__ACTION_LABEL,
  CONTEXT_MENU__TARGET_KIND,
} from "../../../src/config/ui-settings/context-menu.js";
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
import type { MenuProps, MenuTarget, Row } from "../../../src/services/tabs/context-menu-types.js";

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
    ["New worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "new" }],
    ["Open worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "open" }],
    ["Checkout branch", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "switch" }],
  ]);
  assert.deepEqual(worktreeRows(args, false, true), [
    ["Remove worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "remove" }],
  ]);
  assert.deepEqual(worktreeRows(args, true, true), [
    ["New worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "new" }],
    ["Open worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "open" }],
    ["Checkout branch", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "switch" }],
    ["Remove worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "remove" }],
  ]);
  assert.deepEqual(worktreeRows(args, false, false), []);
});

it("moveTabRows builds one row per direction in fixed order", () => {
  assert.deepEqual(moveTabRows(tg("t1")), [
    [
      "Move Tab to Split Right",
      CONTEXT_MENU__COMMAND_ID.moveTabSplit,
      { id: "t1", direction: "right" },
    ],
    [
      "Move Tab to Split Left",
      CONTEXT_MENU__COMMAND_ID.moveTabSplit,
      { id: "t1", direction: "left" },
    ],
    [
      "Move Tab to Split Down",
      CONTEXT_MENU__COMMAND_ID.moveTabSplit,
      { id: "t1", direction: "down" },
    ],
    ["Move Tab to Split Up", CONTEXT_MENU__COMMAND_ID.moveTabSplit, { id: "t1", direction: "up" }],
  ]);
  assert.deepEqual(moveTabRows(tg("nope"))[0][2], { id: "nope", direction: "right" });
});

it("paneBreak splits between split, swap, zoom, title and clear groups", () => {
  const split = row("Split Terminal Right", CONTEXT_MENU__COMMAND_ID.paneSplit);
  const swap = row("Swap with Left", CONTEXT_MENU__COMMAND_ID.paneSwap);
  const zoom = row("Collapse Pane", CONTEXT_MENU__COMMAND_ID.paneZoom);
  const title = row(CONTEXT_MENU__ACTION_LABEL.setTitle, CONTEXT_MENU__COMMAND_ID.tabRename);
  const clear = row("Clear Screen", CONTEXT_MENU__COMMAND_ID.clearScreen);
  const plain = row("Copy", CONTEXT_MENU__COMMAND_ID.terminalCopy);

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
  assert.ok(tabBreak(row("Pin Tab", CONTEXT_MENU__COMMAND_ID.tabSettle)));
  assert.ok(tabBreak(row("Unpin Tab", CONTEXT_MENU__COMMAND_ID.tabUnsettle)));
  assert.ok(tabBreak(row("Close split pane", CONTEXT_MENU__COMMAND_ID.closeSplitPanes)));
  assert.ok(tabBreak([CONTEXT_MENU__ACTION_LABEL.changeTitle, "something", {}] as Row));
  assert.ok(!tabBreak(row("Copy Tab ID", CONTEXT_MENU__COMMAND_ID.copyTabId)));
});

it("spaceBreak breaks around worktree runs and on terminal, unread and forget rows", () => {
  const wt = row("New worktree", CONTEXT_MENU__COMMAND_ID.worktree);
  const plain = row("Open in Terminal", CONTEXT_MENU__COMMAND_ID.terminalOpen);

  assert.ok(spaceBreak(wt, plain));
  assert.ok(!spaceBreak(wt, wt));
  assert.ok(spaceBreak(row("Open in Terminal", CONTEXT_MENU__COMMAND_ID.terminalOpen), plain));
  assert.ok(spaceBreak(row("Mark Unread", CONTEXT_MENU__COMMAND_ID.toggleUnread), plain));
  assert.ok(
    spaceBreak(row("Remove Project from Sidebar", CONTEXT_MENU__COMMAND_ID.forgetProject), plain),
  );
  assert.ok(!spaceBreak(row("Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath), plain));
});

it("groupBreak breaks on copy path, rename and forget rows", () => {
  assert.ok(groupBreak(row("Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath)));
  assert.ok(groupBreak(row("Rename workspace", CONTEXT_MENU__COMMAND_ID.spaceRename)));
  assert.ok(groupBreak(row("Remove Project from Sidebar", CONTEXT_MENU__COMMAND_ID.forgetProject)));
  assert.ok(!groupBreak(row("New worktree", CONTEXT_MENU__COMMAND_ID.worktree)));
});

it("globalBreak breaks on help and on theme changes only", () => {
  const help = row("Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp);
  const theme = row("Theme: graphite", CONTEXT_MENU__COMMAND_ID.appTheme);
  assert.ok(globalBreak(help, plainRow()));
  assert.ok(globalBreak(theme, help));
  assert.ok(!globalBreak(theme, theme));
  assert.ok(!globalBreak(plainRow(), help));
});

function plainRow(): Row {
  return row("New space", CONTEXT_MENU__COMMAND_ID.spaceNew);
}

it("section applies the break rule of the active menu", () => {
  const p = (tab: string): MenuProps => ({ tab, overlay: "ov" });
  const rows: Row[] = [
    row("Open in Terminal", CONTEXT_MENU__COMMAND_ID.terminalOpen),
    row("New worktree", CONTEXT_MENU__COMMAND_ID.worktree),
    row("Open worktree", CONTEXT_MENU__COMMAND_ID.worktree),
  ];

  assert.ok(section(p(CONTEXT_MENU__TARGET_KIND.space), rows, 1));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.space), rows, 2));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.group), rows, 1));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.group), rows, 2));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.tab), rows, 1));
  assert.ok(
    section(
      p(CONTEXT_MENU__TARGET_KIND.pane),
      [
        row("Copy", CONTEXT_MENU__COMMAND_ID.terminalCopy),
        row("Clear Screen", CONTEXT_MENU__COMMAND_ID.clearScreen),
      ],
      1,
    ),
  );
  assert.ok(
    !section(
      p(CONTEXT_MENU__TARGET_KIND.pane),
      [
        row("Clear Screen", CONTEXT_MENU__COMMAND_ID.clearScreen),
        row("Copy", CONTEXT_MENU__COMMAND_ID.terminalCopy),
      ],
      1,
    ),
  );
  assert.ok(
    section(
      p(CONTEXT_MENU__TARGET_KIND.global),
      [
        row("Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp),
        row("Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp),
      ],
      1,
    ),
  );
  assert.ok(
    !section(
      p(CONTEXT_MENU__TARGET_KIND.global),
      [
        row("Theme: graphite", CONTEXT_MENU__COMMAND_ID.appTheme),
        row("Theme: ink", CONTEXT_MENU__COMMAND_ID.appTheme),
      ],
      1,
    ),
  );
  assert.ok(
    section(
      p(CONTEXT_MENU__TARGET_KIND.global),
      [
        row("Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath),
        row("Theme: ink", CONTEXT_MENU__COMMAND_ID.appTheme),
      ],
      1,
    ),
  );
  const themes = [
    row("Theme: graphite", CONTEXT_MENU__COMMAND_ID.appTheme),
    row("Theme: graphite", CONTEXT_MENU__COMMAND_ID.appTheme),
    row("Theme: ink", CONTEXT_MENU__COMMAND_ID.appTheme),
  ];
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.global), themes, 1));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.global), themes, 2));

  // no props falls back to the global menu
  assert.ok(
    section(
      undefined,
      [
        row("Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp),
        row("Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp),
      ],
      1,
    ),
  );

  // deleteAllTabs always breaks; a close row breaks only after it
  const del = row("Delete all tabs", CONTEXT_MENU__COMMAND_ID.deleteAllTabs);
  const closeGroup = row("Close workspace", "orca-context-menu.close-group");
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.group), [del, closeGroup], 0));
  assert.ok(!section(p(CONTEXT_MENU__TARGET_KIND.group), [del, closeGroup], 1));
  assert.ok(
    section(
      p(CONTEXT_MENU__TARGET_KIND.group),
      [row("Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath), closeGroup],
      1,
    ),
  );
});
