import type { Color } from "gpui-kit";
import { PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG } from "@/settings/definitions/product-assets";
import {
  agentGroupSections,
  type AgentGroupMembership,
  type AgentGroupStatus,
  type TerminalInfo,
} from "@/app/stores/agent/agent-group-membership";
import type { StatusPalette } from "@/app/components/terminal-panel/pane-status";

export type AgentGroupTheme = StatusPalette & {
  surface: Color;
  foreground: Color;
  border: Color;
  muted: Color;
};

export type AgentGroupPalette = {
  ghost: Color;
  chip: Color;
  muted: Color;
  white: Color;
  rowHover: Color;
};

const GROUP_WORD: Record<AgentGroupStatus, string> = {
  blocked: "need you",
  working: "working",
  done: "done",
  idle: "idle",
};

export const WORKFLOW_ICON = PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG;

export const titleOf = (m: TerminalInfo): string =>
  m.title?.trim() || m.report?.app || m.program?.name || m.address;

export function agentGroupLabel(agentGroup: AgentGroupMembership): string {
  return agentGroupSections(agentGroup)
    .map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`)
    .join(", ");
}

export function agentGroupCardSections(
  agentGroup: AgentGroupMembership,
): Array<[string, TerminalInfo[]]> {
  const allSections: Array<[string, TerminalInfo[]]> = [
    ["Managing", agentGroup.managing],
    ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []],
  ];
  return allSections.filter(([, rows]) => rows.length > 0);
}
