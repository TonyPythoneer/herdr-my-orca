import type { PaneInfo, SpaceInfo, TabInfo } from "herdr";
import type { MenuProps, MenuTarget, Row } from "../../../services/tabs/context-menu-types.js";
import {
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__ACTION_LABEL,
  CONTEXT_MENU__SUBMENU_KIND,
  CONTEXT_MENU__TARGET_KIND,
} from "../../../config/ui-settings/context-menu.js";
import type { GitKind } from "../../../services/source-control/checkout-kind.js";
import { closeSideTabs } from "../../../services/tabs/close-sides.js";
import { closeRows } from "../../../services/tabs/close-space.js";
import {
  groupMenuFacts,
  workspaceArgs,
  workspaceIsOpen,
} from "../../../services/workspaces/workspace-context-menu-actions.js";
import { tabMenuFacts, unpinnedTabs } from "../../../services/tabs/tab-context-menu-actions.js";
import { worktreeFacts } from "../../../services/worktrees/worktree-context-menu.js";
import {
  paneMenuFacts,
  type MenuTerminal,
} from "../../../services/terminals/terminal-context-menu-actions.js";
import { moveTabRows, worktreeRows } from "./context-menu.js";

function terminalRow(label: string, command: string, term: MenuTerminal, tg: MenuTarget): Row {
  return [label, command, { terminal: term.address, pane: tg.pane }];
}

function paneClipboardRows(
  tg: MenuTarget,
  term: MenuTerminal | undefined,
  isAgent: boolean,
): Row[] {
  return [
    ["Copy", CONTEXT_MENU__COMMAND_ID.terminalCopy, {}],

    ...(term
      ? ([
          terminalRow("Copy Terminal Buffer", CONTEXT_MENU__COMMAND_ID.selectAll, term, tg),
        ] satisfies Row[])
      : []),
    ["Paste", CONTEXT_MENU__COMMAND_ID.terminalPaste, {}],

    ["Quick Commands", CONTEXT_MENU__COMMAND_ID.appPalette, {}],

    ...(term
      ? ([
          ...(isAgent
            ? [terminalRow("Hand off to agent", CONTEXT_MENU__COMMAND_ID.handoff, term, tg)]
            : []),
          terminalRow("Fork Agent Session…", CONTEXT_MENU__COMMAND_ID.fork, term, tg),
          terminalRow("Copy Context", CONTEXT_MENU__COMMAND_ID.copyContext, term, tg),
        ] satisfies Row[])
      : []),
  ];
}

function paneSplitRows(
  tg: MenuTarget,
  term: MenuTerminal | undefined,
  hasSiblings: boolean,
): Row[] {
  return [
    [
      "Split Terminal Right",
      CONTEXT_MENU__COMMAND_ID.paneSplit,
      { direction: "right", pane: tg.pane },
    ],
    ["Split Terminal Left", CONTEXT_MENU__COMMAND_ID.splitLeft, { pane: tg.pane }],
    [
      "Split Terminal Down",
      CONTEXT_MENU__COMMAND_ID.paneSplit,
      { direction: "down", pane: tg.pane },
    ],
    ["Split Terminal Up", CONTEXT_MENU__COMMAND_ID.splitUp, { pane: tg.pane }],
    ...(hasSiblings
      ? ([
          [
            "Move to New Tab",
            CONTEXT_MENU__COMMAND_ID.unsplitToTab,
            { pane: tg.pane, terminal: term?.address },
          ],
          [
            "Swap with Left",
            CONTEXT_MENU__COMMAND_ID.paneSwap,
            { pane: tg.pane, direction: "left" },
          ],
          [
            "Swap with Right",
            CONTEXT_MENU__COMMAND_ID.paneSwap,
            { pane: tg.pane, direction: "right" },
          ],
          [
            "Swap with Above",
            CONTEXT_MENU__COMMAND_ID.paneSwap,
            { pane: tg.pane, direction: "up" },
          ],
          [
            "Swap with Below",
            CONTEXT_MENU__COMMAND_ID.paneSwap,
            { pane: tg.pane, direction: "down" },
          ],
        ] satisfies Row[])
      : []),
  ];
}

function paneTitleRows(own: PaneInfo | undefined, curTab: TabInfo | undefined): Row[] {
  if (!own?.tab) return [];
  return [
    [CONTEXT_MENU__ACTION_LABEL.setTitle, CONTEXT_MENU__COMMAND_ID.tabRename, { id: own.tab }],
    ...(curTab?.named
      ? ([
          [
            CONTEXT_MENU__ACTION_LABEL.clearPaneTitle,
            CONTEXT_MENU__COMMAND_ID.tabRename,
            { id: own.tab, name: "" },
          ],
        ] satisfies Row[])
      : []),
  ];
}

function paneIdentityRows(
  term: MenuTerminal | undefined,
  parent: MenuTerminal | undefined,
  toProgram: boolean,
): Row[] {
  if (!term) return [];
  return [
    toProgram
      ? [
          "Use Herdr right-click menu",
          CONTEXT_MENU__COMMAND_ID.terminalRightClick,
          { terminal: term.address, to: "menu" },
        ]
      : [
          "Send right-clicks to pane",
          CONTEXT_MENU__COMMAND_ID.terminalRightClick,
          { terminal: term.address, to: "program" },
        ],
    ...(parent
      ? ([
          [
            `Send back to ${parent.name || parent.address}`,
            CONTEXT_MENU__COMMAND_ID.terminalPark,
            { terminal: term.address },
          ],
        ] satisfies Row[])
      : []),
    ["Copy Terminal ID", CONTEXT_MENU__COMMAND_ID.copyTerminal, { id: term.address }],
  ];
}

function paneCloseRows(
  tg: MenuTarget,
  own: PaneInfo | undefined,
  alone: boolean,
  curTab: TabInfo | undefined,
): Row[] {
  if (alone && curTab?.settled) return [];
  return alone
    ? [["Close tab", CONTEXT_MENU__COMMAND_ID.tabClose, { id: own?.tab }]]
    : [["Close Pane", CONTEXT_MENU__COMMAND_ID.paneClose, { pane: tg.pane }]];
}

function paneItems(tg: MenuTarget): Row[] {
  const {
    terminal: term,
    parent,
    toProgram,
    pane: own,
    paneCount,
    alone,
    tab,
    isAgent,
  } = paneMenuFacts(tg);
  return [
    ...paneClipboardRows(tg, term, isAgent),
    ...paneSplitRows(tg, term, Boolean(own) && paneCount > 1),
    [
      own?.zoomed ? "Collapse Pane" : "Expand Pane",
      CONTEXT_MENU__COMMAND_ID.paneZoom,
      { pane: tg.pane },
    ],
    ...paneTitleRows(own, tab),
    ...paneIdentityRows(term, parent, toProgram),
    ["Copy Pane ID", CONTEXT_MENU__COMMAND_ID.copyPaneId, { id: tg.pane ?? "" }],
    ...paneCloseRows(tg, own, alone, tab),

    ...(term
      ? ([
          terminalRow("Clear Screen", CONTEXT_MENU__COMMAND_ID.clearScreen, term, tg),
          terminalRow("Reset Terminal", CONTEXT_MENU__COMMAND_ID.resetTerminal, term, tg),
        ] satisfies Row[])
      : []),
  ];
}

function closeSideRows(owner: SpaceInfo | undefined, tg: MenuTarget): Row[] {
  return [
    ...(closeSideTabs(owner, tg.id, "right").length
      ? ([
          ["Close Tabs to the Right", CONTEXT_MENU__COMMAND_ID.closeRight, { id: tg.id }],
        ] satisfies Row[])
      : []),
    ...(closeSideTabs(owner, tg.id, "left").length
      ? ([
          ["Close Tabs to the Left", CONTEXT_MENU__COMMAND_ID.closeLeft, { id: tg.id }],
        ] satisfies Row[])
      : []),
  ];
}

function tabItems(tg: MenuTarget): Row[] {
  const { owner, tabs, selected: tab, panes: mine, pane, hcId } = tabMenuFacts(tg.id);
  const several = tabs.length > 1;
  return [
    ...(several
      ? ([
          ["Move Tab to Split", CONTEXT_MENU__COMMAND_ID.moveTabSplitMenu, { id: tg.id }],
        ] satisfies Row[])
      : []),
    ...(pane
      ? ([
          ["Split terminal", CONTEXT_MENU__COMMAND_ID.splitTerminalMenu, { id: tg.id }],
        ] satisfies Row[])
      : []),

    tab?.settled
      ? ["Unpin Tab", CONTEXT_MENU__COMMAND_ID.tabUnsettle, { id: tg.id }]
      : ["Pin Tab", CONTEXT_MENU__COMMAND_ID.tabSettle, { id: tg.id }],

    ...(hcId
      ? ([
          [
            "Copy HC Send Command",
            CONTEXT_MENU__COMMAND_ID.copyHcSend,
            { id: tg.id, terminal: hcId },
          ],
        ] satisfies Row[])
      : []),

    ...(hcId && tg.replyTerminal && hcId !== tg.replyTerminal
      ? ([
          [
            "Copy HC Send + Reply Commands",
            CONTEXT_MENU__COMMAND_ID.copyHcSendReply,
            {
              id: tg.id,
              terminal: hcId,
              replyTerminal: tg.replyTerminal,
            },
          ],
        ] satisfies Row[])
      : []),

    ["Close", CONTEXT_MENU__COMMAND_ID.tabClose, { id: tg.id }],

    ...(several
      ? ([["Close Others", CONTEXT_MENU__COMMAND_ID.closeOthers, { id: tg.id }]] satisfies Row[])
      : []),
    ...closeSideRows(owner, tg),

    ...(mine.length > 1
      ? ([
          ["Close split pane", CONTEXT_MENU__COMMAND_ID.closeSplitPanes, { id: tg.id }],
        ] satisfies Row[])
      : []),
  ];
}

function tabSubmenuItems(kind: string | undefined, tg: MenuTarget): Row[] {
  if (kind === CONTEXT_MENU__SUBMENU_KIND.move) return moveTabRows(tg);
  const { pane } = tabMenuFacts(tg.id);
  if (kind !== CONTEXT_MENU__SUBMENU_KIND.split || !pane) return [];
  return [
    ["Split terminal right", CONTEXT_MENU__COMMAND_ID.paneSplit, { direction: "right", pane }],
    ["Split terminal down", CONTEXT_MENU__COMMAND_ID.paneSplit, { direction: "down", pane }],
  ];
}

function groupItems(tg: MenuTarget): Row[] {
  const { openSpace, folder, groupIds, worktreeArgs: args } = groupMenuFacts(tg);
  return [
    ["New worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "new" }],
    ["Open worktree", CONTEXT_MENU__COMMAND_ID.worktree, { ...args, action: "open" }],
    ...(tg.repo && (tg.discoveredWorktrees ?? 0) > 0
      ? ([
          [
            tg.discoveredWorktreesShown ? "Hide discovered worktrees" : "Show discovered worktrees",
            CONTEXT_MENU__COMMAND_ID.setDiscoveredWorktrees,
            { repo: tg.repo, action: tg.discoveredWorktreesShown ? "hide" : "show" },
          ],
        ] satisfies Row[])
      : []),
    ["Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath, { path: folder, id: tg.id }],
    ...(openSpace
      ? ([
          ["Rename workspace", CONTEXT_MENU__COMMAND_ID.spaceRename, { id: openSpace.id }],
        ] satisfies Row[])
      : []),

    [
      "Delete all tabs",
      CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
      { ids: tg.spaces ?? [], disabled: !unpinnedTabs(tg.spaces ?? []).length },
    ],

    ...closeRows(groupIds),

    ...(tg.repo && groupIds.length === 0
      ? ([
          [
            "Remove Project from Sidebar",
            CONTEXT_MENU__COMMAND_ID.forgetProject,
            { repo: tg.repo },
          ],
        ] satisfies Row[])
      : []),
  ];
}

function spaceItems(tg: MenuTarget, git: GitKind | null): Row[] {
  const open = workspaceIsOpen(tg.id);
  const { linked, repo } = worktreeFacts(tg, git);
  const folder = tg.top || tg.folder || tg.path || null;
  const args = workspaceArgs(open ? tg.id : null, folder, tg.machine);
  return [
    ...(open
      ? ([["Update", CONTEXT_MENU__COMMAND_ID.spaceRename, { id: tg.id }]] satisfies Row[])
      : []),

    ["Open in Terminal", CONTEXT_MENU__COMMAND_ID.terminalOpen, folder ? { folder } : {}],
    ["Copy Path", CONTEXT_MENU__COMMAND_ID.copyPath, { path: folder, id: tg.id }],

    [
      "Copy Worktree Name",
      CONTEXT_MENU__COMMAND_ID.copyName,
      { id: tg.id, name: tg.branch ?? null, folder },
    ],

    [
      "Mark " + (tg.unread ? "Read" : "Unread"),
      CONTEXT_MENU__COMMAND_ID.toggleUnread,
      { id: tg.id },
    ],
    ...worktreeRows(args, repo, linked),

    [
      "Delete all tabs",
      CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
      { ids: [tg.id] as string[], disabled: !unpinnedTabs([tg.id]).length },
    ],
    ...(open ? closeRows([tg.id], "Close") : []),

    ...(!open && tg.repo
      ? ([
          [
            "Remove Project from Sidebar",
            CONTEXT_MENU__COMMAND_ID.forgetProject,
            { repo: tg.repo },
          ],
        ] satisfies Row[])
      : []),
  ];
}

function globalItems(): Row[] {
  return [
    ["New space", CONTEXT_MENU__COMMAND_ID.spaceNew, {}],
    ["Keybinds", CONTEXT_MENU__COMMAND_ID.appHelp, {}],
    ["Theme: graphite", CONTEXT_MENU__COMMAND_ID.appTheme, { name: "graphite" }],
    ["Theme: ink", CONTEXT_MENU__COMMAND_ID.appTheme, { name: "ink" }],
    ["Theme: moss", CONTEXT_MENU__COMMAND_ID.appTheme, { name: "moss" }],
    ["Theme: atom one dark", CONTEXT_MENU__COMMAND_ID.appTheme, { name: "atom-one-dark" }],
  ];
}

export function items(p: MenuProps | undefined, git: GitKind | null): Row[] {
  const menu = p ?? {};
  const tg = menu.target ?? {};
  if (menu.sub) return tabSubmenuItems(menu.sub, tg);
  switch (menu.tab) {
    case CONTEXT_MENU__TARGET_KIND.pane:
      return paneItems(tg);
    case CONTEXT_MENU__TARGET_KIND.tab:
      return tabItems(tg);
    case CONTEXT_MENU__TARGET_KIND.group:
      return groupItems(tg);
    case CONTEXT_MENU__TARGET_KIND.space:
      return spaceItems(tg, git);
    default:
      return globalItems();
  }
}
