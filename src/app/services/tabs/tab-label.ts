import { panes, terminals, type PaneInfo } from "herdr";
import {
  UNOFFICIAL_APPS,
  unofficialByTerminal,
  type UnofficialApp,
} from "@/settings/definitions/unofficial-apps";
import { stripLeadingAgentTitleDecoration } from "@/app/services/tabs/tab-title";

export type TabLabelSource = { id: string; name: string; named?: boolean };

export function paneForLabel(tabId: string): PaneInfo | undefined {
  return (
    (panes() ?? []).find((p) => p.tab === tabId && p.program?.agent) ??
    (panes() ?? []).find((p) => p.tab === tabId)
  );
}

function derivedTabName(
  raw: string,
  pane: PaneInfo | null | undefined,
  unofficial: UnofficialApp | null | undefined,
): string {
  return unofficial?.name || pane?.title || pane?.program?.name || raw || "Terminal";
}

export function tabLabel(
  tab: TabLabelSource,
  pane: PaneInfo | null | undefined,
  unofficial: UnofficialApp | null | undefined,
): string {
  const raw = tab.name ?? "Terminal";
  const name = tab.named ? raw : derivedTabName(raw, pane, unofficial);
  return pane?.program?.agent ? stripLeadingAgentTitleDecoration(name) : name;
}

export function unofficialAppOf(
  pane: PaneInfo | null | undefined,
  byTerminal?: Map<unknown, UnofficialApp>,
): UnofficialApp | null {
  if (!pane) return null;
  const direct = UNOFFICIAL_APPS.find((a) => a.key === pane.app);
  if (direct) return direct;
  if (pane.program?.agent) return null;
  return (byTerminal ?? unofficialByTerminal(terminals() ?? [])).get(pane.terminal) ?? null;
}
