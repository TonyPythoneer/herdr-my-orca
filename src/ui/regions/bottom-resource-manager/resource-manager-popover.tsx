import type { Context, NativeElement } from "gpui-kit";
import {
  RESOURCE_MANAGER__CANCEL_END_BUTTON_ID,
  RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID,
  RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__POPOVER_ID,
  RESOURCE_MANAGER__PTYS_BODY_ID,
  RESOURCE_MANAGER__REFRESH_BUTTON_ID,
  RESOURCE_MANAGER__RESOURCES_BODY_ID,
  RESOURCE_MANAGER__SPACE_ROW_ID,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "@/config/definitions/ui-ids/resource-manager-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_ACTIVITY_SVG,
  PRODUCT_ASSET__BOTTOM_BAR_ELLIPSIS_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
  PRODUCT_ASSET__FOLDER_OPEN_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
} from "@/config/definitions/product-assets";
import {
  RESOURCE_MANAGER__ACTION_SIZE_PX,
  RESOURCE_MANAGER__AGENT_COLOR,
  RESOURCE_MANAGER__APP_COLOR,
  RESOURCE_MANAGER__BAR_HEIGHT_PX,
  RESOURCE_MANAGER__BAR_TRACK_ALPHA,
  RESOURCE_MANAGER__CAPTION_SIZE_PX,
  RESOURCE_MANAGER__CPU_COLUMN_WIDTH_PX,
  RESOURCE_MANAGER__FOOTER_PADDING_PX,
  RESOURCE_MANAGER__HEADER_HEIGHT_PX,
  RESOURCE_MANAGER__HEADER_PADDING_X_PX,
  RESOURCE_MANAGER__LIST_INSET_PX,
  RESOURCE_MANAGER__MEM_COLUMN_WIDTH_PX,
  RESOURCE_MANAGER__OTHER_TERMINALS_COLOR,
  RESOURCE_MANAGER__POPOVER_HEIGHT_PX,
  RESOURCE_MANAGER__POPOVER_WIDTH_PX,
  RESOURCE_MANAGER__ROW_HEIGHT_PX,
  RESOURCE_MANAGER__ROW_ICON_SIZE_PX,
  RESOURCE_MANAGER__ROW_INDENT_PX,
  RESOURCE_MANAGER__ROW_PADDING_X_PX,
  RESOURCE_MANAGER__ROW_RADIUS_PX,
  RESOURCE_MANAGER__ROW_TEXT_SIZE_PX,
  RESOURCE_MANAGER__SUMMARY_GAP_PX,
  RESOURCE_MANAGER__SUMMARY_PADDING_X_PX,
  RESOURCE_MANAGER__SUMMARY_PADDING_Y_PX,
  RESOURCE_MANAGER__SWATCH_SIZE_PX,
} from "@/config/ui-settings/bottom-resource-manager-layout";
import { DialogButton } from "@/ui/components/dialog-button";
import { fadeColor, themeColor } from "@/ui/runtime/theme-color";
import { hoverTooltip } from "@/ui/components/hover-tooltip";
import { closeOverlay, props, theme } from "herdr";
import {
  RESOURCE_MANAGER_COPY as COPY,
  terminalCountLabel,
} from "@/ui/regions/bottom-resource-manager/resource-manager-copy";
import {
  openResourceManagerActionsMenu,
  rememberActionsMenuTrigger,
} from "@/ui/regions/bottom-resource-manager/resource-manager-actions-menu";
import {
  APP_RESOURCE_NAME,
  type ResourceRow,
  type ResourceSnapshot,
  type ResourceTerminal,
} from "@/services/workspace/resource-manager";
import {
  groupsOf,
  resourcePtyPanel,
} from "@/ui/regions/bottom-resource-manager/resource-pty-panel";
import { openSpaceManager } from "@/ui/regions/bottom-resource-manager/workspace-space-row";

const MORE_ACTIONS_ID = `${RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX}more-actions`;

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

const bytes = (value: number | null): string => {
  if (value === null) return COPY.unavailable;
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
  return `${(value / 1024 / 1024).toFixed(0)} MB`;
};

const formatCpu = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return COPY.dash;
  if (value <= 0) return "0%";
  if (value < 0.5) return "<1%";
  return `${Math.round(value)}%`;
};
const memoryCell = (value: number | null): string => (value === null ? COPY.dash : bytes(value));

type ResourceTheme = ReturnType<typeof theme>;
type ResourcePopoverSize = { width?: number; height?: number };
type RowSizes = { rowHeightPx?: number; rowIconSizePx?: number };
type ActionButtonSizes = { iconSizePx?: number; actionSizePx?: number };
type MemoryLegendItem = readonly [name: string, value: number | null, color: string];
type ResourceRowLineOptions = {
  row: ResourceRow;
  depth: number;
  sort: ResourceSort;
  collapsed: ReadonlySet<string>;
  onToggle(id: string): void;
  theme: ResourceTheme;
  rowHeightPx?: number;
};

function resourceLegend(snapshot: ResourceSnapshot | null): MemoryLegendItem[] {
  if (!snapshot) return [];
  return [
    [APP_RESOURCE_NAME, snapshot.app.memory, RESOURCE_MANAGER__APP_COLOR],
    [COPY.agents, snapshot.agents.memory, RESOURCE_MANAGER__AGENT_COLOR],
    [COPY.otherTerminals, snapshot.other.memory, RESOURCE_MANAGER__OTHER_TERMINALS_COLOR],
  ];
}

function resourceListHeight(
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

function resourceManagerHeader(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
  t: ResourceTheme,
  { headerHeightPx = RESOURCE_MANAGER__HEADER_HEIGHT_PX }: { headerHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={headerHeightPx}
      px={RESOURCE_MANAGER__HEADER_PADDING_X_PX}
      flex_none
      items_center
      gap={12}
      border_b={1}
      border_color={themeColor(t.border)}
    >
      {resourceTabs(snapshot, actions)}
      <div flex_1 />
      {Boolean(snapshot?.stale) && resourceStaleIndicator(t)}
      {resourceRefreshButton(actions, t)}
      {resourceActionsButton(t)}
    </h_flex>
  );
}

function resourceTabs(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
): NativeElement {
  return (
    <Tabs id="resource-manager--tabs" flex flex_row h_full items_center gap={16}>
      {tab(
        "resources",
        { label: COPY.resources },
        PRODUCT_ASSET__BOTTOM_BAR_ACTIVITY_SVG,
        actions.tab === "resources",
        () => actions.onTab("resources"),
      )}
      {tab(
        "ptys",
        { label: COPY.ptys, count: snapshot?.terminalCount },
        PRODUCT_ASSET__TERMINAL_SVG,
        actions.tab === "ptys",
        () => actions.onTab("ptys"),
      )}
    </Tabs>
  );
}

function resourceStaleIndicator(
  t: ResourceTheme,
  { dotSizePx = 6 }: { dotSizePx?: number } = {},
): NativeElement {
  return hoverTooltip(
    <h_flex
      flex_none
      items_center
      gap={6}
      text_size={RESOURCE_MANAGER__CAPTION_SIZE_PX}
      text_color={themeColor(t.muted)}
    >
      <div size={dotSizePx} rounded_full bg={themeColor(t.blocked)} flex_none />
      {COPY.stale}
    </h_flex>,
    COPY.sessionsUnavailable,
  );
}

function resourceRefreshButton(
  actions: ResourcePopoverActions,
  t: ResourceTheme,
  { iconSizePx = 12, actionSizePx = RESOURCE_MANAGER__ACTION_SIZE_PX }: ActionButtonSizes = {},
): NativeElement {
  return (
    <Button
      id={RESOURCE_MANAGER__REFRESH_BUTTON_ID}
      h={actionSizePx}
      w={actionSizePx}
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label={COPY.refresh}
      tooltip={COPY.refresh}
      text_color={themeColor(t.muted)}
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover)).text_color(themeColor(t.foreground))}
      on_click={(_event, cx) => {
        actions.onRefresh();
        cx.notify();
      }}
    >
      <svg path={PRODUCT_ASSET__REFRESH_CW_SVG} size={iconSizePx} />
    </Button>
  );
}

function resourceActionsButton(
  t: ResourceTheme,
  { iconSizePx = 14, actionSizePx = RESOURCE_MANAGER__ACTION_SIZE_PX }: ActionButtonSizes = {},
): NativeElement {
  return (
    <Button
      id={MORE_ACTIONS_ID}
      h={actionSizePx}
      w={actionSizePx}
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label={COPY.moreActions}
      tooltip={COPY.moreActions}
      text_color={themeColor(t.muted)}
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover)).text_color(themeColor(t.foreground))}
      on_mouse_down={["left", (event) => rememberActionsMenuTrigger(event)]}
      on_click={(_event, cx) => {
        openResourceManagerActionsMenu();
        cx.notify();
      }}
    >
      <svg path={PRODUCT_ASSET__BOTTOM_BAR_ELLIPSIS_SVG} size={iconSizePx} />
    </Button>
  );
}

function resourceMemorySummary(snapshot: ResourceSnapshot | null, t: ResourceTheme): NativeElement {
  const legend = resourceLegend(snapshot);
  const barScale = Math.max(snapshot?.capacity ?? 0, snapshot?.tracked ?? 0) || 1;
  const tracked = snapshot ? bytes(snapshot.tracked) : COPY.loading;
  const capacity = snapshot ? "/ " + bytes(snapshot.capacity) : "";
  return (
    <v_flex
      flex_none
      px={RESOURCE_MANAGER__SUMMARY_PADDING_X_PX}
      py={RESOURCE_MANAGER__SUMMARY_PADDING_Y_PX}
      gap={RESOURCE_MANAGER__SUMMARY_GAP_PX}
      border_b={1}
      border_color={themeColor(t.border)}
    >
      {memorySummaryTotals(tracked, capacity, t)}
      {memoryLegendRows(legend, t)}
      {memoryLegendBar(legend, barScale, t)}
    </v_flex>
  );
}

function memorySummaryTotals(tracked: string, capacity: string, t: ResourceTheme): NativeElement {
  return (
    <h_flex items_baseline justify_between gap={8}>
      <div min_w={0} font_medium>
        {COPY.memory}
      </div>
      <h_flex flex_none gap={4} text_color={themeColor(t.muted)}>
        <div text_color={themeColor(t.foreground)}>{tracked}</div>
        <div>{capacity}</div>
      </h_flex>
    </h_flex>
  );
}

function memoryLegendRows(legend: MemoryLegendItem[], t: ResourceTheme): NativeElement {
  return (
    <h_flex items_start justify_between gap={12}>
      {legend.map(([name, value, color], index) =>
        memoryLegendRow(name, value, color, index, { t }),
      )}
    </h_flex>
  );
}

function memoryLegendRow(
  name: string,
  value: number | null,
  color: string,
  index: number,
  {
    t,
    swatchSizePx = RESOURCE_MANAGER__SWATCH_SIZE_PX,
  }: { t: ResourceTheme; swatchSizePx?: number },
): NativeElement {
  return (
    <v_flex min_w={0} gap={2} items_center={index === 1} items_end={index > 1}>
      <h_flex min_w={0} items_center gap={4}>
        <div size={swatchSizePx} rounded={2} bg={themeColor(color)} flex_none />
        <div
          min_w={0}
          truncate
          text_size={RESOURCE_MANAGER__CAPTION_SIZE_PX}
          text_color={themeColor(t.muted)}
        >
          {name}
        </div>
      </h_flex>
      <div flex_none text_size={RESOURCE_MANAGER__ROW_TEXT_SIZE_PX}>
        {memoryCell(value)}
      </div>
    </v_flex>
  );
}

function memoryLegendBar(
  legend: MemoryLegendItem[],
  scale: number,
  t: ResourceTheme,
  { barHeightPx = RESOURCE_MANAGER__BAR_HEIGHT_PX }: { barHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={barHeightPx}
      w_full
      rounded={2}
      overflow_hidden
      bg={fadeColor(themeColor(t.foreground), RESOURCE_MANAGER__BAR_TRACK_ALPHA)}
    >
      {legend.map(([, value, color]) => (
        <div
          h_full
          bg={themeColor(color)}
          w={(value ?? 0) > 0 ? `${((value ?? 0) / scale) * 100}%` : undefined}
        />
      ))}
    </h_flex>
  );
}

function resourceSortRow(
  actions: ResourcePopoverActions,
  t: ResourceTheme,
  { rowHeightPx = RESOURCE_MANAGER__ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={rowHeightPx}
      flex_none
      items_center
      gap={8}
      px={RESOURCE_MANAGER__HEADER_PADDING_X_PX}
      border_b={1}
      border_color={themeColor(t.border)}
      text_size={RESOURCE_MANAGER__CAPTION_SIZE_PX}
      text_color={themeColor(t.muted)}
    >
      <div flex_1>{sortHeader(COPY.name, "name", actions.sort, actions.onSort)}</div>
      {sortHeader(COPY.cpu, "cpu", actions.sort, actions.onSort)}
      {sortHeader(COPY.mem, "memory", actions.sort, actions.onSort)}
    </h_flex>
  );
}

function resourceBody(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
  listHeight: number,
  t: ResourceTheme,
): NativeElement {
  const rows = snapshot?.rows ?? [];
  return (
    <v_flex
      id={RESOURCE_MANAGER__RESOURCES_BODY_ID}
      h={listHeight}
      flex_shrink={1}
      min_h={0}
      overflow_y_scrollbar
      p={RESOURCE_MANAGER__LIST_INSET_PX}
    >
      {actions.error !== null && resourceError(actions.error, t)}
      {rows.length === 0 && (
        <div p={8} text_color={themeColor(t.muted)}>
          {COPY.noResources}
        </div>
      )}
      {sortRows(rows, actions.sort).map((row) =>
        resourceRow(row, 0, actions.sort, actions.collapsed, actions.onToggleRow),
      )}
    </v_flex>
  );
}

function resourceError(error: string | null, t: ResourceTheme): NativeElement {
  return (
    <div role="alert" px={8} py={4} text_color={themeColor(t.blocked)}>
      {error ?? ""}
    </div>
  );
}

function resourceFooter(t: ResourceTheme): NativeElement {
  return (
    <v_flex
      flex_none
      border_t={1}
      border_color={themeColor(t.border)}
      p={RESOURCE_MANAGER__FOOTER_PADDING_PX}
    >
      {workspaceCleanupButton(t)}
    </v_flex>
  );
}

function workspaceCleanupButton(
  t: ResourceTheme,
  {
    rowHeightPx = RESOURCE_MANAGER__ROW_HEIGHT_PX,
    rowIconSizePx = RESOURCE_MANAGER__ROW_ICON_SIZE_PX,
  }: RowSizes = {},
): NativeElement {
  return (
    <Button
      id={RESOURCE_MANAGER__SPACE_ROW_ID}
      h={rowHeightPx}
      w_full
      flex
      items_center
      gap={8}
      px={RESOURCE_MANAGER__ROW_PADDING_X_PX}
      rounded={RESOURCE_MANAGER__ROW_RADIUS_PX}
      role="button"
      accessibility_label={COPY.cleanWorkspaces}
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover))}
      on_click={(_event, cx) => {
        cx.notify();
        const overlay = String((props() as { overlay?: string } | null)?.overlay ?? "");
        if (overlay) closeOverlay(overlay);
        openSpaceManager();
      }}
    >
      <svg
        path={PRODUCT_ASSET__FOLDER_OPEN_SVG}
        size={rowIconSizePx}
        flex_none
        text_color={themeColor(t.muted)}
      />
      <div flex_1 min_w={0} truncate>
        {COPY.cleanWorkspaces}
      </div>
      <svg
        path={PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG}
        size={rowIconSizePx}
        flex_none
        text_color={themeColor(t.muted)}
      />
    </Button>
  );
}

function ptyBody(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
  listHeight: number,
): NativeElement {
  return (
    <v_flex
      id={RESOURCE_MANAGER__PTYS_BODY_ID}
      h={listHeight}
      flex_shrink={1}
      min_h={0}
      overflow_y_scrollbar
    >
      {resourcePtyPanel({
        snapshot,
        ending: actions.ending,
        focus: actions.onFocus,
        end: actions.onEnd,
        endGroup: actions.onEndGroup,
        collapsed: actions.collapsed,
        onToggleGroup: actions.onToggleRow,
        hoveredGroupId: actions.hoveredPtyGroupId,
        focusedGroupRowId: actions.focusedPtyGroupRowId,
        onHoverGroup: actions.onHoverPtyGroup,
        onFocusGroupRow: actions.onFocusPtyGroupRow,
        hoveredTerminalId: actions.hoveredTerminalId,
        focusedTerminalRowId: actions.focusedTerminalRowId,
        onHoverTerminal: actions.onHoverTerminal,
        onFocusTerminalRow: actions.onFocusTerminalRow,
      })}
    </v_flex>
  );
}

export function ResourceManagerDropdownMenu(
  snapshot: ResourceSnapshot | null,
  actions: ResourcePopoverActions,
  size: ResourcePopoverSize = {},
): NativeElement {
  const t = theme();
  const maxPanelHeight = size.height ?? RESOURCE_MANAGER__POPOVER_HEIGHT_PX;
  const listHeight = resourceListHeight(snapshot, actions, maxPanelHeight);
  return (
    <v_flex
      id={RESOURCE_MANAGER__POPOVER_ID}
      w={size.width ?? RESOURCE_MANAGER__POPOVER_WIDTH_PX}
      max_h={maxPanelHeight}
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
      rounded_md
      overflow_hidden
      text_size={RESOURCE_MANAGER__ROW_TEXT_SIZE_PX}
    >
      {resourceManagerHeader(snapshot, actions, t)}
      {actions.tab === "resources" && resourceMemorySummary(snapshot, t)}
      {actions.tab === "resources" && resourceSortRow(actions, t)}
      {actions.tab === "resources" && resourceBody(snapshot, actions, listHeight, t)}
      {actions.tab === "resources" && resourceFooter(t)}
      {actions.tab === "ptys" && ptyBody(snapshot, actions, listHeight)}
    </v_flex>
  );
}

function tab(
  id: string,
  {
    label,
    count = null,
    iconSizePx = 12,
  }: { label: string; count?: number | null; iconSizePx?: number },
  icon: string,
  selected: boolean,
  onClick: () => void,
): NativeElement {
  const t = theme();
  return (
    <Tab
      id={`resource-manager--tab-${id}`}
      selected={selected}
      accessibility_label={count === null ? label : `${label}, ${terminalCountLabel(count)}`}
      h_full
      flex
      items_center
      text_color={themeColor(selected ? t.foreground : t.muted)}
      border_b={selected ? 2 : undefined}
      border_color={selected ? themeColor(t.foreground) : undefined}
      on_click={(_event, cx) => {
        onClick();
        cx.notify();
      }}
    >
      <h_flex gap={5} items_center>
        <svg path={icon} size={iconSizePx} />
        {label}
        {count !== null && <div text_color={themeColor(t.muted)}>{String(count)}</div>}
      </h_flex>
    </Tab>
  );
}

function sortHeader(
  label: string,
  sort: "name" | "cpu" | "memory" | null,
  active: ResourceSort,
  onSort: (sort: "name" | "cpu" | "memory") => void,
): NativeElement {
  const t = theme();
  const selected = sort === active.column;
  const activate = (cx: Context): void => {
    if (sort === null) return;
    onSort(sort);
    cx.notify();
  };
  const text = `${label}${sortDirectionLabel(selected, active.direction)}`;
  if (sort === null)
    return (
      <div
        role="column_header"
        accessibility_label={label}
        flex_1
        min_w={0}
        text_color={selected ? themeColor(t.foreground) : undefined}
      >
        {text}
      </div>
    );
  return (
    <div
      role="button"
      accessibility_label={label}
      id={sortColumnId(sort)}
      tab_index={0}
      cursor_pointer
      hover={(style) => style.text_color(themeColor(t.foreground))}
      on_click={(_event, cx) => activate(cx)}
      on_key_down={(event, cx) => {
        if (event.key !== "enter" && event.key !== "space" && event.key !== " ") return;
        activate(cx);
      }}
      flex_1={sort === "name"}
      min_w={sort === "name" ? 0 : undefined}
      w={sortColumnWidth(sort)}
      text_right={sort === "cpu" || sort === "memory"}
      text_color={selected ? themeColor(t.foreground) : undefined}
    >
      {text}
    </div>
  );
}

function sortColumnWidth(sort: ResourceSort["column"]): number | undefined {
  if (sort === "cpu") return RESOURCE_MANAGER__CPU_COLUMN_WIDTH_PX;
  if (sort === "memory") return RESOURCE_MANAGER__MEM_COLUMN_WIDTH_PX;
  return undefined;
}

function sortDirectionLabel(selected: boolean, direction: ResourceSort["direction"]): string {
  if (!selected) return "";
  return direction === "desc" ? " ↓" : " ↑";
}

const sortColumnId = (column: ResourceSort["column"]): string =>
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

function sortRows(rows: ResourceRow[], sort: ResourceSort): ResourceRow[] {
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

function resourceRowAccessibleLabel(row: ResourceRow, collapsed: ReadonlySet<string>): string {
  const isCollapsed = collapsed.has(row.id);
  if (row.kind === "app")
    return (isCollapsed ? COPY.collapseApp : COPY.expandApp).replace("{{app}}", APP_RESOURCE_NAME);
  return isCollapsed ? COPY.collapseWorkspace : COPY.expandWorkspace;
}

type LeadSizes = { dotSizePx?: number; rowIconSizePx?: number };

function resourceRowLead(
  row: ResourceRow,
  expanded: boolean,
  t: ResourceTheme,
  { dotSizePx = 6, rowIconSizePx = RESOURCE_MANAGER__ROW_ICON_SIZE_PX }: LeadSizes = {},
): NativeElement {
  if (row.children.length)
    return (
      <svg
        path={
          expanded
            ? PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG
            : PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG
        }
        size={rowIconSizePx}
        flex_none
        text_color={themeColor(t.muted)}
      />
    );
  return (
    <div
      size={dotSizePx}
      rounded_full
      bg={themeColor(row.metric.cpu === null ? t.muted : t.done)}
      flex_none
    />
  );
}

function resourceRowLabel(row: ResourceRow): string {
  if (row.kind === "app") return row.name;
  return row.name || COPY.unassigned;
}

function resourceRowIdentity(row: ResourceRow, depth: number, lead: NativeElement): NativeElement {
  return (
    <h_flex flex_1 min_w={0} pl={depth * RESOURCE_MANAGER__ROW_INDENT_PX} gap={6} items_center>
      {lead}
      <div min_w={0} truncate font_medium={depth === 0}>
        {resourceRowLabel(row)}
      </div>
    </h_flex>
  );
}

function resourceMetricCell(
  width: number,
  value: number | null,
  t: ResourceTheme,
  format: (value: number | null) => string,
): NativeElement {
  return (
    <div
      w={width}
      flex_none
      text_right
      text_color={value === null || value <= 0 ? themeColor(t.muted) : undefined}
    >
      {format(value)}
    </div>
  );
}

function resourceRowLine({
  row,
  depth,
  sort,
  collapsed,
  onToggle,
  theme: t,
  rowHeightPx = RESOURCE_MANAGER__ROW_HEIGHT_PX,
}: ResourceRowLineOptions): NativeElement {
  const hasChildren = row.children.length > 0;
  const expanded = !collapsed.has(row.id);
  const accessibleLabel = resourceRowAccessibleLabel(row, collapsed);
  const toggle = (cx: Context): void => {
    onToggle(row.id);
    cx.notify();
  };
  return (
    <h_flex
      id={`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}${row.id}`}
      role={hasChildren ? "tree_item" : "row"}
      h={rowHeightPx}
      px={RESOURCE_MANAGER__ROW_PADDING_X_PX}
      gap={8}
      items_center
      rounded={RESOURCE_MANAGER__ROW_RADIUS_PX}
      hover={(style) => style.bg(themeColor(t.hover))}
      accessibility_label={hasChildren ? accessibleLabel : undefined}
      tab_index={hasChildren ? 0 : undefined}
      cursor_pointer={hasChildren}
      on_click={hasChildren ? (_event, cx) => toggle(cx) : undefined}
      on_key_down={
        hasChildren
          ? (event, cx) => {
              if (event.key !== "enter" && event.key !== "space" && event.key !== " ") return;
              toggle(cx);
            }
          : undefined
      }
    >
      {resourceRowIdentity(row, depth, resourceRowLead(row, expanded, t))}
      {resourceMetricCell(RESOURCE_MANAGER__CPU_COLUMN_WIDTH_PX, row.metric.cpu, t, formatCpu)}
      {resourceMetricCell(RESOURCE_MANAGER__MEM_COLUMN_WIDTH_PX, row.metric.memory, t, memoryCell)}
    </h_flex>
  );
}

function resourceRow(
  row: ResourceRow,
  depth: number,
  sort: ResourceSort,
  collapsed: ReadonlySet<string>,
  onToggle: (id: string) => void,
): NativeElement {
  const t = theme();
  const expanded = !collapsed.has(row.id);
  return (
    <v_flex>
      {resourceRowLine({ row, depth, sort, collapsed, onToggle, theme: t })}
      {expanded &&
        sortRows(row.children, sort).map((child) =>
          resourceRow(child, depth + 1, sort, collapsed, onToggle),
        )}
    </v_flex>
  );
}

export function ResourceManagerEndTerminalsDialog(
  terminals: ResourceTerminal[],
  onConfirm: () => void,
  onCancel: () => void,
): NativeElement {
  const t = theme();
  return (
    <v_flex
      role="alert_dialog"
      p={16}
      gap={12}
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
      rounded_md
    >
      <div font_semibold>{COPY.endAllQuestion}</div>
      <div text_color={themeColor(t.muted)}>{COPY.endAllWarning}</div>
      <div text_color={themeColor(t.muted)}>
        {COPY.endCount.replace("{{count}}", String(terminals.length))}
      </div>
      <h_flex justify_end gap={8}>
        <DialogButton
          id={RESOURCE_MANAGER__CANCEL_END_BUTTON_ID}
          label={COPY.cancel}
          t={{ foreground: themeColor(t.foreground) }}
          onActivate={onCancel}
        />
        <DialogButton
          id={RESOURCE_MANAGER__CONFIRM_END_BUTTON_ID}
          label={COPY.endAll}
          t={{ foreground: themeColor(t.foreground) }}
          bg={themeColor(t.accent)}
          onActivate={onConfirm}
        />
      </h_flex>
    </v_flex>
  );
}
