import { type Context, type NativeElement } from "gpui-kit";
import {
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__X_CONTEXT_MENU_SVG,
} from "@/config/definitions/product-assets";
import {
  SIDEBAR_PROJECTS__DISCOVERED_DISMISS_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_KEEP_HIDDEN_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_SHOW_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX,
} from "@/config/definitions/ui-ids/sidebar-projects-ids";
import {
  WORKSPACE_CARD__DISCOVERED_NOTICE_HEIGHT_PX,
  WORKSPACE_CARD__DISCOVERED_NOTICE_OFFSET_PX,
} from "@/config/ui-settings/left-sidebar-workspace-card";
import type { PlanRow } from "@/services/worktrees/worktree-plan";
import type { SidebarTheme } from "@/ui/regions/left-sidebar/sidebar-projects-types";

type Notice = {
  repo: string;
  rows: readonly PlanRow[];
  expanded: boolean;
  toggle(cx: Context): void;
  keepHidden(cx: Context): void;
  show(cx: Context): void;
};

type NoticeSizes = { iconSizePx?: number; dismissButtonSizePx?: number; rowHeightPx?: number };

export function discoveredWorktreesNotice(
  notice: Notice,
  t: SidebarTheme,
  {
    iconSizePx = 12,
    dismissButtonSizePx = 24,
    rowHeightPx = WORKSPACE_CARD__DISCOVERED_NOTICE_HEIGHT_PX,
  }: NoticeSizes = {},
): NativeElement {
  const { rows, expanded } = notice;
  const key = encodeURIComponent(notice.repo);
  const label = `Hiding ${rows.length} discovered worktree${rows.length === 1 ? "" : "s"}`;
  return (
    <v_flex ml={WORKSPACE_CARD__DISCOVERED_NOTICE_OFFSET_PX} pr={12} text_color={t.muted}>
      <h_flex h={rowHeightPx} items_center gap={4}>
        <Button
          id={`${SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX}${key}`}
          flex_1
          min_w={0}
          flex
          items_center
          gap={8}
          px={8}
          h_full
          rounded={6}
          role="button"
          accessibility_label={`${expanded ? "Collapse" : "Expand"}: ${label}`}
          hover={(style) => style.bg(t.hover)}
          on_click={(_e, cx) => notice.toggle(cx)}
        >
          <svg
            path={
              expanded
                ? PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG
                : PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG
            }
            size={iconSizePx}
            flex_none
          />
          <div truncate text_size={11}>
            {label}
          </div>
        </Button>
        {noticeDismissButton(notice, key, t, { dismissButtonSizePx, iconSizePx })}
      </h_flex>
      {expanded && discoveredWorktreesPreview(notice, key, t)}
    </v_flex>
  );
}

function noticeDismissButton(
  notice: Notice,
  key: string,
  t: SidebarTheme,
  {
    dismissButtonSizePx,
    iconSizePx,
  }: Required<Pick<NoticeSizes, "dismissButtonSizePx" | "iconSizePx">>,
): NativeElement {
  return (
    <Button
      id={`${SIDEBAR_PROJECTS__DISCOVERED_DISMISS_ID_PREFIX}${key}`}
      size={dismissButtonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={6}
      role="button"
      accessibility_label="Keep discovered worktrees hidden"
      tooltip="Keep hidden · recover from the project menu"
      hover={(style) => style.bg(t.hover)}
      on_click={(_e, cx) => notice.keepHidden(cx)}
    >
      <svg path={PRODUCT_ASSET__X_CONTEXT_MENU_SVG} size={iconSizePx} />
    </Button>
  );
}

type PreviewSizes = { listMaxHeightPx?: number; nameRowMinHeightPx?: number };

function discoveredWorktreesPreview(
  notice: Notice,
  key: string,
  t: SidebarTheme,
  { listMaxHeightPx = 144, nameRowMinHeightPx = 22 }: PreviewSizes = {},
): NativeElement {
  const groups = new Map<string, string[]>();
  for (const { w } of notice.rows) {
    const parent = w.folder?.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";
    const group = groups.get(parent) ?? [];
    group.push(w.name ?? w.folder ?? "");
    groups.set(parent, group);
  }
  return (
    <v_flex ml={16} pl={8} mb={4} border_l_1 border_color={t.border} gap={4}>
      <v_flex max_h={listMaxHeightPx} overflow_y_scroll>
        {[...groups].map(([parent, names]) => (
          <v_flex py={3} text_size={11}>
            <h_flex items_center gap={4} text_size={10}>
              <div flex_1 min_w={0} truncate>
                {parent}
              </div>
              <div flex_none>{String(names.length)}</div>
            </h_flex>
            {names.map((name) => (
              <div pl={8} min_h={nameRowMinHeightPx} truncate>
                {name}
              </div>
            ))}
          </v_flex>
        ))}
      </v_flex>
      <div text_size={10}>Change this later from the project menu.</div>
      <h_flex gap={4}>
        {noticeAction({
          id: `${SIDEBAR_PROJECTS__DISCOVERED_KEEP_HIDDEN_ID_PREFIX}${key}`,
          label: "Keep hidden",
          onActivate: notice.keepHidden,
          t,
        })}
        {noticeAction({
          id: `${SIDEBAR_PROJECTS__DISCOVERED_SHOW_ID_PREFIX}${key}`,
          label: notice.rows.length === 1 ? "Show worktree" : "Show worktrees",
          onActivate: notice.show,
          t,
        })}
      </h_flex>
    </v_flex>
  );
}

function noticeAction({
  id,
  label,
  onActivate,
  t,
  heightPx = 24,
}: {
  id: string;
  label: string;
  onActivate: (cx: Context) => void;
  t: SidebarTheme;
  heightPx?: number;
}): NativeElement {
  return (
    <Button
      id={id}
      h={heightPx}
      px={8}
      rounded={5}
      border_1
      border_color={t.border}
      text_size={11}
      role="button"
      accessibility_label={label}
      hover={(style) => style.bg(t.hover)}
      on_click={(_e, cx) => onActivate(cx)}
    >
      {label}
    </Button>
  );
}
