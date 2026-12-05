import { Button, h_flex, v_flex } from "gpui-base";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import {
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__X_CONTEXT_MENU_SVG,
} from "../../../config/definitions/product-assets.js";
import {
  SIDEBAR_PROJECTS__DISCOVERED_DISMISS_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_KEEP_HIDDEN_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_SHOW_ID_PREFIX,
  SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX,
} from "../../../config/definitions/ui-ids/sidebar-projects-ids.js";
import {
  WORKSPACE_CARD__DISCOVERED_NOTICE_HEIGHT_PX,
  WORKSPACE_CARD__DISCOVERED_NOTICE_OFFSET_PX,
} from "../../../config/ui-settings/left-sidebar-workspace-card.js";
import type { PlanRow } from "../../../services/worktrees/worktree-plan.js";
import type { SidebarTheme } from "./sidebar-projects-types.js";

type Notice = {
  repo: string;
  rows: readonly PlanRow[];
  expanded: boolean;
  toggle(cx: Context): void;
  keepHidden(cx: Context): void;
  show(cx: Context): void;
};

export function discoveredWorktreesNotice(notice: Notice, t: SidebarTheme): NativeElement {
  const { rows, expanded } = notice;
  const key = encodeURIComponent(notice.repo);
  const label = `Hiding ${rows.length} discovered worktree${rows.length === 1 ? "" : "s"}`;
  return v_flex()
    .ml(WORKSPACE_CARD__DISCOVERED_NOTICE_OFFSET_PX)
    .pr(12)
    .text_color(t.muted)
    .child(
      h_flex()
        .h(WORKSPACE_CARD__DISCOVERED_NOTICE_HEIGHT_PX)
        .items_center()
        .gap(4)
        .child(
          Button.new(`${SIDEBAR_PROJECTS__DISCOVERED_TOGGLE_ID_PREFIX}${key}`)
            .flex_1()
            .min_w(0)
            .flex()
            .items_center()
            .gap(8)
            .px(8)
            .h_full()
            .rounded(6)
            .role("button")
            .accessibility_label(`${expanded ? "Collapse" : "Expand"}: ${label}`)
            .hover((style) => style.bg(t.hover))
            .on_click((_e, cx) => notice.toggle(cx))
            .child(
              svg(
                expanded
                  ? PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG
                  : PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
              )
                .size(12)
                .flex_none(),
            )
            .child(div().truncate().text_size(11).child(label)),
        )
        .child(
          Button.new(`${SIDEBAR_PROJECTS__DISCOVERED_DISMISS_ID_PREFIX}${key}`)
            .size(24)
            .flex_none()
            .flex()
            .items_center()
            .justify_center()
            .rounded(6)
            .role("button")
            .accessibility_label("Keep discovered worktrees hidden")
            .tooltip("Keep hidden · recover from the project menu")
            .hover((style) => style.bg(t.hover))
            .on_click((_e, cx) => notice.keepHidden(cx))
            .child(svg(PRODUCT_ASSET__X_CONTEXT_MENU_SVG).size(12)),
        ),
    )
    .when(expanded, (el) => el.child(discoveredWorktreesPreview(notice, key, t)));
}

function discoveredWorktreesPreview(notice: Notice, key: string, t: SidebarTheme): NativeElement {
  const groups = new Map<string, string[]>();
  for (const { w } of notice.rows) {
    const parent = w.folder?.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";
    const group = groups.get(parent) ?? [];
    group.push(w.name ?? w.folder ?? "");
    groups.set(parent, group);
  }
  return v_flex()
    .ml(16)
    .pl(8)
    .mb(4)
    .border_l_1()
    .border_color(t.border)
    .gap(4)
    .child(
      v_flex()
        .max_h(144)
        .overflow_y_scroll()
        .children(
          [...groups].map(([parent, names]) =>
            v_flex()
              .py(3)
              .text_size(11)
              .child(
                h_flex()
                  .items_center()
                  .gap(4)
                  .text_size(10)
                  .child(div().flex_1().min_w(0).truncate().child(parent))
                  .child(div().flex_none().child(String(names.length))),
              )
              .children(names.map((name) => div().pl(8).min_h(22).truncate().child(name))),
          ),
        ),
    )
    .child(div().text_size(10).child("Change this later from the project menu."))
    .child(
      h_flex()
        .gap(4)
        .child(
          noticeAction(
            Button.new(`${SIDEBAR_PROJECTS__DISCOVERED_KEEP_HIDDEN_ID_PREFIX}${key}`),
            "Keep hidden",
            notice.keepHidden,
            t,
          ),
        )
        .child(
          noticeAction(
            Button.new(`${SIDEBAR_PROJECTS__DISCOVERED_SHOW_ID_PREFIX}${key}`),
            notice.rows.length === 1 ? "Show worktree" : "Show worktrees",
            notice.show,
            t,
          ),
        ),
    );
}

function noticeAction(
  button: NativeElement,
  label: string,
  onActivate: (cx: Context) => void,
  t: SidebarTheme,
): NativeElement {
  return button
    .h(24)
    .px(8)
    .rounded(5)
    .border_1()
    .border_color(t.border)
    .text_size(11)
    .role("button")
    .accessibility_label(label)
    .hover((style) => style.bg(t.hover))
    .on_click((_e, cx) => onActivate(cx))
    .child(label);
}
