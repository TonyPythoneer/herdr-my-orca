import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS,
  PRODUCT_ASSET__BELL_FILLED_SVG,
  PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG,
  PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
  PRODUCT_ASSET__MOON_SVG,
  PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
} from "@/config/definitions/product-assets";
import { AGENTS_WITH_ORIGINAL_LOGO_COLORS } from "@/config/definitions/agent-catalog";
import { WORKSPACE_CARD__AGENT_ICON_PATHS } from "@/config/definitions/workspace-card-assets";
import { SIDEBAR_PROJECTS__SHARED_ASSET_PATHS } from "@/config/definitions/sidebar-projects-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { AGENT_STATUS_RANK } from "@/config/definitions/agent-status";
import { LAYOUT__MAIN_CONTENT_ID, LAYOUT__TERMINAL_PAGE_ID } from "@/config/definitions/layout-ids";
import { type Context, type NativeElement } from "gpui-kit";
import { spaces, agents, type AgentInfo, type PaneInfo, type Status } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import { statusIcon, agentStateIcon } from "@/ui/regions/left-sidebar/status";
import {
  getFolderWorkspaceRowGeometry,
  getEdgeAlignedWorktreeCardPaddingLeft,
} from "@/ui/regions/left-sidebar/indentation";
import {
  WORKTREE_CARD__SURFACE_MARGIN_PX,
  LEGACY_STATUS_LANE__WIDTH_PX,
} from "@/config/ui-settings/left-sidebar-indentation";
import {
  WORKSPACE_CARD__AGENT_ICON_SIZE_PX,
  WORKSPACE_CARD__TITLE_LINE_HEIGHT_PX,
  WORKSPACE_CARD__QUIET_ROW_HEIGHT_PX,
  WORKSPACE_CARD__ROW_GAP_PX,
  WORKSPACE_CARD__TRAILING_PADDING_PX,
  WORKSPACE_CARD__TIMESTAMP_TEXT_SIZE_PX,
  WORKSPACE_CARD__CORNER_RADIUS_PX,
  WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX,
  WORKSPACE_CARD__MAX_CLUSTER_ICONS_COUNT,
  WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT,
} from "@/config/ui-settings/left-sidebar-workspace-card";
import { stop } from "@/ui/regions/left-sidebar/focus";
import {
  place,
  base,
  otherTabs,
  workspaceActivityAge,
  type GitInfo,
  type PlanRow,
  type Workspace,
} from "@/services/worktrees/worktree-plan";
import { lastScannedPorts } from "@/services/workspace/ports";
import { fadeColor } from "@/ui/runtime/theme-color";
import { workspaceDetailsHoverCard } from "@/ui/regions/left-sidebar/workspace-details-hover-card";
import type {
  Review,
  SidebarCardOwner,
  SidebarTheme,
} from "@/ui/regions/left-sidebar/sidebar-projects-types";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX,
} from "@/config/definitions/ui-ids/sidebar-projects-ids";

const SUMMARY_ORDER: Status[] = ["blocked", "working", "done", "idle"];

function workspaceAgentTitle(a: AgentInfo, w: Workspace): string {
  const label = a.title || a.app || a.program?.name || "agent";
  return label === w.name || label === `π: ${w.name}` ? a.app || a.program?.name || "agent" : label;
}

function agentIcon(a: AgentInfo, size: number, t: SidebarTheme): NativeElement | null {
  const p = a.program;
  const app = a.app ?? "";
  const override = Object.hasOwn(WORKSPACE_CARD__AGENT_ICON_PATHS, app)
    ? WORKSPACE_CARD__AGENT_ICON_PATHS[app]
    : null;

  if (override === "mono")
    return p?.icon ? <svg path={p.icon} size={size} flex_none text_color={t.muted} /> : null;
  if (override)
    return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !override.endsWith(".svg") ? (
      <img path={override} w={size} h={size} flex_none />
    ) : (
      <svg path={override} size={size} flex_none text_color={t.muted} />
    );
  if (!p?.icon) return null;
  return p.tint ? (
    <svg path={p.icon} size={size} flex_none text_color={t.muted} />
  ) : (
    <img path={p.icon} w={size} h={size} flex_none />
  );
}

function workspaceAgentListItem(
  a: AgentInfo,
  t: SidebarTheme,
  w: Workspace,
  { rowHeightPx = 24 }: { rowHeightPx?: number } = {},
): NativeElement {
  const type = agentIcon(a, WORKSPACE_CARD__AGENT_ICON_SIZE_PX, t);
  const title = workspaceAgentTitle(a, w);
  return (
    <h_flex
      id={`${SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX}${a.address}`}
      role="button"
      accessibility_label={title}
      min_w={0}
      h={rowHeightPx}
      px={4}
      gap={4}
      items_center
      text_size={11}
      line_height="11px"
      text_color={t.muted}
      hover={(s) => s.bg("#4040402e")}
      cursor_pointer
      on_click={(_e, cx) => {
        cx.stop_propagation();
        if (agents().some((x) => x.address === a.address))
          run(HERDR__COMMAND_ID.agentFocus, { terminal: a.address });
      }}
      on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
      on_mouse_up={["left", (_e, cx) => cx.stop_propagation()]}
    >
      {agentStateIcon(a.status)}
      {type}
      <div min_w={0} flex_1 truncate>
        {title}
      </div>
    </h_flex>
  );
}

type SummaryGroup = { state: Status; count: number };
type OtherTab = { id: string };
function summaryGroups(mine: AgentInfo[]): { visible: SummaryGroup[]; hiddenCount: number } {
  const groups = SUMMARY_ORDER.map((state) => ({
    state,
    count: mine.reduce((n, a) => n + (a.status === state ? 1 : 0), 0),
  })).filter((entry) => entry.count > 0);
  return {
    visible: groups.slice(0, WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT),
    hiddenCount: groups
      .slice(WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT)
      .reduce((n, entry) => n + entry.count, 0),
  };
}

function agentSummaryGroup(
  group: SummaryGroup,
  mine: AgentInfo[],
  t: SidebarTheme,
  { iconBadgeSizePx = 16 }: { iconBadgeSizePx?: number } = {},
): NativeElement {
  const icons = [];
  for (const agent of mine) {
    if (agent.status !== group.state) continue;
    const icon = agentIcon(agent, WORKSPACE_CARD__AGENT_ICON_SIZE_PX, t);
    if (icon) icons.push(icon);
    if (icons.length === WORKSPACE_CARD__MAX_CLUSTER_ICONS_COUNT) break;
  }
  const hidden = group.count - icons.length;
  return (
    <h_flex flex_none items_center gap={2} rounded={2} px={4} py={2} bg="#2a2a2ab3">
      {agentStateIcon(group.state)}
      <h_flex flex_none items_center pl={2}>
        {icons.map((type, i) => (
          <div
            size={iconBadgeSizePx}
            flex_none
            flex
            items_center
            justify_center
            rounded_full
            border_1
            border_color="#ffffff0d"
            bg={t.chrome}
            ml={i > 0 ? -2 : undefined}
          >
            {type}
          </div>
        ))}
      </h_flex>
      {hidden > 0 && (
        <div flex_none text_size={10} text_color={t.dim}>
          {`+${hidden}`}
        </div>
      )}
    </h_flex>
  );
}

function workspaceAgentList(
  owner: SidebarCardOwner,
  row: PlanRow,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  const expanded = owner.expandedAgents.has(row.w.id);
  return (
    <v_flex min_w={0} mt={4} gap={2}>
      {workspaceAgentListTrigger(owner, row, mine, t)}
      {expanded && expandedWorkspaceAgentRows(row.w, mine, t)}
    </v_flex>
  );
}

function agentSummaryRow(
  visible: SummaryGroup[],
  hiddenCount: number,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  return (
    <h_flex min_w={0} flex_1 items_center gap={4} overflow_hidden>
      {visible.map((group) => agentSummaryGroup(group, mine, t))}
      {hiddenCount > 0 && (
        <div flex_none text_size={10} text_color={t.dim}>
          {`+${hiddenCount}`}
        </div>
      )}
    </h_flex>
  );
}

const chevronAssetPath = (expanded: boolean) =>
  `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${expanded ? "down" : "right"}.svg`;

type AgentListTriggerSizes = { rowHeightPx?: number; chevronSizePx?: number };

function workspaceAgentListTrigger(
  owner: SidebarCardOwner,
  { w, also }: PlanRow,
  mine: AgentInfo[],
  t: SidebarTheme,
  { rowHeightPx = 24, chevronSizePx = 12 }: AgentListTriggerSizes = {},
): NativeElement {
  const expanded = owner.expandedAgents.has(w.id);
  const others: OtherTab[] = otherTabs({ w, also }, mine);
  const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;
  const listLabel = `${mine.length} agent${mine.length === 1 ? "" : "s"}`;
  const { visible, hiddenCount } = summaryGroups(mine);
  const chevron = sharedAsset(chevronAssetPath(expanded));
  return (
    <h_flex
      id={`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}${w.id}`}
      h={rowHeightPx}
      w_full
      min_w={0}
      px={4}
      gap={4}
      items_center
      rounded={2}
      text_size={11}
      line_height="11px"
      text_color={t.muted}
      cursor_pointer
      role="button"
      accessibility_label={expanded ? `Collapse ${listLabel}` : `Expand ${listLabel}`}
      border_1={!expanded}
      border_color={expanded ? undefined : "#ffffff0d"}
      bg={expanded ? undefined : "#35353559"}
      hover={(s) => s.bg("#f0f0f009")}
      on_click={(_e, cx) => {
        cx.stop_propagation();
        owner.toggleAgents(w.id, cx);
      }}
      on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
      on_mouse_up={["left", (_e, cx) => cx.stop_propagation()]}
    >
      {expanded && (
        <div min_w={0} flex_1 truncate px={4} font_medium>
          {listLabel}
        </div>
      )}
      {!expanded && agentSummaryRow(visible, hiddenCount, mine, t)}
      {others.length > 0 && (
        <div flex_none text_size={10} text_color={t.dim}>
          {otherLabel}
        </div>
      )}
      <svg path={chevron} size={chevronSizePx} flex_none />
    </h_flex>
  );
}

function expandedWorkspaceAgentRows(
  w: Workspace,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  return (
    <v_flex min_w={0} gap={2} pt={2}>
      {mine.map((a) => workspaceAgentListItem(a, t, w))}
    </v_flex>
  );
}

function rolledUpStatus(group: Workspace[]): Status | null {
  const rank = (status: Status | null | undefined): number =>
    status ? (AGENT_STATUS_RANK[status] ?? 0) : 0;
  return group
    .map((s) => s.status)
    .reduce<Status | null>(
      (best, status) => (rank(status) > rank(best) ? (status ?? best) : best),
      null,
    );
}

function cardTitle(
  w: Workspace,
  branch: string | null | undefined,
  review: Review | null,
): string | undefined {
  return w.named ? w.name : branch || review?.title || w.name;
}

function cardGeometry(g: GitInfo | null | undefined): {
  surfaceOffset: number;
  cardContentIndent: number;
} {
  return getFolderWorkspaceRowGeometry({
    experimentalNewWorktreeCardStyle: false,
    isFolderBackedWorkspaceChild: !g,
    isGrouped: Boolean(g),
    groupDepth: g ? 0 : 1,
    worktreeHierarchyDepth: 0,
  });
}

function activateCard(w: Workspace, g: GitInfo | null | undefined, unopened = false): void {
  if (unopened)
    run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  else run(HERDR__COMMAND_ID.spaceSelect, { id: w.id });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: LAYOUT__TERMINAL_PAGE_ID,
  });
}

type DropIndicatorSizes = { leftInsetPx?: number; rightInsetPx?: number; heightPx?: number };

function dropIndicatorLine({
  dotSizePx = 6,
  lineHeightPx = 2,
}: { dotSizePx?: number; lineHeightPx?: number } = {}): NativeElement {
  return (
    <h_flex w_full items_center>
      <div size={dotSizePx} flex_none rounded_full bg="#737373" />
      <div h={lineHeightPx} flex_1 rounded_full bg="#737373" />
      <div size={dotSizePx} flex_none rounded_full bg="#737373" />
    </h_flex>
  );
}

function dropIndicator(
  owner: SidebarCardOwner,
  pos: number,
  { leftInsetPx = 12, rightInsetPx = 8, heightPx = 12 }: DropIndicatorSizes = {},
): NativeElement {
  const fromIndex = owner.pressedWorkspaceId
    ? (owner.rowIndex?.get(owner.pressedWorkspaceId) ?? -1)
    : -1;
  return (
    <div
      absolute
      left={leftInsetPx}
      right={rightInsetPx}
      h={heightPx}
      items_center
      bottom={fromIndex >= 0 && fromIndex < pos ? -6 : undefined}
      top={fromIndex < 0 || fromIndex > pos ? -6 : undefined}
    >
      {dropIndicatorLine()}
    </div>
  );
}

function pressCard(owner: SidebarCardOwner, w: Workspace, unopened = false): void {
  if (unopened) return;
  owner.pressedWorkspaceId = w.id;
  owner.dropTargetWorkspaceId = w.id;
}

function dragOverCard(owner: SidebarCardOwner, w: Workspace, cx: Context): void {
  const source = spaces().find((s) => s.id === owner.pressedWorkspaceId);
  const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
  if (owner.pressedWorkspaceId !== null && owner.dropTargetWorkspaceId !== over) {
    owner.dropTargetWorkspaceId = over;
    owner.notify(cx);
  }
}

function releaseCard(
  owner: SidebarCardOwner,
  { w, g, unopened }: PlanRow,
  e: { click_count: number },
  cx: Context,
): void {
  if (unopened) {
    activateCard(w, g, true);
    owner.notify(cx);
    return;
  }

  if (e.click_count === 2) {
    owner.pressedWorkspaceId = null;
    owner.dropTargetWorkspaceId = null;
    run("space.rename", { id: w.id });
    owner.notify(cx);
    return;
  }
  const from = owner.pressedWorkspaceId;
  const over = owner.dropTargetWorkspaceId;
  owner.pressedWorkspaceId = null;
  owner.dropTargetWorkspaceId = null;
  if (from !== null && over === w.id && from !== w.id) {
    const index = spaces().findIndex((s) => s.id === w.id);
    if (index !== -1) run("space.move", { id: from, index: index + 1 });
  } else if (from === w.id) activateCard(w, g, false);
  owner.notify(cx);
}

type StatusMarkOptions = {
  fallbackIcon: string;
  t: SidebarTheme;
  unreadIconSizePx?: number;
  hotIconSizePx?: number;
  identityIconSizePx?: number;
};

function statusMark(
  unread: boolean,
  hot: boolean,
  dot: Status | null,
  {
    fallbackIcon,
    t,
    unreadIconSizePx = 13,
    hotIconSizePx = 12,
    identityIconSizePx = WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX,
  }: StatusMarkOptions,
): NativeElement {
  if (unread)
    return (
      <svg
        path={PRODUCT_ASSET__BELL_FILLED_SVG}
        size={unreadIconSizePx}
        flex_none
        text_color="#f59e0b"
      />
    );
  if (hot)
    return (
      <svg
        path={PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG}
        size={hotIconSizePx}
        flex_none
        text_color={t.muted}
      />
    );
  if (dot) return statusIcon(dot, identityIconSizePx);
  return <svg path={fallbackIcon} size={identityIconSizePx} text_color={t.muted} />;
}

type StatusColumnOptions = {
  dot: Status | null;
  fallbackIcon: string;
  toggleSizePx?: number;
  laneWidthPx?: number;
};

function workspaceStatusIndicatorColumn(
  owner: SidebarCardOwner,
  w: Workspace,
  t: SidebarTheme,
  {
    dot,
    fallbackIcon,
    toggleSizePx = 16,
    laneWidthPx = LEGACY_STATUS_LANE__WIDTH_PX,
  }: StatusColumnOptions,
): NativeElement {
  const unread = owner.unread.has(w.id);
  const hot = owner.statusIndicatorColumnHot === w.id;
  return (
    <div flex_none w={laneWidthPx} flex items_start justify_center pt={2}>
      <div
        id={`${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}${w.id}`}
        size={toggleSizePx}
        flex_none
        flex
        items_center
        justify_center
        rounded={4}
        cursor_pointer
        role="button"
        accessibility_label={unread ? "Mark as read" : "Mark as unread"}
        tooltip={unread ? "Mark as read" : "Mark as unread"}
        hover={(s) => s.bg(t.hover)}
        on_hover={(on, cx) => {
          if (on === (owner.statusIndicatorColumnHot === w.id)) return;
          owner.statusIndicatorColumnHot = on ? w.id : null;
          owner.notify(cx);
        }}
        on_click={(_e, cx) => {
          cx.stop_propagation();
          owner.toggleUnread(w.id, cx);
        }}
        on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
        on_mouse_up={["left", (_e, cx) => cx.stop_propagation()]}
      >
        {statusMark(unread, hot, dot, { fallbackIcon, t })}
      </div>
    </div>
  );
}

type CardTextData = {
  title: string | undefined;
  metaText: string | null;
  metaMono: boolean;
  others: OtherTab[];
  mine: AgentInfo[];
  agentBlockOf: () => NativeElement;
  age: string;
  sleeping: boolean;
  ports: ReturnType<typeof lastScannedPorts>;
};

function primaryWorktreeIcon(
  t: SidebarTheme,
  {
    identityIconSizePx = WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX,
  }: { identityIconSizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG}
      size={identityIconSizePx}
      flex_none
      text_color={t.muted}
      role="image"
      accessibility_label="Primary worktree"
      tooltip="Primary worktree"
    />
  );
}

function cardTitleRow(
  { w, g }: PlanRow,
  { title, age, ports, sleeping }: CardTextData,
  t: SidebarTheme,
): NativeElement {
  const isPrimary = Boolean(g && !g.linked);
  const titleTooltip = title === (g?.branch ?? w.branch) ? (title ?? "") : undefined;
  return (
    <h_flex w_full min_w={0} gap={6} items_center>
      <div
        min_w={0}
        flex_shrink_1
        truncate
        text_size={13}
        line_height={`${WORKSPACE_CARD__TITLE_LINE_HEIGHT_PX}px`}
        text_color={sleeping ? t.dim : t.foreground}
        tooltip={titleTooltip}
      >
        {title ?? ""}
      </div>
      {isPrimary && primaryWorktreeIcon(t)}
      <div flex_1 />
      {ports.length > 0 && workspacePorts(w.id, ports, t)}
      {age !== "" && (
        <div flex_none text_size={WORKSPACE_CARD__TIMESTAMP_TEXT_SIZE_PX} text_color={t.muted}>
          {age}
        </div>
      )}
    </h_flex>
  );
}

type PortsSizes = { badgeSizePx?: number; iconSizePx?: number };

function workspacePorts(
  id: string,
  ports: ReturnType<typeof lastScannedPorts>,
  t: SidebarTheme,
  { badgeSizePx = 16, iconSizePx = 12 }: PortsSizes = {},
): NativeElement {
  const label = `${ports.length} live port${ports.length === 1 ? "" : "s"}`;
  return (
    <div
      id={`${SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX}${id}`}
      size={badgeSizePx}
      flex_none
      flex
      items_center
      justify_center
      role="image"
      accessibility_label={label}
      on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
      on_mouse_up={["left", (_e, cx) => cx.stop_propagation()]}
      on_click={(_e, cx) => cx.stop_propagation()}
    >
      <svg
        path={PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG}
        size={iconSizePx}
        text_color={t.muted}
      />
    </div>
  );
}

function cardMetadataRow(
  t: SidebarTheme,
  { metaText, metaMono }: Pick<CardTextData, "metaText" | "metaMono">,
): NativeElement {
  return (
    <h_flex w_full min_w={0} items_center>
      <div
        min_w={0}
        flex_shrink_1
        truncate
        text_size={11}
        line_height="11px"
        text_color={t.muted}
        font_family={metaMono ? "JetBrains Mono" : undefined}
      >
        {metaText ?? ""}
      </div>
      <div flex_1 />
    </h_flex>
  );
}

function cardText(
  owner: SidebarCardOwner,
  row: PlanRow,
  t: SidebarTheme,
  data: CardTextData,
): NativeElement {
  const { metaText, others, mine, agentBlockOf } = data;
  const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;

  return (
    <v_flex flex_1 min_w={0} gap={6}>
      {cardTitleRow(row, data, t)}
      {Boolean(metaText) && cardMetadataRow(t, data)}
      {mine.length > 0 && agentBlockOf()}
      {others.length > 0 && mine.length === 0 && (
        <div mt={4} px={4} text_size={11} line_height="11px" text_color={t.muted}>
          {otherLabel}
        </div>
      )}
    </v_flex>
  );
}

function workspaceCardData(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number; activity?: boolean },
  t: SidebarTheme,
  ps: PaneInfo[],
  mine: AgentInfo[],
) {
  const { w, g, also, unopened } = row;
  const group = [w, ...(also ?? []).map((item) => item.w)];
  const branch = g?.branch ?? w.branch ?? null;
  const tabs = new Set(group.flatMap((space) => (space.tabs ?? []).map((tab) => tab.id)));
  const sleeping =
    Boolean(unopened) ||
    (tabs.size > 0 &&
      mine.length === 0 &&
      !ps.some((pane) => tabs.has(pane.tab) && pane.terminal !== null));
  const text = {
    title: cardTitle(w, branch, owner.reviewOf(g)),
    age: workspaceActivityAge(group, Date.now()),
    sleeping,
    ports: lastScannedPorts().filter((port) =>
      group.some((space) => space.id === port.owner?.spaceId),
    ),
    metaText: g ? null : base(place(w, ps)),
    metaMono: !g,
    others: otherTabs({ w, also }, mine),
    mine,
    agentBlockOf: () => workspaceAgentList(owner, { w, also }, mine, t),
  };
  const pressed = owner.pressedWorkspaceId;
  const geometry = cardGeometry(g);
  return {
    w,
    g,
    unopened,
    group,
    branch,
    status: rolledUpStatus(group),
    sleeping,
    text,
    surfaceOffset: geometry.surfaceOffset,
    cardContentIndent: geometry.cardContentIndent,
    isActive: group.some((space) => space.active),
    isPressed: pressed === w.id && owner.dropTargetWorkspaceId !== w.id,
    isDrop: pressed !== null && owner.dropTargetWorkspaceId === w.id && pressed !== w.id,
  };
}

type WorkspaceCardData = ReturnType<typeof workspaceCardData>;

function workspaceCardContent(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number; activity?: boolean },
  t: SidebarTheme,
  data: WorkspaceCardData,
): NativeElement {
  const icon = data.sleeping ? PRODUCT_ASSET__MOON_SVG : PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG;
  const paddingLeft = getEdgeAlignedWorktreeCardPaddingLeft(data.cardContentIndent, false);
  return (
    <h_flex w_full min_w={0} items_start gap={2} pl={paddingLeft}>
      {workspaceStatusIndicatorColumn(owner, data.w, t, {
        dot: data.sleeping ? null : data.status,
        fallbackIcon: icon,
      })}
      {cardText(owner, row, t, data.text)}
    </h_flex>
  );
}

function workspaceCardInteractions(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number; activity?: boolean },
  t: SidebarTheme,
  data: WorkspaceCardData,
  trigger: NativeElement,
): NativeElement {
  const { w, g, unopened } = data;
  return trigger
    .when(data.isActive, (element) =>
      element.bg(fadeColor(t.foreground, 0.11)).border_color(fadeColor(t.foreground, 0.28)),
    )
    .when(!data.isActive, (element) => element.hover((style) => style.bg(t.hover)))
    .when(data.isPressed, (element) => element.opacity(0.5))
    .when(data.isDrop, (element) => element.child(dropIndicator(owner, row.pos ?? 0)))
    .when(row.activity === true, (element) => element.on_click(() => activateCard(w, g, unopened)))
    .when(row.activity !== true, (element) =>
      element
        .on_mouse_down("left", () => pressCard(owner, w, unopened))
        .on_mouse_move((_event, cx) => dragOverCard(owner, w, cx))
        .on_mouse_up("left", (event, cx) => releaseCard(owner, row, event, cx)),
    );
}

function workspaceCardDetails(
  owner: SidebarCardOwner,
  t: SidebarTheme,
  data: WorkspaceCardData,
  trigger: NativeElement,
): NativeElement {
  const { w, g, branch, text } = data;
  return workspaceDetailsHoverCard(
    trigger,
    {
      id: w.id,
      title: text.title ?? w.name ?? "Workspace",
      branch,
      repository: g?.base,
      review: owner.reviewOf(g),
      openReview: (review) => owner.openPR(review, g),
      ports: text.ports,
    },
    t,
  );
}

function workspaceCardSurface(
  data: WorkspaceCardData,
  content: NativeElement,
  { quietRowHeightPx = WORKSPACE_CARD__QUIET_ROW_HEIGHT_PX }: { quietRowHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex
      relative
      id={SIDEBAR_PROJECTS__SPACE_ID_PREFIX + data.w.id}
      ml={WORKTREE_CARD__SURFACE_MARGIN_PX + data.surfaceOffset}
      mr={WORKTREE_CARD__SURFACE_MARGIN_PX}
      pr={WORKSPACE_CARD__TRAILING_PADDING_PX}
      min_h={quietRowHeightPx}
      py={5}
      mb={WORKSPACE_CARD__ROW_GAP_PX}
      justify_center
      flex_none
      rounded={WORKSPACE_CARD__CORNER_RADIUS_PX}
      border_1
      border_color="#00000000"
      role="button"
      accessibility_label={data.w.name ?? "Workspace"}
    >
      {content}
    </v_flex>
  );
}

export function workspaceCard(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number; activity?: boolean },
  t: SidebarTheme,
  ps: PaneInfo[],
  mine: AgentInfo[],
): NativeElement {
  const data = workspaceCardData(owner, row, t, ps, mine);
  const trigger = workspaceCardSurface(data, workspaceCardContent(owner, row, t, data));
  const interactive = workspaceCardInteractions(owner, row, t, data, trigger);
  const stopped = stop(owner, t, SIDEBAR_PROJECTS__SPACE_ID_PREFIX + data.w.id, interactive, {
    radius: WORKSPACE_CARD__CORNER_RADIUS_PX,
    enter: () => activateCard(data.w, data.g, data.unopened),
  });
  return workspaceCardDetails(
    owner,
    t,
    data,
    stopped.on_mouse_down("right", () => owner.menu(data.w, data.g)),
  );
}

export function sharedAsset(path: string): string {
  return (
    SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
