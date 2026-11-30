import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { AGENT_STATUS_RANK } from "../../config/definitions/agent-status.js";
import {
  LAYOUT__CENTER_STACK_ID,
  LAYOUT__TERMINALS_PAGE_ID,
} from "../../config/definitions/layout-ids.js";
import { div, svg, image, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, agents, run, type AgentInfo, type PaneInfo, type Status } from "herdr";
import { statusMark, agentStateMark } from "./status.js";
import { getFolderWorkspaceRowGeometry, getFlushWorktreeCardPaddingLeft } from "./indentation.js";
import {
  WORKTREE_CARD__SURFACE_MARGIN_PX,
  LEGACY_STATUS_LANE__WIDTH_PX,
} from "../../config/ui-settings/left-sidebar-indentation.js";
import {
  WORKSPACE_CARD__AGENT_ICON_SIZE_PX,
  WORKSPACE_CARD__MAX_CLUSTER_ICONS_COUNT,
  WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT,
} from "../../config/ui-settings/left-sidebar-workspace-card.js";
import { stop } from "./focus.js";
import {
  place,
  base,
  otherTabs,
  type GitInfo,
  type PlanRow,
  type Workspace,
} from "../../services/worktrees/worktree-plan.js";
import type { Review, SidebarCardOwner, SidebarTheme } from "./sidebar-projects-types.js";
import {
  SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_ID_PREFIX,
} from "../../config/definitions/ui-ids/sidebar-projects-ids.js";

const SUMMARY_ORDER: Status[] = ["blocked", "working", "done", "idle"];

const OWN_FILLS = new Set(["omp", "droid", "kilo"]);
const AGENT_ICON_OVERRIDES: Record<string, string> = {
  codex: "mods/orca-assets/codex--orca-header.svg",
  omp: "mods/orca-assets/omp.svg",
  gemini: "mods/orca-assets/gemini.png",
  cursor: "mods/orca-assets/cursor.png",
  grok: "mods/orca-assets/grok.png",
  qoder: "mods/orca-assets/qoder.png",
  hermes: "mods/orca-assets/hermes.png",
  "dsh-tui": "mods/orca-assets/dsh.png",
  droid: "mods/orca-assets/droid.svg",
  kilo: "mods/orca-assets/kilo.svg",
  aider: "mods/orca-assets/aider.svg",
};

function workspaceAgentTitle(a: AgentInfo, w: Workspace): string {
  const label = a.title || a.app || a.program?.name || "agent";
  return label === w.name || label === `π: ${w.name}` ? a.app || a.program?.name || "agent" : label;
}

function agentIcon(a: AgentInfo, size: number, t: SidebarTheme): NativeElement | null {
  const p = a.program;
  const app = a.app ?? "";
  const override = Object.hasOwn(AGENT_ICON_OVERRIDES, app) ? AGENT_ICON_OVERRIDES[app] : null;

  if (override === "mono")
    return p?.icon ? svg(p.icon).size(size).flex_none().text_color(t.muted) : null;
  if (override)
    return OWN_FILLS.has(app) || !override.endsWith(".svg")
      ? image(override).w(size).h(size).flex_none()
      : svg(override).size(size).flex_none().text_color(t.muted);
  if (!p?.icon) return null;
  return p.tint
    ? svg(p.icon).size(size).flex_none().text_color(t.muted)
    : image(p.icon).w(size).h(size).flex_none();
}

function workspaceAgentListItem(a: AgentInfo, t: SidebarTheme, w: Workspace): NativeElement {
  const type = agentIcon(a, WORKSPACE_CARD__AGENT_ICON_SIZE_PX, t);
  return h_flex()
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

    .child(agentStateMark(a.status))
    .when(Boolean(type), (el) => (type ? el.child(type) : el))
    .child(div().min_w(0).flex_1().truncate().child(workspaceAgentTitle(a, w)));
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
    .child(agentStateMark(group.state))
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
    .child(
      svg(sharedAsset(`mods/orca-sidebar-projects/chevron-${expanded ? "down" : "right"}.svg`))
        .size(12)
        .flex_none(),
    );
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
  return w.named ? w.name : review?.title || branch || w.name;
}

function cardGeometry(g: GitInfo | null | undefined): {
  surfaceInset: number;
  cardContentIndent: number;
} {
  return getFolderWorkspaceRowGeometry({
    experimentalNewWorktreeCardStyle: false,
    isFolderBackedWorkspaceChild: !g,
    isGrouped: Boolean(g),
    groupDepth: g ? 0 : 1,
    lineageDepth: 0,
  });
}

function activateCard(w: Workspace, g: GitInfo | null | undefined, unopened = false): void {
  if (unopened)
    run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  else run(HERDR__COMMAND_ID.spaceSelect, { id: w.id });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__CENTER_STACK_ID,
    child: LAYOUT__TERMINALS_PAGE_ID,
  });
}

function dropIndicator(owner: SidebarCardOwner, pos: number): NativeElement {
  const fromIndex = owner.pressed ? (owner.rowIndex?.get(owner.pressed) ?? -1) : -1;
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
  owner.pressed = w.id;
  owner.over = w.id;
}

function dragOverCard(owner: SidebarCardOwner, w: Workspace, cx: Context): void {
  const source = spaces().find((s) => s.id === owner.pressed);
  const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
  if (owner.pressed !== null && owner.over !== over) {
    owner.over = over;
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
    owner.pressed = null;
    owner.over = null;
    run("space.rename", { id: w.id });
    owner.notify(cx);
    return;
  }
  const from = owner.pressed;
  const over = owner.over;
  owner.pressed = null;
  owner.over = null;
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
): NativeElement {
  const unread = owner.unread.has(w.id);
  const hot = owner.laneHot === w.id;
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
          if (on === (owner.laneHot === w.id)) return;
          owner.laneHot = on ? w.id : null;
          owner.notify(cx);
        })

        .on_click((_e, cx) => {
          cx.stop_propagation();
          owner.toggleUnread(w.id, cx);
        })
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_mouse_up("left", (_e, cx) => cx.stop_propagation())

        .when(unread, (el) =>
          el.child(
            svg("mods/orca-assets/bell-filled.svg").size(13).flex_none().text_color("#f59e0b"),
          ),
        )
        .when(!unread && hot, (el) =>
          el.child(
            svg("mods/orca-assets/bell--orca-context-menu.svg")
              .size(12)
              .flex_none()
              .text_color(t.muted),
          ),
        )
        .when(!unread && !hot, (el) => el.child(statusMark(dot, 12))),
    );
}

type CardTextData = {
  title: string | undefined;
  metaText: string | null;
  metaMono: boolean;
  others: OtherTab[];
  mine: AgentInfo[];
  agentBlockOf: () => NativeElement;
};

function cardTitleRow(
  { w, g }: PlanRow,
  title: string | undefined,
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
        .max_w(150)
        .truncate()
        .text_size(13)
        .line_height("20px")
        .text_color(t.foreground)
        .when(title === (g?.branch ?? w.branch), (el) => el.tooltip(title ?? ""))
        .child(title ?? ""),
    )
    .when(isPrimary, (el) =>
      el.child(
        div()
          .flex_none()
          .h(16)
          .px(6)
          .rounded(4)
          .border_1()
          .border_color("#f0f0f033")
          .bg("#f0f0f00f")
          .text_size(10)
          .font_medium()
          .line_height("14px")
          .text_color("#f0f0f0b3")
          .child("primary"),
      ),
    )

    .child(div().flex_1());
}

function cardMetadataRow(
  owner: SidebarCardOwner,
  { w, g }: PlanRow,
  t: SidebarTheme,
  { metaText, metaMono }: Pick<CardTextData, "metaText" | "metaMono">,
): NativeElement {
  return h_flex()
    .w_full()
    .min_w(0)
    .items_center()
    .when(Boolean(metaText), (row) =>
      row.child(
        div()
          .min_w(0)
          .truncate()
          .text_size(11)
          .line_height("11px")
          .text_color(t.muted)
          .when(metaMono, (m) => m.font_family("JetBrains Mono"))
          .child(metaText ?? ""),
      ),
    )
    .child(div().flex_1())
    .when(Boolean(owner.reviewOf(g)), (row) =>
      row.child(owner.pullRequestStatusBadge(owner.reviewOf(g) ?? null, t, w.id, g)),
    );
}

function cardText(
  owner: SidebarCardOwner,
  row: PlanRow,
  t: SidebarTheme,
  data: CardTextData,
): NativeElement {
  const { g } = row;
  const { title, metaText, others, mine, agentBlockOf } = data;
  const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;

  return v_flex()
    .flex_1()
    .min_w(0)
    .gap(6)
    .child(cardTitleRow(row, title, t))
    .when(Boolean(metaText) || Boolean(owner.reviewOf(g)), (el) =>
      el.child(cardMetadataRow(owner, row, t, data)),
    )

    .when(mine.length > 0, (el) => el.child(agentBlockOf()))

    .when(others.length > 0 && mine.length === 0, (el) =>
      el.child(
        div().mt(4).px(4).text_size(11).line_height("11px").text_color(t.muted).child(otherLabel),
      ),
    );
}

export function workspaceCard(
  owner: SidebarCardOwner,
  row: PlanRow & { pos: number },
  t: SidebarTheme,
  ps: PaneInfo[],
  mine: AgentInfo[],
): NativeElement {
  const { w, g, also, unopened, pos } = row;
  const group = [w, ...(also ?? []).map((a) => a.w)];
  const on = group.some((s) => s.active);
  const branch = g?.branch ?? w.branch ?? null;

  const text = {
    title: cardTitle(w, branch, owner.reviewOf(g)),
    metaText: g ? null : base(place(w, ps)),
    metaMono: !g,

    others: otherTabs({ w, also }, mine),
    mine,
    agentBlockOf: () => workspaceAgentList(owner, { w, also }, mine, t),
  };

  const { surfaceInset, cardContentIndent } = cardGeometry(g);

  return stop(
    owner,
    t,
    `${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`,
    v_flex()
      .relative()
      .id(`${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`)
      .ml(WORKTREE_CARD__SURFACE_MARGIN_PX + surfaceInset)
      .pr(6)
      .pt(5)
      .pb(6)
      .flex_none()
      .rounded(8)

      .border_1()
      .border_color("#00000000")
      .role("button")
      .accessibility_label(w.name ?? "Workspace")

      .when(on, (el) => el.bg("#3e3e3e").border_color("#f0f0f02e"))

      .when(owner.pressed === w.id && owner.over !== w.id, (el) => el.opacity(0.5))
      .when(owner.pressed !== null && owner.over === w.id && owner.pressed !== w.id, (el) =>
        el.child(dropIndicator(owner, pos ?? 0)),
      )
      .on_mouse_down("left", () => pressCard(owner, w, unopened))
      .on_mouse_move((_e, cx) => dragOverCard(owner, w, cx))
      .on_mouse_up("left", (e, cx) => releaseCard(owner, row, e, cx))
      .on_mouse_down("right", () => owner.menu(w, g))

      .child(
        h_flex()
          .w_full()
          .min_w(0)
          .items_start()
          .gap(2)
          .pl(getFlushWorktreeCardPaddingLeft(cardContentIndent, false))
          .child(workspaceStatusIndicatorColumn(owner, w, t, rolledUpStatus(group)))
          .child(cardText(owner, row, t, text)),
      ),

    { radius: 8, enter: () => activateCard(w, g, unopened) },
  );
}

const SHARED_ASSET_PATHS: Readonly<Record<string, string>> = Object.freeze({
  "mods/orca-sidebar-projects/bell.svg": "mods/orca-assets/bell--orca-context-menu.svg",
  "mods/orca-sidebar-projects/chevron-down.svg": "mods/orca-assets/chevron-down--orca-files.svg",
  "mods/orca-sidebar-projects/chevron-right.svg":
    "mods/orca-assets/chevron-right--orca-agent-settings.svg",
  "mods/orca-sidebar-projects/ellipsis.svg": "mods/orca-assets/ellipsis--orca-pane-header.svg",
  "mods/orca-sidebar-projects/folder-plus.svg":
    "mods/orca-assets/folder-plus--orca-sidebar-projects.svg",
  "mods/orca-sidebar-projects/folder.svg": "mods/orca-assets/folder--orca-sidebar-projects.svg",
  "mods/orca-sidebar-projects/git-branch.svg": "mods/orca-assets/git-branch--orca-header.svg",
  "mods/orca-sidebar-projects/plus.svg": "mods/orca-assets/plus--orca-float-workspace.svg",
  "mods/orca-sidebar-projects/square-pen.svg":
    "mods/orca-assets/square-pen--orca-sidebar-projects.svg",
});
function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}
