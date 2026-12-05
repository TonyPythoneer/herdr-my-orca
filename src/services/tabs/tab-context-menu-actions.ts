import { panes, setShared, spaces, type PaneInfo, type SpaceInfo, type TabInfo } from "herdr";
import { run } from "../../apis/native/herdr/core-routing.js";
import {
  CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX,
  CONTEXT_MENU__AGENT_STATUS,
  CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX,
  CONTEXT_MENU__COMMAND_ID,
  CONTEXT_MENU__CONFIRM_KIND,
  CONTEXT_MENU__EXTERNAL_KEY,
  CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX,
} from "../../config/ui-settings/context-menu.js";

export type TabCloseConfirmation = {
  kind: string;
  tabId: string;
  tabLabel: string;
  size: { width: number; height: number };
};

export function tabsOf(
  space: { tabs?: readonly TabInfo[] } | null | undefined,
): readonly TabInfo[] {
  return space?.tabs ?? [];
}

export function owningSpace(tabId: string | undefined): SpaceInfo | undefined {
  return spaces().find((space) => tabsOf(space).some((tab) => tab.id === tabId));
}

export function panesOfTab(tabId: string | undefined): PaneInfo[] {
  return panes().filter((pane) => pane.tab === tabId);
}

export function unpinnedTabs(ids: unknown): string[] {
  const all = spaces();
  const out: string[] = [];
  const seen = new Set<string>();
  let list: unknown[];
  if (Array.isArray(ids)) list = ids;
  else if (ids == null) list = [];
  else list = [ids];
  for (const id of list) {
    const owner = all.find((space) => space.id === id);
    if (!owner) continue;
    const sameCheckout = all.filter(
      (space) =>
        space.machine === owner.machine && (space.folder ?? null) === (owner.folder ?? null),
    );
    for (const tab of sameCheckout.flatMap(tabsOf)) {
      if (tab.settled || seen.has(tab.id)) continue;
      seen.add(tab.id);
      out.push(tab.id);
    }
  }
  return out;
}

export function leadPane(tabId: string | undefined): PaneInfo | undefined {
  const mine = panesOfTab(tabId);
  return mine.find((pane) => pane.program?.agent) ?? mine[0];
}

export function tabMenuFacts(id: string | undefined): {
  owner: SpaceInfo | undefined;
  tabs: readonly TabInfo[];
  selected: TabInfo | undefined;
  panes: PaneInfo[];
  pane: string | undefined;
  hcId: string | undefined;
} {
  const owner = owningSpace(id);
  const tabs = tabsOf(owner);
  const selected = tabs.find((tab) => tab.id === id);
  const ownPanes = panesOfTab(id);
  const focused = ownPanes.find((pane) => pane.focused) ?? ownPanes[0];
  return {
    owner,
    tabs,
    selected,
    panes: ownPanes,

    pane: focused?.terminal ? focused.pane : undefined,
    hcId: leadPane(id)?.terminal ?? undefined,
  };
}

export function closeOthersTabIds(tabs: readonly TabInfo[], targetId: string): string[] {
  return tabs.filter((tab) => tab.id !== targetId && !tab.settled).map((tab) => tab.id);
}

export function moveTabToSplit(tab: string | undefined, direction: string | undefined): void {
  setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
    kind: "move-tab-split",
    tab,
    direction,
  });
}

export function unsplitToTab(terminal: string | undefined, pane: string | undefined): void {
  setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
    kind: "unsplit-to-tab",
    terminal,
    pane,
  });
}

export function deleteTabsConfirmation(
  ids: string[],
  spaceList: readonly SpaceInfo[],
): { tabIds: string[]; detail?: string } {
  const wanted = new Set(ids);
  const owners = new Set(
    spaceList
      .filter((space) => space.tabs?.some((tab) => wanted.has(tab.id)))
      .map((space) => `${space.machine ?? ""}\u0000${space.folder ?? null}`),
  );
  return {
    tabIds: ids,
    ...(owners.size > 1 ? { detail: `${ids.length} tabs in ${owners.size} worktrees` } : {}),
  };
}

export function closeTab(
  tab: TabInfo | undefined,
  paneList: readonly PaneInfo[],
  label: string,
  tabId: string,
): TabCloseConfirmation | undefined {
  if (!tab) {
    run(CONTEXT_MENU__COMMAND_ID.tabClose, { id: tabId });
    return;
  }
  if (tab.settled && !storageFlag(CONTEXT_MENU__EXTERNAL_KEY.confirmClosePinnedTab, "false"))
    return {
      kind: CONTEXT_MENU__CONFIRM_KIND.pinned,
      tabId: tab.id,
      tabLabel: label,
      size: CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX,
    };

  const isAgent =
    paneList.some(
      (pane) =>
        pane.program?.agent ||
        pane.status === CONTEXT_MENU__AGENT_STATUS.working ||
        pane.status === CONTEXT_MENU__AGENT_STATUS.blocked,
    ) ||
    tab.status === CONTEXT_MENU__AGENT_STATUS.working ||
    tab.status === CONTEXT_MENU__AGENT_STATUS.blocked;
  const isRunningCommand = paneList.some(
    (pane) => pane.program && !pane.program.shell && !pane.program.agent,
  );
  if (
    !storageFlag(CONTEXT_MENU__EXTERNAL_KEY.skipCloseRunningProcess, "true") &&
    (isAgent || isRunningCommand)
  )
    return {
      kind: isAgent ? CONTEXT_MENU__CONFIRM_KIND.agent : CONTEXT_MENU__CONFIRM_KIND.command,
      tabId: tab.id,
      tabLabel: label,
      size: isAgent
        ? CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX
        : CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX,
    };

  run(CONTEXT_MENU__COMMAND_ID.tabClose, { id: tab.id });
}

function storageFlag(key: string, value: string): boolean {
  try {
    return globalThis.localStorage.getItem(key) === value;
  } catch {
    return false;
  }
}
