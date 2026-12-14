import { RESOURCE_MANAGER_COPY as COPY } from "@/app/components/footer/resource-manager/resource-manager-copy";
import type { ResourceSnapshot, ResourceTerminal } from "@/app/services/workspace/resource-manager";
import { RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX } from "@/settings/definitions/ui-ids/resource-manager-ids";

export type PtyGroup = { id: string; name: string; terminals: ResourceTerminal[] };
export type ResourcePtyPanelProps = {
  snapshot: ResourceSnapshot | null;
  ending: ReadonlySet<string>;
  focus: (terminal: ResourceTerminal) => void;
  end: (terminal: ResourceTerminal) => void;
  endGroup: (terminals: readonly ResourceTerminal[]) => void;
  collapsed: ReadonlySet<string>;
  onToggleGroup: (id: string) => void;
  hoveredGroupId: string | null;
  focusedGroupRowId: string | null;
  onHoverGroup: (id: string | null) => void;
  onFocusGroupRow: (id: string | null) => void;
  hoveredTerminalId: string | null;
  focusedTerminalRowId: string | null;
  onHoverTerminal: (id: string | null) => void;
  onFocusTerminalRow: (id: string | null) => void;
};

function groupId(terminal: ResourceTerminal): string {
  const identity = terminal.space || terminal.workspace || COPY.unassigned;
  return `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}${identity}`;
}

export function groupsOf(sessions: readonly ResourceTerminal[]): PtyGroup[] {
  const groups = new Map<string, PtyGroup>();
  for (const session of sessions) {
    const name = session.workspace || COPY.unassigned;
    const id = groupId(session);
    const current = groups.get(id) ?? { id, name, terminals: [] };
    current.terminals.push(session);
    groups.set(id, current);
  }
  return [...groups.values()];
}

export function groupCountLabel(group: PtyGroup): string {
  if (group.terminals.length === 1) return COPY.ptyOne.replace("{{count}}", "1");
  return COPY.ptysCount.replace("{{count}}", String(group.terminals.length));
}
