import { terminals, spaces, panes, type PaneInfo, type SpaceInfo, type TabInfo } from "herdr";
import type {
  MenuProps,
  MenuTarget,
  Row,
  RowArgs,
} from "../../components/context-menu/native-context-menu.js";
import { COMMAND, KEY, LABEL, MENU, STATUS } from "../../config/ui-settings/context-menu.js";
import type { GitKind } from "../source-control/checkout-kind.js";
import { closeSideTabs } from "./close-sides.js";
import { closeRows } from "./close-space.js";
import { moveTabRows, worktreeFacts, worktreeRows } from "./context-menu.js";

export type Terminal = {
  address?: string;
  name?: string;
  parent?: string;
  agent?: boolean;
  labels?: Record<string, string>;
};

export function place(s: { folder?: string } | null | undefined): string | null {
  return s?.folder ?? null;
}

export function tabsOf(
  space: { tabs?: readonly TabInfo[] } | null | undefined,
): readonly TabInfo[] {
  return space?.tabs ?? [];
}
export function owningSpace(tabId: string | undefined): SpaceInfo | undefined {
  return spaces().find((s) => tabsOf(s).some((x) => x.id === tabId));
}
export function panesOfTab(tabId: string | undefined): PaneInfo[] {
  return panes().filter((x) => x.tab === tabId);
}
function terminalRow(label: string, command: string, term: Terminal, tg: MenuTarget): Row {
  return [label, command, { terminal: term.address, pane: tg.pane }];
}

function paneClipboardRows(tg: MenuTarget, term: Terminal | undefined, isAgent: boolean): Row[] {
  return [
    ["Copy", COMMAND.terminalCopy, {}],

    ...(term
      ? ([terminalRow("Copy Terminal Buffer", COMMAND.selectAll, term, tg)] satisfies Row[])
      : []),
    ["Paste", COMMAND.terminalPaste, {}],

    ["Quick Commands", COMMAND.appPalette, {}],

    ...(term
      ? ([
          ...(isAgent ? [terminalRow("Hand off to agent", COMMAND.handoff, term, tg)] : []),
          terminalRow("Fork Agent Session…", COMMAND.fork, term, tg),
          terminalRow("Copy Context", COMMAND.copyContext, term, tg),
        ] satisfies Row[])
      : []),
  ];
}

function paneSplitRows(tg: MenuTarget, term: Terminal | undefined, hasSiblings: boolean): Row[] {
  return [
    ["Split Terminal Right", COMMAND.paneSplit, { direction: "right", pane: tg.pane }],
    ["Split Terminal Left", COMMAND.splitLeft, { pane: tg.pane }],
    ["Split Terminal Down", COMMAND.paneSplit, { direction: "down", pane: tg.pane }],
    ["Split Terminal Up", COMMAND.splitUp, { pane: tg.pane }],
    ...(hasSiblings
      ? ([
          ["Move to New Tab", COMMAND.unsplitToTab, { pane: tg.pane, terminal: term?.address }],
          ["Swap with Left", COMMAND.paneSwap, { pane: tg.pane, direction: "left" }],
          ["Swap with Right", COMMAND.paneSwap, { pane: tg.pane, direction: "right" }],
          ["Swap with Above", COMMAND.paneSwap, { pane: tg.pane, direction: "up" }],
          ["Swap with Below", COMMAND.paneSwap, { pane: tg.pane, direction: "down" }],
        ] satisfies Row[])
      : []),
  ];
}

function paneTitleRows(own: PaneInfo | undefined, curTab: TabInfo | undefined): Row[] {
  if (!own?.tab) return [];
  return [
    [LABEL.setTitle, COMMAND.tabRename, { id: own.tab }],
    ...(curTab?.named
      ? ([[LABEL.clearPaneTitle, COMMAND.tabRename, { id: own.tab, name: "" }]] satisfies Row[])
      : []),
  ];
}

function paneIdentityRows(
  term: Terminal | undefined,
  parent: Terminal | undefined,
  toProgram: boolean,
): Row[] {
  if (!term) return [];
  return [
    toProgram
      ? [
          "Use Herdr right-click menu",
          COMMAND.terminalRightClick,
          { terminal: term.address, to: "menu" },
        ]
      : [
          "Send right-clicks to pane",
          COMMAND.terminalRightClick,
          { terminal: term.address, to: "program" },
        ],
    ...(parent
      ? ([
          [
            `Send back to ${parent.name || parent.address}`,
            COMMAND.terminalPark,
            { terminal: term.address },
          ],
        ] satisfies Row[])
      : []),
    ["Copy Terminal ID", COMMAND.copyTerminal, { id: term.address }],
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
    ? [["Close tab", COMMAND.tabClose, { id: own?.tab }]]
    : [["Close Pane", COMMAND.paneClose, { pane: tg.pane }]];
}

function paneTerminal(tg: MenuTarget): {
  term: Terminal | undefined;
  parent: Terminal | undefined;
  toProgram: boolean;
} {
  const all = terminals() as Terminal[];
  const term = all.find((t) => t.address === tg.terminal);
  const parent = term?.parent ? all.find((t) => t.address === term.parent) : undefined;
  const toProgram = term?.labels?.[KEY.rightClickLabel] === "program";
  return { term, parent, toProgram };
}

function isWorking(x: { status: string | null } | undefined): boolean {
  return x?.status === STATUS.working || x?.status === STATUS.blocked;
}
function paneIsAgent(own: PaneInfo | undefined, term: Terminal | undefined): boolean {
  return Boolean(own?.program?.agent || isWorking(own) || term?.agent);
}

function paneItems(tg: MenuTarget): Row[] {
  const { term, parent, toProgram } = paneTerminal(tg);
  const own = panes().find((x) => x.pane === tg.pane);
  const paneCount = own ? panesOfTab(own.tab).length : 0;
  const alone = Boolean(own) && paneCount < 2;
  const curTab = spaces()
    .flatMap(tabsOf)
    .find((t) => t.id === own?.tab);
  return [
    ...paneClipboardRows(tg, term, paneIsAgent(own, term)),
    ...paneSplitRows(tg, term, Boolean(own) && paneCount > 1),
    [own?.zoomed ? "Collapse Pane" : "Expand Pane", COMMAND.paneZoom, { pane: tg.pane }],
    ...paneTitleRows(own, curTab),
    ...paneIdentityRows(term, parent, toProgram),
    ["Copy Pane ID", COMMAND.copyPaneId, { id: tg.pane ?? "" }],
    ...paneCloseRows(tg, own, alone, curTab),

    ...(term
      ? ([
          terminalRow("Clear Screen", COMMAND.clearScreen, term, tg),
          terminalRow("Reset Terminal", COMMAND.resetTerminal, term, tg),
        ] satisfies Row[])
      : []),
  ];
}

function closeSideRows(owner: SpaceInfo | undefined, tg: MenuTarget): Row[] {
  return [
    ...(closeSideTabs(owner, tg.id, "right").length
      ? ([["Close Tabs to the Right", COMMAND.closeRight, { id: tg.id }]] satisfies Row[])
      : []),
    ...(closeSideTabs(owner, tg.id, "left").length
      ? ([["Close Tabs to the Left", COMMAND.closeLeft, { id: tg.id }]] satisfies Row[])
      : []),
  ];
}

function tabItems(tg: MenuTarget): Row[] {
  const owner = owningSpace(tg.id);
  const several = tabsOf(owner).length > 1;
  const tab = tabsOf(owner).find((x) => x.id === tg.id);
  const mine = panesOfTab(tg.id);
  const pane = (mine.find((x) => x.focused) ?? mine[0])?.pane;
  return [
    ...(several ? moveTabRows(tg) : []),
    ...(pane
      ? ([
          ["Split terminal right", COMMAND.paneSplit, { direction: "right", pane }],
          ["Split terminal down", COMMAND.paneSplit, { direction: "down", pane }],
        ] satisfies Row[])
      : []),

    tab?.settled
      ? ["Unpin Tab", COMMAND.tabUnsettle, { id: tg.id }]
      : ["Pin Tab", COMMAND.tabSettle, { id: tg.id }],

    ["Copy Tab ID", COMMAND.copyTabId, { id: tg.id }],

    ["Close", COMMAND.tabClose, { id: tg.id }],

    ...(several ? ([["Close Others", COMMAND.closeOthers, { id: tg.id }]] satisfies Row[]) : []),
    ...closeSideRows(owner, tg),

    ...(mine.length > 1
      ? ([["Close split pane", COMMAND.closeSplitPanes, { id: tg.id }]] satisfies Row[])
      : []),

    [LABEL.changeTitle, COMMAND.tabRename, { id: tg.id }],
  ];
}

export function worktreeArgs(
  space: string | null | undefined,
  folder: string | null | undefined,
  machine: string | null | undefined,
): RowArgs {
  return {
    ...(space ? { space } : {}),
    ...(folder ? { folder } : {}),
    ...(machine ? { machine } : {}),
  };
}

function groupItems(tg: MenuTarget): Row[] {
  const open = spaces().some((s) => s.id === tg.id);
  const inGroup = (s: SpaceInfo) =>
    s.id === tg.id ||
    Boolean(tg.path && (s.folder === tg.path || s.folder?.startsWith(tg.path + "/")));
  const groupSpaces = spaces().filter(inGroup);

  const groupIds = (tg.spaces?.length ? tg.spaces : groupSpaces.map((s) => s.id)).filter((id) =>
    spaces().some((s) => s.id === id),
  );
  const openSpace = groupSpaces[0];
  const folder = tg.path ?? (openSpace ? place(openSpace) : null);
  const args = worktreeArgs(open ? tg.id : openSpace?.id, folder, tg.machine);
  return [
    ["New worktree", COMMAND.worktree, { ...args, action: "new" }],
    ["Open worktree", COMMAND.worktree, { ...args, action: "open" }],
    ["Copy Path", COMMAND.copyPath, { path: folder, id: tg.id }],
    ...(openSpace
      ? ([["Rename workspace", COMMAND.spaceRename, { id: openSpace.id }]] satisfies Row[])
      : []),

    [
      "Delete all tabs",
      COMMAND.deleteAllTabs,
      { ids: tg.spaces ?? [], disabled: !unpinnedTabs(tg.spaces ?? []).length },
    ],

    ...closeRows(groupIds),

    ...(tg.repo && groupIds.length === 0
      ? ([
          ["Remove Project from Sidebar", COMMAND.forgetProject, { repo: tg.repo }],
        ] satisfies Row[])
      : []),
  ];
}

function spaceItems(tg: MenuTarget, git: GitKind | null): Row[] {
  const open = spaces().some((s) => s.id === tg.id);
  const { linked, repo } = worktreeFacts(tg, git);
  const folder = tg.top || tg.folder || tg.path || null;
  const args = worktreeArgs(open ? tg.id : null, folder, tg.machine);
  return [
    ...(open ? ([["Update", COMMAND.spaceRename, { id: tg.id }]] satisfies Row[]) : []),

    ["Open in Terminal", COMMAND.terminalOpen, folder ? { folder } : {}],
    ["Copy Path", COMMAND.copyPath, { path: folder, id: tg.id }],

    ["Copy Worktree Name", COMMAND.copyName, { id: tg.id, name: tg.branch ?? null, folder }],

    ["Mark " + (tg.unread ? "Read" : "Unread"), COMMAND.toggleUnread, { id: tg.id }],
    ...worktreeRows(args, repo, linked),

    [
      "Delete all tabs",
      COMMAND.deleteAllTabs,
      { ids: [tg.id] as string[], disabled: !unpinnedTabs([tg.id]).length },
    ],
    ...(open ? closeRows([tg.id], "Close") : []),

    ...(!open && tg.repo
      ? ([
          ["Remove Project from Sidebar", COMMAND.forgetProject, { repo: tg.repo }],
        ] satisfies Row[])
      : []),
  ];
}

function globalItems(): Row[] {
  return [
    ["New space", COMMAND.spaceNew, {}],
    ["Keybinds", COMMAND.appHelp, {}],
    ["Theme: graphite", COMMAND.appTheme, { name: "graphite" }],
    ["Theme: ink", COMMAND.appTheme, { name: "ink" }],
    ["Theme: moss", COMMAND.appTheme, { name: "moss" }],
    ["Theme: atom one dark", COMMAND.appTheme, { name: "atom-one-dark" }],
  ];
}

export function items(p: MenuProps | undefined, git: GitKind | null): Row[] {
  const menu = p ?? {};
  const tg = menu.target ?? {};
  switch (menu.tab) {
    case MENU.pane:
      return paneItems(tg);
    case MENU.tab:
      return tabItems(tg);
    case MENU.group:
      return groupItems(tg);
    case MENU.space:
      return spaceItems(tg, git);
    default:
      return globalItems();
  }
}

export function unpinnedTabs(ids: unknown): string[] {
  const all = spaces();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of toList(ids)) {
    const me = all.find((s) => s.id === id);
    if (!me) continue;
    const sameCheckout = all.filter((s) => s.machine === me.machine && place(s) === place(me));
    for (const t of sameCheckout.flatMap(tabsOf)) {
      if (t.settled || seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t.id);
    }
  }
  return out;
}

function toList(ids: unknown): unknown[] {
  if (Array.isArray(ids)) return ids;
  return ids == null ? [] : [ids];
}
