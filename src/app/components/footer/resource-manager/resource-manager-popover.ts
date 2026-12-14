import { type Color } from "gpui-kit";
import {
  RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/resource-manager-ids";
import {
  RESOURCE_MANAGER__AGENT_COLOR,
  RESOURCE_MANAGER__APP_COLOR,
  RESOURCE_MANAGER__CPU_COLUMN_WIDTH_PX,
  RESOURCE_MANAGER__MEM_COLUMN_WIDTH_PX,
  RESOURCE_MANAGER__OTHER_TERMINALS_COLOR,
  RESOURCE_MANAGER__ROW_HEIGHT_PX,
  RESOURCE_MANAGER__LIST_INSET_PX,
} from "@/settings/ui-settings/bottom-resource-manager-layout";
import { RESOURCE_MANAGER_COPY as COPY } from "@/app/components/footer/resource-manager/resource-manager-copy";
import {
  APP_RESOURCE_NAME,
  type ResourceRow,
  type ResourceSnapshot,
  type ResourceTerminal,
} from "@/app/services/workspace/resource-manager";
import { groupsOf } from "@/app/components/footer/resource-manager/resource-pty-panel";

export const MORE_ACTIONS_ID = `${RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX}more-actions`;

export type ResourceTab = "resources" | "ptys";
export type ResourceSort = { column: "name" | "cpu" | "memory"; direction: "asc" | "desc" };
export type ResourcePopoverActions = {
  tab: ResourceTab;
  sort: ResourceSort;
  onTab(tab: ResourceTab): void;
  onSort(sort: ResourceSort["column"]): void;
  onRefresh(): void;
  onEndAll(): void;
  onEndGroup(terminals: readonly ResourceTerminal[]): void;
  onFocus(terminal: ResourceTerminal): void;
  onEnd(terminal: ResourceTerminal): void;
  ending: ReadonlySet<string>;
  error: string | null;
  collapsed: ReadonlySet<string>;
  onToggleRow(id: string): void;
  hoveredTerminalId: string | null;
  focusedTerminalRowId: string | null;
  onHoverTerminal(id: string | null): void;
  onFocusTerminalRow(id: string | null): void;
  hoveredPtyGroupId: string | null;
  focusedPtyGroupRowId: string | null;
  onHoverPtyGroup(id: string | null): void;
  onFocusPtyGroupRow(id: string | null): void;
};

export type MemoryLegendItem = readonly [name: string, value: number | null, color: Color];

export const bytes = (value: number | null): string => {
  if (value === null) return COPY.unavailable;
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
  return `${(value / 1024 / 1024).toFixed(0)} MB`;
};

export const formatCpu = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return COPY.dash;
  if (value <= 0) return "0%";
  if (value < 0.5) return "<1%";
  return `${Math.round(value)}%`;
};

export const memoryCell = (value: number | null): string =>
  value === null ? COPY.dash : bytes(value);

export function resourceLegend(snapshot: ResourceSnapshot | null): MemoryLegendItem[] {
  if (!snapshot) return [];
  return [
    [APP_RESOURCE_NAME, snapshot.app.memory, RESOURCE_MANAGER__APP_COLOR],
    [COPY.agents, snapshot.agents.memory, RESOURCE_MANAGER__AGENT_COLOR],
    [COPY.otherTerminals, snapshot.other.memory, RESOURCE_MANAGER__OTHER_TERMINALS_COLOR],
  ];
}

export function resourceListHeight(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
  height: number,
): number {
  const maxListHeight = Math.max(RESOURCE_MANAGER__ROW_HEIGHT_PX, height - 260);
  const rows = countVisibleRows(snapshot?.rows ?? [], actions.collapsed);
  const contentHeight =
    actions.tab === "resources"
      ? rows * RESOURCE_MANAGER__ROW_HEIGHT_PX + RESOURCE_MANAGER__LIST_INSET_PX * 2
      : ptyListHeight(snapshot, actions.collapsed);
  return Math.min(contentHeight, maxListHeight);
}

export function sortDirectionLabel(
  selected: boolean,
  direction: ResourceSort["direction"],
): string {
  if (!selected) return "";
  return direction === "desc" ? " ↓" : " ↑";
}

export function sortColumnWidth(sort: ResourceSort["column"] | null): number | undefined {
  if (sort === "cpu") return RESOURCE_MANAGER__CPU_COLUMN_WIDTH_PX;
  if (sort === "memory") return RESOURCE_MANAGER__MEM_COLUMN_WIDTH_PX;
  return undefined;
}

export const sortColumnId = (column: ResourceSort["column"]): string =>
  `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}sort-${column}`;

const countVisibleRows = (rows: ResourceRow[], collapsed: ReadonlySet<string>): number =>
  rows.reduce(
    (count, row) =>
      count + 1 + (collapsed.has(row.id) ? 0 : countVisibleRows(row.children, collapsed)),
    0,
  );

const ptyListHeight = (
  snapshot: ResourceSnapshot | null,
  collapsed: ReadonlySet<string>,
): number => {
  const terminals = snapshot?.terminals ?? [];
  if (!terminals.length)
    return RESOURCE_MANAGER__ROW_HEIGHT_PX + RESOURCE_MANAGER__LIST_INSET_PX * 2;
  const groups = groupsOf(terminals);
  const visibleRows = groups.reduce(
    (count, group) => count + (collapsed.has(group.id) ? 0 : group.terminals.length),
    0,
  );

  return (
    RESOURCE_MANAGER__LIST_INSET_PX * 2 +
    (groups.length + visibleRows) * RESOURCE_MANAGER__ROW_HEIGHT_PX
  );
};

export function sortRows(rows: ResourceRow[], sort: ResourceSort): ResourceRow[] {
  const { column } = sort;
  const direction = sort.direction === "desc" ? -1 : 1;
  if (column === "name") {
    return [...rows].sort((a, b) => a.name.localeCompare(b.name) * direction);
  }
  return [...rows].sort((a, b) => {
    const first = a.metric[column];
    const second = b.metric[column];
    if (first === null) return second === null ? 0 : 1;
    if (second === null) return -1;
    return (first - second) * direction;
  });
}

export function flattenResourceRows(
  rows: ResourceRow[],
  sort: ResourceSort,
  collapsed: ReadonlySet<string>,
  depth = 0,
): { row: ResourceRow; depth: number }[] {
  return sortRows(rows, sort).flatMap((row) => [
    { row, depth },
    ...(collapsed.has(row.id) ? [] : flattenResourceRows(row.children, sort, collapsed, depth + 1)),
  ]);
}

export function resourceRowAccessibleLabel(
  row: ResourceRow,
  collapsed: ReadonlySet<string>,
): string {
  const isCollapsed = collapsed.has(row.id);
  if (row.kind === "app")
    return (isCollapsed ? COPY.collapseApp : COPY.expandApp).replace("{{app}}", APP_RESOURCE_NAME);
  return isCollapsed ? COPY.collapseWorkspace : COPY.expandWorkspace;
}

export function resourceRowLabel(row: ResourceRow): string {
  if (row.kind === "app") return row.name;
  return row.name || COPY.unassigned;
}
