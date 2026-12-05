import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS,
  PRODUCT_ASSET__BELL_FILLED_SVG,
  PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG,
  PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
  PRODUCT_ASSET__MOON_SVG,
  PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
} from "../../../config/definitions/product-assets.js";
import { WORKSPACE_CARD__AGENT_ICON_PATHS } from "../../../config/definitions/workspace-card-assets.js";
import { SIDEBAR_PROJECTS__SHARED_ASSET_PATHS } from "../../../config/definitions/sidebar-projects-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { AGENT_STATUS_RANK } from "../../../config/definitions/agent-status.js";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import { div, svg, image, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, agents, type AgentInfo, type PaneInfo, type Status } from "herdr";
import { run } from "../../../apis/native/herdr/core-routing.js";
import { statusIcon, agentStateIcon } from "./status.js";
import {
  getFolderWorkspaceRowGeometry,
  getEdgeAlignedWorktreeCardPaddingLeft,
} from "./indentation.js";
import {
  WORKTREE_CARD__SURFACE_MARGIN_PX,
  LEGACY_STATUS_LANE__WIDTH_PX,
} from "../../../config/ui-settings/left-sidebar-indentation.js";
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
} from "../../../config/ui-settings/left-sidebar-workspace-card.js";
import { stop } from "./focus.js";
import {
  place,
  base,
  otherTabs,
  workspaceActivityAge,
  type GitInfo,
  type PlanRow,
  type Workspace,
} from "../../../services/worktrees/worktree-plan.js";
import { lastScannedPorts } from "../../../services/workspace/ports.js";
import { fadeColor } from "../../runtime/theme-color.js";
import { workspaceDetailsHoverCard } from "./workspace-details-hover-card.js";
import type { Review, SidebarCardOwner, SidebarTheme } from "./sidebar-projects-types.js";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX,
} from "../../../config/definitions/ui-ids/sidebar-projects-ids.js";

const SUMMARY_ORDER: Status[] = ["blocked", "working", "done", "idle"];

const AGENTS_WITH_ORIGINAL_LOGO_COLORS = new Set(["omp", "droid", "kilo"]);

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
    return p?.icon ? svg(p.icon).size(size).flex_none().text_color(t.muted) : null;
  if (override)
    return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !override.endsWith(".svg")
      ? image(override).w(size).h(size).flex_none()
      : svg(override).size(size).flex_none().text_color(t.muted);
  if (!p?.icon) return null;
  return p.tint
    ? svg(p.icon).size(size).flex_none().text_color(t.muted)
    : image(p.icon).w(size).h(size).flex_none();
}

function workspaceAgentListItem(a: AgentInfo, t: SidebarTheme, w: Workspace): NativeElement {
  const type = agentIcon(a, WORKSPACE_CARD__AGENT_ICON_SIZE_PX, t);
  const title = workspaceAgentTitle(a, w);
  return h_flex()
    .id(`${SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX}${a.address}`)
    .role("button")
    .accessibility_label(title)
    .min_w(0)
    .h(24)
    .px(4)
    .gap(4)
    .items_center()
    .text_size(11)
    .line_height("11px")
    .text_color(t.muted)
    .hover((s) => s.bg("#4040402e"))
    .cursor_pointer()

    .on_click((_e, cx) => {
      cx.stop_propagation();
      if (agents().some((x) => x.address === a.address))
        run(HERDR__COMMAND_ID.agentFocus, { terminal: a.address });
    })

    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_up("left", (_e, cx) => cx.stop_propagation())

    .child(agentStateIcon(a.status))
    .when(Boolean(type), (el) => (type ? el.child(type) : el))
    .child(div().min_w(0).flex_1().truncate().child(title));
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

function agentSummaryGroup(group: SummaryGroup, mine: AgentInfo[], t: SidebarTheme): NativeElement {
  const icons = [];
  for (const agent of mine) {
    if (agent.status !== group.state) continue;
    const icon = agentIcon(agent, WORKSPACE_CARD__AGENT_ICON_SIZE_PX, t);
    if (icon) icons.push(icon);
    if (icons.length === WORKSPACE_CARD__MAX_CLUSTER_ICONS_COUNT) break;
  }
  const hidden = group.count - icons.length;
  return h_flex()
    .flex_none()
    .items_center()
    .gap(2)
    .rounded(2)
    .px(4)
    .py(2)
    .bg("#2a2a2ab3")
    .child(agentStateIcon(group.state))
    .child(
      h_flex()
        .flex_none()
        .items_center()
        .pl(2)
        .children(
          icons.map((type, i) =>
            div()
              .size(16)
              .flex_none()
              .flex()
              .items_center()
              .justify_center()
              .rounded_full()
              .border_1()
              .border_color("#ffffff0d")
              .bg(t.chrome)
              .when(i > 0, (el) => el.ml(-2))
              .child(type),
          ),
        ),
    )

    .when(hidden > 0, (el) =>
      el.child(div().flex_none().text_size(10).text_color(t.dim).child(`+${hidden}`)),
    );
}

function workspaceAgentList(
  owner: SidebarCardOwner,
  row: PlanRow,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  const expanded = owner.expandedAgents.has(row.w.id);
  return v_flex()
    .min_w(0)
    .mt(4)
    .gap(2)
    .child(workspaceAgentListTrigger(owner, row, mine, t))
    .when(expanded, (el) => el.child(expandedWorkspaceAgentRows(row.w, mine, t)));
}

function workspaceAgentListTrigger(
  owner: SidebarCardOwner,
  { w, also }: PlanRow,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  const expanded = owner.expandedAgents.has(w.id);
  const others: OtherTab[] = otherTabs({ w, also }, mine);
  const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;
  const listLabel = `${mine.length} agent${mine.length === 1 ? "" : "s"}`;
  const { visible, hiddenCount } = summaryGroups(mine);
  const chevron = sharedAsset(
    `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${expanded ? "down" : "right"}.svg`,
  );
  return h_flex()
    .id(`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}${w.id}`)
    .h(24)
    .w_full()
    .min_w(0)
    .px(4)
    .gap(4)
    .items_center()
    .rounded(2)
    .text_size(11)
    .line_height("11px")
    .text_color(t.muted)
    .cursor_pointer()
    .role("button")
    .accessibility_label(expanded ? `Collapse ${listLabel}` : `Expand ${listLabel}`)

    .when(!expanded, (el) => el.border_1().border_color("#ffffff0d").bg("#35353559"))
    .hover((s) => s.bg("#f0f0f009"))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      owner.toggleAgents(w.id, cx);
    })

    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_up("left", (_e, cx) => cx.stop_propagation())
    .when(expanded, (el) =>
      el.child(div().min_w(0).flex_1().truncate().px(4).font_medium().child(listLabel)),
    )
    .when(!expanded, (el) =>
      el.child(
        h_flex()
          .min_w(0)
          .flex_1()
          .items_center()
          .gap(4)
          .overflow_hidden()
          .children(visible.map((group) => agentSummaryGroup(group, mine, t)))
          .when(hiddenCount > 0, (s) =>
            s.child(div().flex_none().text_size(10).text_color(t.dim).child(`+${hiddenCount}`)),
          ),
      ),
    )
    .when(others.length > 0, (el) =>
      el.child(div().flex_none().text_size(10).text_color(t.dim).child(otherLabel)),
    )
    .child(svg(chevron).size(12).flex_none());
}

function expandedWorkspaceAgentRows(
  w: Workspace,
  mine: AgentInfo[],
  t: SidebarTheme,
): NativeElement {
  return v_flex()
    .min_w(0)
    .gap(2)
    .pt(2)
    .children(mine.map((a) => workspaceAgentListItem(a, t, w)));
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

function dropIndicator(owner: SidebarCardOwner, pos: number): NativeElement {
  const fromIndex = owner.pressedWorkspaceId
    ? (owner.rowIndex?.get(owner.pressedWorkspaceId) ?? -1)
    : -1;
  return div()
    .absolute()
    .left(12)
    .right(8)
    .h(12)
    .items_center()
    .when(fromIndex >= 0 && fromIndex < pos, (line) => line.bottom(-6))
    .when(fromIndex < 0 || fromIndex > pos, (line) => line.top(-6))
    .child(
      h_flex()
        .w_full()
        .items_center()
        .child(div().size(6).flex_none().rounded_full().bg("#737373"))
        .child(div().h(2).flex_1().rounded_full().bg("#737373"))
        .child(div().size(6).flex_none().rounded_full().bg("#737373")),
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

function workspaceStatusIndicatorColumn(
  owner: SidebarCardOwner,
  w: Workspace,
  t: SidebarTheme,
  dot: Status | null,
  fallbackIcon: string,
): NativeElement {
  const unread = owner.unread.has(w.id);
  const hot = owner.statusIndicatorColumnHot === w.id;
  return div()
    .flex_none()
    .w(LEGACY_STATUS_LANE__WIDTH_PX)
    .flex()
    .items_start()
    .justify_center()
    .pt(2)

    .child(
      div()
        .id(`${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}${w.id}`)
        .size(16)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(4)
        .cursor_pointer()
        .role("button")
        .accessibility_label(unread ? "Mark as read" : "Mark as unread")
        .tooltip(unread ? "Mark as read" : "Mark as unread")
        .hover((s) => s.bg(t.hover))

        .on_hover((on, cx) => {
          if (on === (owner.statusIndicatorColumnHot === w.id)) return;
          owner.statusIndicatorColumnHot = on ? w.id : null;
          owner.notify(cx);
        })

        .on_click((_e, cx) => {
          cx.stop_propagation();
          owner.toggleUnread(w.id, cx);
        })
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_mouse_up("left", (_e, cx) => cx.stop_propagation())

        .when(unread, (el) =>
          el.child(svg(PRODUCT_ASSET__BELL_FILLED_SVG).size(13).flex_none().text_color("#f59e0b")),
        )
        .when(!unread && hot, (el) =>
          el.child(
            svg(PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG).size(12).flex_none().text_color(t.muted),
          ),
        )
        .when(!unread && !hot, (el) =>
          el.child(
            dot
              ? statusIcon(dot, WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX)
              : svg(fallbackIcon).size(WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX).text_color(t.muted),
          ),
        ),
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

function cardTitleRow(
  { w, g }: PlanRow,
  { title, age, ports, sleeping }: CardTextData,
  t: SidebarTheme,
): NativeElement {
  const isPrimary = Boolean(g && !g.linked);
  return h_flex()
    .w_full()
    .min_w(0)
    .gap(6)
    .items_center()
    .child(
      div()
        .min_w(0)
        .flex_shrink_1()
        .truncate()
        .text_size(13)
        .line_height(`${WORKSPACE_CARD__TITLE_LINE_HEIGHT_PX}px`)
        .text_color(sleeping ? t.dim : t.foreground)
        .when(title === (g?.branch ?? w.branch), (el) => el.tooltip(title ?? ""))
        .child(title ?? ""),
    )
    .when(isPrimary, (el) =>
      el.child(
        svg(PRODUCT_ASSET__HOUSE_SIDEBAR_PROJECTS_SVG)
          .size(WORKSPACE_CARD__IDENTITY_ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted)
          .role("image")
          .accessibility_label("Primary worktree")
          .tooltip("Primary worktree"),
      ),
    )
    .child(div().flex_1())
    .when(ports.length > 0, (el) => el.child(workspacePorts(w.id, ports, t)))
    .when(age !== "", (el) =>
      el.child(
        div()
          .flex_none()
          .text_size(WORKSPACE_CARD__TIMESTAMP_TEXT_SIZE_PX)
          .text_color(t.muted)
          .child(age),
      ),
    );
}

function workspacePorts(
  id: string,
  ports: ReturnType<typeof lastScannedPorts>,
  t: SidebarTheme,
): NativeElement {
  const label = `${ports.length} live port${ports.length === 1 ? "" : "s"}`;
  return div()
    .id(`${SIDEBAR_PROJECTS__WORKSPACE_PORTS_ID_PREFIX}${id}`)
    .size(16)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .role("image")
    .accessibility_label(label)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_up("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => cx.stop_propagation())
    .child(svg(PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG).size(12).text_color(t.muted));
}

function cardMetadataRow(
  t: SidebarTheme,
  { metaText, metaMono }: Pick<CardTextData, "metaText" | "metaMono">,
): NativeElement {
  return h_flex()
    .w_full()
    .min_w(0)
    .items_center()
    .child(
      div()
        .min_w(0)
        .flex_shrink_1()
        .truncate()
        .text_size(11)
        .line_height("11px")
        .text_color(t.muted)
        .when(metaMono, (m) => m.font_family("JetBrains Mono"))
        .child(metaText ?? ""),
    )
    .child(div().flex_1());
}

function cardText(
  owner: SidebarCardOwner,
  row: PlanRow,
  t: SidebarTheme,
  data: CardTextData,
): NativeElement {
  const { metaText, others, mine, agentBlockOf } = data;
  const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;

  return v_flex()
    .flex_1()
    .min_w(0)
    .gap(6)
    .child(cardTitleRow(row, data, t))
    .when(Boolean(metaText), (el) => el.child(cardMetadataRow(t, data)))

    .when(mine.length > 0, (el) => el.child(agentBlockOf()))

    .when(others.length > 0 && mine.length === 0, (el) =>
      el.child(
        div().mt(4).px(4).text_size(11).line_height("11px").text_color(t.muted).child(otherLabel),
      ),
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
  return h_flex()
    .w_full()
    .min_w(0)
    .items_start()
    .gap(2)
    .pl(getEdgeAlignedWorktreeCardPaddingLeft(data.cardContentIndent, false))
    .child(
      workspaceStatusIndicatorColumn(owner, data.w, t, data.sleeping ? null : data.status, icon),
    )
    .child(cardText(owner, row, t, data.text));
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

export function workspaceCard(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number; activity?: boolean },
  t: SidebarTheme,
  ps: PaneInfo[],
  mine: AgentInfo[],
): NativeElement {
  const data = workspaceCardData(owner, row, t, ps, mine);
  const trigger = v_flex()
    .relative()
    .id(SIDEBAR_PROJECTS__SPACE_ID_PREFIX + data.w.id)
    .ml(WORKTREE_CARD__SURFACE_MARGIN_PX + data.surfaceOffset)
    .mr(WORKTREE_CARD__SURFACE_MARGIN_PX)
    .pr(WORKSPACE_CARD__TRAILING_PADDING_PX)
    .min_h(WORKSPACE_CARD__QUIET_ROW_HEIGHT_PX)
    .py(5)
    .mb(WORKSPACE_CARD__ROW_GAP_PX)
    .justify_center()
    .flex_none()
    .rounded(WORKSPACE_CARD__CORNER_RADIUS_PX)
    .border_1()
    .border_color("#00000000")
    .role("button")
    .accessibility_label(data.w.name ?? "Workspace")
    .child(workspaceCardContent(owner, row, t, data));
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

function sharedAsset(path: string): string {
  return (
    SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
