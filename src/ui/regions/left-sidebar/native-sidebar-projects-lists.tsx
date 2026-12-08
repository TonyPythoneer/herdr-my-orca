import {
  PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
  PRODUCT_ASSET__TRASH_SVG,
} from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { LAYOUT__MAIN_CONTENT_ID, LAYOUT__TERMINAL_PAGE_ID } from "@/config/definitions/layout-ids";
import { AGENT_STATUS, AGENT_STATUS_RANK } from "@/config/definitions/agent-status";
import {
  SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX,
  SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID,
  SIDEBAR_PROJECTS__WORKSPACE_LIST_ID,
} from "@/config/definitions/ui-ids/sidebar-projects-ids";
import { WORKSPACE_CARD__LIST_HORIZONTAL_PADDING_PX } from "@/config/ui-settings/left-sidebar-workspace-card";
import { SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA } from "@/config/ui-settings/sidebar-projects-layout";
import { run } from "@/apis/native/herdr/core-routing";
import { agentsByRow, type PlanRow } from "@/services/worktrees/worktree-plan";
import {
  removeUserProject,
  type ProjectRuntimeSnapshot,
  type UserProject,
} from "@/stores/workspace/project-catalog";
import { workspaceOptions } from "@/stores/workspace/persistence";
import { fadeColor } from "@/ui/runtime/theme-color";
import type { Context, NativeElement } from "gpui-kit";
import { v_flex, Scrollbar } from "gpui-base";
import type Spaces from "@/ui/regions/left-sidebar/native-sidebar-projects";
import type { SidebarTheme } from "@/ui/regions/left-sidebar/sidebar-projects-types";

export function activityList(
  owner: Spaces,
  t: SidebarTheme,
  rows: PlanRow[],
  runtime: ProjectRuntimeSnapshot = owner.projectRuntime(),
): NativeElement {
  const isActive = ({ w }: PlanRow) =>
    owner.unread.has(w.id) || Boolean(w.status && w.status !== AGENT_STATUS.idle);
  const active = rows
    .filter((row) => !row.unopened && [row, ...(row.also ?? [])].some(isActive))
    .sort(
      (a, b) =>
        (AGENT_STATUS_RANK[b.w.status ?? ""] ?? 0) - (AGENT_STATUS_RANK[a.w.status ?? ""] ?? 0),
    );
  const rowAgents = agentsByRow(active, runtime.agents);
  const ps = runtime.panes;
  return (
    <v_flex size_full min_h={0} overflow_y_scroll bg={t.surface} pr={12}>
      {active.map((row, pos) =>
        owner.card({ ...row, pos, count: 0, activity: true }, t, ps, rowAgents.get(row) ?? []),
      )}
      {active.length === 0 && (
        <div p={12} text_size={11} text_color={t.muted}>
          No workspace activity
        </div>
      )}
    </v_flex>
  );
}

export function workspaceList(
  owner: Spaces,
  t: SidebarTheme,
  cx: Context,
  rows: PlanRow[],
  savedRows: NativeElement[],
): NativeElement {
  return (
    <v_flex size_full min_h={0} bg={t.surface} text_size={13}>
      {workspaceListViewport(owner, t, cx, rows, savedRows)}
    </v_flex>
  );
}

function workspaceListViewport(
  owner: Spaces,
  t: SidebarTheme,
  cx: Context,
  rows: PlanRow[],
  savedRows: NativeElement[],
): NativeElement {
  return (
    <div w_full flex_1 min_h={0} relative>
      <v_flex
        id={SIDEBAR_PROJECTS__WORKSPACE_LIST_ID}
        absolute
        inset_0
        overflow_y_scroll
        on_mouse_up={[
          "left",
          (_e, upCx) => {
            owner.pressedWorkspaceId = owner.dropTargetWorkspaceId = null;
            owner.notify(upCx);
          },
        ]}
        on_hover={(on, hoverCx) => {
          if (owner.listHover !== on) {
            owner.listHover = on;
            owner.notify(hoverCx);
          }
          if (on || owner.pressedWorkspaceId === null) return;
          owner.pressedWorkspaceId = owner.dropTargetWorkspaceId = null;
          owner.notify(hoverCx);
        }}
      >
        {workspaceListContent(owner, t, cx, rows, savedRows)}
      </v_flex>
      {Scrollbar.vertical(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID)
        .mode(owner.listHover ? "always" : "hover")
        .absolute()
        .inset_0()}
    </div>
  );
}

function workspaceListContent(
  owner: Spaces,
  t: SidebarTheme,
  cx: Context,
  rows: PlanRow[],
  savedRows: NativeElement[],
): NativeElement {
  return v_flex()
    .id(SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID)
    .w_full()
    .flex_none()
    .px(WORKSPACE_CARD__LIST_HORIZONTAL_PADDING_PX)
    .pb(8)
    .when(!owner.loaded || owner.refreshingAll, (el) => el.child(workspaceLoadingRow(owner, t)))
    .when(owner.loaded && rows.length === 0 && savedRows.length === 0, (el) =>
      el.child(workspaceEmptyState(t)),
    )
    .when(workspaceOptions().groupBy !== "repo", (el) =>
      el.children(
        (owner.plan?.groups ?? []).flatMap((group) => owner.discoveredNotice(group.key, t)),
      ),
    )
    .children(rows.length ? owner.grouped(t, cx, rows) : [])
    .when(savedRows.length > 0, (el) => el.child(savedProjectsSection(savedRows)));
}

function workspaceLoadingRow(
  owner: Spaces,
  t: SidebarTheme,
  { spinnerSizePx = 16 }: { spinnerSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex flex_none mx={12} mb={8} gap={8} items_center text_size={12} text_color={t.muted}>
      <svg path={PRODUCT_ASSET__LOADER_CIRCLE_SVG} size={spinnerSizePx} flex_none spin={1000} />
      <div>{owner.loaded ? "Refreshing workspaces…" : "Loading workspaces…"}</div>
    </h_flex>
  );
}

function workspaceEmptyState(t: SidebarTheme): NativeElement {
  return (
    <div
      flex
      flex_col
      items_center
      gap={8}
      px={16}
      py={24}
      w_full
      text_size={11}
      text_center
      text_color={t.muted}
    >
      No workspaces found
    </div>
  );
}

function savedProjectsSection(rows: NativeElement[]): NativeElement {
  return v_flex()
    .flex_none()
    .w_full()
    .mt(8)
    .gap(4)
    .child(
      <div text_size={11} text_color="#6a6a6a">
        Saved Projects
      </div>,
    )
    .children(rows);
}

type SavedRowSizes = { rowHeightPx?: number; iconSizePx?: number };

export function savedProjectRow(
  owner: Spaces,
  { folder, machine }: UserProject,
  t: SidebarTheme,
  { rowHeightPx = 24, iconSizePx = 14 }: SavedRowSizes = {},
): NativeElement {
  const basename = folder.split(/[\\/]/).filter(Boolean).at(-1) || folder;
  const label = machine ? `${basename} (${machine})` : basename;
  const id = machine ? encodeURIComponent(JSON.stringify([machine, folder])) : folder;
  const missing = machine === null && owner.missingFolders.has(folder);

  return (
    <div
      id={`${SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX}${id}`}
      h={rowHeightPx}
      w_full
      flex
      items_center
      gap={6}
      px={8}
      rounded={4}
      text_color={missing ? t.dim : t.muted}
      hover={(s) => s.bg(t.hover).text_color(missing ? t.dim : t.foreground)}
      cursor_pointer
      role="button"
      accessibility_label={
        missing ? `Saved project ${label} (folder missing)` : `Open saved project ${label}`
      }
      on_click={(_e, clickCx) => {
        clickCx.spawn(async () => {
          run(HERDR__COMMAND_ID.spaceNew, machine ? { folder, machine } : { folder });
          run(HERDR__COMMAND_ID.layoutSelect, {
            stack: LAYOUT__MAIN_CONTENT_ID,
            child: LAYOUT__TERMINAL_PAGE_ID,
          });
        });
      }}
    >
      <svg path={PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG} size={iconSizePx} flex_none />
      <div flex_1 truncate text_size={13}>
        {label}
      </div>
      {missing && (
        <div flex_none text_size={11} text_color={t.dim}>
          missing
        </div>
      )}
      {savedProjectRemoveControl(owner, { folder, machine }, { label, id, t })}
    </div>
  );
}

function savedProjectRemoveControl(
  owner: Spaces,
  { folder, machine }: UserProject,
  {
    label,
    id,
    t,
    buttonSizePx = 20,
    iconSizePx = 10,
  }: { label: string; id: string; t: SidebarTheme; buttonSizePx?: number; iconSizePx?: number },
): NativeElement {
  return (
    <div
      id={`${SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX}${id}`}
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={4}
      text_color={t.dim}
      hover={(style) =>
        style.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground)
      }
      cursor_pointer
      role="button"
      accessibility_label={`Remove saved project ${label}`}
      on_click={(_event, clickCx) => {
        clickCx.stop_propagation();
        removeUserProject(folder, machine);
        owner.notify(clickCx);
      }}
    >
      <svg path={PRODUCT_ASSET__TRASH_SVG} size={iconSizePx} />
    </div>
  );
}
