import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS,
  PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG,
  PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
} from "@/config/definitions/product-assets";
import { SIDEBAR_PROJECTS__SHARED_ASSET_PATHS } from "@/config/definitions/sidebar-projects-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { LAYOUT__MAIN_CONTENT_ID, LAYOUT__TERMINAL_PAGE_ID } from "@/config/definitions/layout-ids";
import {
  SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX,
  SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX,
} from "@/config/definitions/ui-ids/sidebar-projects-ids";
import {
  WORKSPACE_CARD__PROJECT_HEADER_GAP_PX,
  WORKSPACE_CARD__PROJECT_HEADER_HEIGHT_PX,
  WORKSPACE_CARD__PROJECT_HEADER_LOGO_SIZE_PX,
} from "@/config/ui-settings/left-sidebar-workspace-card";
import { SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA } from "@/config/ui-settings/sidebar-projects-layout";
import { run } from "@/apis/native/herdr/core-routing";
import { getProjectGroupHeaderPaddingLeft } from "@/ui/regions/left-sidebar/indentation";
import { tip, tipIcon } from "@/ui/regions/left-sidebar/tip";
import { stop, within } from "@/ui/regions/left-sidebar/focus";
import { repositoryLogoIcon } from "@/ui/regions/left-sidebar/repository-logo-icon";
import {
  foldKey,
  groupSpaceIds,
  type GitInfo,
  type PlanRow,
  type RowDescriptor,
  type Workspace,
} from "@/services/worktrees/worktree-plan";
import { fadeColor } from "@/ui/runtime/theme-color";
import type { NativeElement } from "gpui-kit";
import { spaces, type PaneInfo } from "herdr";
import type Spaces from "@/ui/regions/left-sidebar/native-sidebar-projects";
import type { SidebarTheme } from "@/ui/regions/left-sidebar/sidebar-projects-types";

type MachineStatus = ReturnType<Spaces["machineStatus"]>;

function sharedAsset(path: string): string {
  return (
    SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

function newSpaceIn(w: Workspace, g: GitInfo | null | undefined): void {
  run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: LAYOUT__TERMINAL_PAGE_ID,
  });
}

export function workspaceHostGroupHeader(
  owner: Spaces,
  item: Extract<RowDescriptor, { kind: "host" }>,
  t: SidebarTheme,
  { headerHeightPx = 30 }: { headerHeightPx?: number } = {},
): NativeElement {
  const m = item.machine;
  const slug = m ?? "local";
  const status = owner.machineStatus(m);
  const folded = owner.folded.has(m);
  const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;

  const head = (
    <h_flex
      id={machineId}
      pt={8}
      h={headerHeightPx}
      flex_none
      pl={8}
      pr={2}
      gap={4}
      items_center
      text_size={12}
      font_medium
      text_color={t.muted}
      role="button"
      accessibility_label={`${folded ? "Expand" : "Collapse"} ${m ?? "This computer"}`}
      on_hover={(on, cx) => {
        if (on) owner.hoveredMachineId = machineId;
        else if (owner.hoveredMachineId === machineId) owner.hoveredMachineId = null;
        owner.notify(cx);
      }}
      on_click={(_e, cx) => {
        folded ? owner.folded.delete(m) : owner.folded.add(m);
        localStorage.setItem("machines.folded", JSON.stringify([...owner.folded]));
        owner.notify(cx);
      }}
    >
      {workspaceHostIcon(m)}
      {workspaceHostDetails(owner, m, status, t, { slug })}
      {workspaceHostCount(item.count, t)}
      {!status.connected && !status.rebuilt && (
        <div flex_none>{owner.workspaceHostState(status.machine)}</div>
      )}
      {status.rebuilt && connectWorkspaceHostButton(owner, m, status.machine, status.repair, { t })}
      {workspaceHostActions(owner, item, status, t)}
    </h_flex>
  );

  return stop(owner, t, machineId, head, { radius: 8 });
}

function workspaceHostIcon(
  m: string | null,
  { iconSizePx = 14 }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <svg
      path={sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}${m ? "server" : "monitor"}.svg`)}
      size={iconSizePx}
      ml={-1}
      flex_none
    />
  );
}

function workspaceHostDetails(
  owner: Spaces,
  m: string | null,
  status: MachineStatus,
  t: SidebarTheme,
  { slug, statusDotSizePx = 6 }: { slug: string; statusDotSizePx?: number },
): NativeElement {
  const { machine, connected } = status;
  return (
    <h_flex flex_1 min_w={0} gap={6} items_center>
      <div min_w={0} truncate>
        {m ?? "This computer"}
      </div>
      {tipIcon(owner, t, {
        id: `machine-state-${slug}`,
        triggerId: `${SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX}${slug}`,
        label: connected
          ? "Connected"
          : owner.workspaceHostState(machine).replace(/^./, (c) => c.toUpperCase()),
        statusIcon: (
          <div size={statusDotSizePx} rounded_full flex_none bg={connected ? t.ansi2 : t.dim} />
        ),
      })}
    </h_flex>
  );
}

function workspaceHostCount(
  count: number,
  t: SidebarTheme,
  { heightPx = 16 }: { heightPx?: number } = {},
): NativeElement {
  return (
    <div
      flex_none
      h={heightPx}
      px={6}
      flex
      items_center
      justify_center
      rounded_full
      border_1
      border_color={t.border}
      bg={t.hover}
      text_size={9}
      line_height="9px"
      text_color={t.muted}
    >
      {String(count)}
    </div>
  );
}

type HostActionSizes = { foldButtonWidthPx?: number; chevronSizePx?: number };

function workspaceHostActions(
  owner: Spaces,
  item: Extract<RowDescriptor, { kind: "host" }>,
  status: MachineStatus,
  t: SidebarTheme,
  { foldButtonWidthPx = 26, chevronSizePx = 12 }: HostActionSizes = {},
): NativeElement {
  const slug = item.machine ?? "local";
  const folded = owner.folded.has(item.machine);
  const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
  return (
    <h_flex flex_none gap={2} items_center>
      {status.connected && newWorkspaceOnHostButton(owner, item.machine, t)}
      {item.count > 0 && (
        <div
          id={`${SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX}${slug}`}
          w={foldButtonWidthPx}
          flex_none
          flex
          items_center
          justify_center
          opacity={owner.hoveredMachineId === machineId ? 1 : 0}
        >
          <svg
            path={sharedAsset(
              `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`,
            )}
            size={chevronSizePx}
            flex_none
          />
        </div>
      )}
    </h_flex>
  );
}

function connectWorkspaceHostButton(
  owner: Spaces,
  m: string | null,
  machine: MachineStatus["machine"],
  repair: MachineStatus["repair"],
  { t, errorMaxWidthPx = 140 }: { t: SidebarTheme; errorMaxWidthPx?: number },
): NativeElement {
  const id = `machine-connect-${m}`;
  const triggerId = `${SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX}${m}`;
  return (
    <h_flex flex_none gap={3} items_center>
      <div max_w={errorMaxWidthPx} truncate>
        {repair?.error || "rebuilt ·"}
      </div>
      {tip({
        hoveredTipId: owner.hoveredTipId,
        t,
        id,
        label: `Connect ${m}`,
        trigger: stop(
          owner,
          t,
          triggerId,
          <div
            id={triggerId}
            text_color={repair?.error ? t.blocked : t.muted}
            hover={(s) => s.text_color(t.foreground)}
            on_hover={owner.glow(id)}
            role="button"
            accessibility_label={`Connect ${m}`}
            on_click={(_e, cx) => {
              cx.stop_propagation();
              owner.reconnect(machine, cx);
            }}
          >
            {repair?.busy ? "Connecting…" : "Connect"}
          </div>,
          { radius: 4 },
        ),
      })}
    </h_flex>
  );
}

type NewHostButtonSizes = { buttonWidthPx?: number; buttonHeightPx?: number; iconSizePx?: number };

function newWorkspaceOnHostButton(
  owner: Spaces,
  m: string | null,
  t: SidebarTheme,
  { buttonWidthPx = 26, buttonHeightPx = 20, iconSizePx = 12 }: NewHostButtonSizes = {},
): NativeElement {
  const id = `machine-add-${m ?? "local"}`;
  const triggerId = `${SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX}${m ?? "local"}`;
  return tip({
    hoveredTipId: owner.hoveredTipId,
    t,
    id,
    label: "New space here",
    trigger: stop(
      owner,
      t,
      triggerId,
      <div
        id={triggerId}
        w={buttonWidthPx}
        h={buttonHeightPx}
        flex_none
        flex
        items_center
        justify_center
        rounded={4}
        text_color={owner.hoveredTipId === id ? t.foreground : t.dim}
        on_hover={owner.glow(id)}
        role="button"
        accessibility_label="New space here"
        on_click={(_e, cx) => {
          cx.stop_propagation();
          run(HERDR__COMMAND_ID.spaceNew, { machine: m ?? "" });
          run(HERDR__COMMAND_ID.layoutSelect, {
            stack: LAYOUT__MAIN_CONTENT_ID,
            child: LAYOUT__TERMINAL_PAGE_ID,
          });
        }}
      >
        <svg path={PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG} size={iconSizePx} />
      </div>,
      { radius: 4 },
    ),
    action:
      (spaces().find((s) => s.active)?.machine ?? null) === m ? HERDR__COMMAND_ID.spaceNew : null,
  });
}

type StatusHeaderSizes = { headerHeightPx?: number; countBadgeHeightPx?: number };

export function workspaceStatusGroupHeader(
  label: string,
  count: number,
  t: SidebarTheme,
  { headerHeightPx = 28, countBadgeHeightPx = 16 }: StatusHeaderSizes = {},
): NativeElement {
  return (
    <h_flex
      h={headerHeightPx}
      pl={8}
      pr={2}
      gap={6}
      items_center
      text_size={12}
      font_semibold
      text_color={t.muted}
    >
      <div>{label}</div>
      <div
        h={countBadgeHeightPx}
        px={6}
        flex
        items_center
        justify_center
        rounded_full
        border_1
        border_color={t.border}
        bg={t.hover}
        text_size={9}
        line_height="9px"
      >
        {String(count)}
      </div>
    </h_flex>
  );
}

export function header(
  owner: Spaces,
  { w, g, count }: PlanRow,
  t: SidebarTheme,
  ps: PaneInfo[],
  { headerHeightPx = WORKSPACE_CARD__PROJECT_HEADER_HEIGHT_PX }: { headerHeightPx?: number } = {},
): NativeElement {
  const key = foldKey({ w, g });
  const folded = owner.foldedRepos.has(key);
  const id = `${SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX}${w.id}`;
  const name = g?.name ?? w.name;

  const groupSpaces = groupSpaceIds(
    (owner.plan?.groups ?? []).find((x) => x.key === key),
    owner.projectRuntime().spaces.flatMap((s) => (typeof s.id === "string" ? [s.id] : [])),
  );
  return stop(
    owner,
    t,
    id,
    <h_flex
      id={id}
      h={headerHeightPx}
      flex_none
      w_full
      pl={getProjectGroupHeaderPaddingLeft(0)}
      pr={8}
      gap={WORKSPACE_CARD__PROJECT_HEADER_GAP_PX}
      items_center
      mt={4}
      role="button"
      accessibility_label={name ?? "Workspace"}
      on_mouse_down={["right", () => owner.openGroupMenu(w, g, groupSpaces)]}
      on_click={(_e, cx) => owner.toggleRepo(key, cx)}
      on_hover={(on, cx) => {
        if (on) owner.hoveredRepo = key;
        else if (owner.hoveredRepo === key) owner.hoveredRepo = null;
        owner.notify(cx);
      }}
    >
      {repositoryLogoIcon(WORKSPACE_CARD__PROJECT_HEADER_LOGO_SIZE_PX, g?.owner, g?.name)}
      <div
        min_w={0}
        flex_1
        truncate
        text_size={13}
        font_semibold
        line_height="16px"
        text_color={t.foreground}
      >
        {name ?? ""}
      </div>
      {headerActions(owner, w, g, { id, key, folded, count, groupSpaces }, t)}
    </h_flex>,
    { radius: 6, enter: () => owner.toggleRepo(key) },
  );
}

function headerActions(
  owner: Spaces,
  w: Workspace,
  g: GitInfo | null | undefined,
  {
    id,
    key,
    folded,
    count = 0,
    groupSpaces,
    edgeOffsetPx = 4,
  }: {
    id: string;
    key: string;
    folded: boolean;
    count?: number;
    groupSpaces: string[];
    edgeOffsetPx?: number;
  },
  t: SidebarTheme,
): NativeElement {
  const visible =
    owner.hoveredRepo === key ||
    owner.menuKey === key ||
    within(owner, [
      id,
      `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`,
      `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`,
      `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`,
    ]);

  return (
    <h_flex
      absolute
      right={edgeOffsetPx}
      top={edgeOffsetPx}
      flex_none
      items_center
      gap={2}
      rounded={6}
      bg={t.surface}
      pl={4}
      opacity={visible ? 1 : 0}
    >
      {count > 0 && workspaceGroupCollapseAction(owner, w, key, folded, { t })}
      {workspaceGroupMenuAction(owner, w, g, { key, groupSpaces }, t)}
      {newWorkspaceAction(owner, w, g, t)}
    </h_flex>
  );
}

type ActionSizes = { buttonSizePx?: number; iconSizePx?: number };

function workspaceGroupCollapseAction(
  owner: Spaces,
  w: Workspace,
  key: string,
  folded: boolean,
  { t, buttonSizePx = 20, iconSizePx = 14 }: ActionSizes & { t: SidebarTheme },
): NativeElement {
  return stop(
    owner,
    t,
    `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`,
    <div
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label={folded ? "Expand group" : "Collapse group"}
      text_color={t.muted}
      hover={(s) =>
        s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground)
      }
      on_click={(_e, cx) => {
        cx.stop_propagation();
        owner.toggleRepo(key, cx);
      }}
    >
      <svg
        path={sharedAsset(
          `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`,
        )}
        size={iconSizePx}
        flex_none
      />
    </div>,
    { radius: 6, enter: () => owner.toggleRepo(key, null) },
  );
}

function workspaceGroupMenuAction(
  owner: Spaces,
  w: Workspace,
  g: GitInfo | null | undefined,
  {
    key,
    groupSpaces,
    buttonSizePx = 20,
    iconSizePx = 14,
  }: { key: string; groupSpaces: string[] } & ActionSizes,
  t: SidebarTheme,
): NativeElement {
  return stop(
    owner,
    t,
    `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`,
    <div
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label="Group menu"
      text_color={t.muted}
      hover={(s) =>
        s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground)
      }
      on_click={(_e, cx) => {
        cx.stop_propagation();
        owner.menuKey = key;
        owner.openGroupMenu(w, g, groupSpaces);
        owner.notify(cx);
      }}
    >
      <svg path={PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG} size={iconSizePx} flex_none />
    </div>,
    {
      radius: 6,
      enter: () => {
        owner.menuKey = key;
        owner.openGroupMenu(w, g, groupSpaces);
      },
    },
  );
}

function newWorkspaceAction(
  owner: Spaces,
  w: Workspace,
  g: GitInfo | null | undefined,
  t: SidebarTheme,
  { buttonSizePx = 20, iconSizePx = 12 }: ActionSizes = {},
): NativeElement {
  return stop(
    owner,
    t,
    `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`,
    <div
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label="New space"
      text_color={t.muted}
      hover={(s) =>
        s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground)
      }
      on_click={(_e, cx) => {
        cx.stop_propagation();
        newSpaceIn(w, g);
      }}
    >
      <svg path={PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG} size={iconSizePx} flex_none />
    </div>,
    {
      radius: 6,
      enter: () => {
        newSpaceIn(w, g);
      },
    },
  );
}
