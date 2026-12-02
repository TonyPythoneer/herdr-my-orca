import {
  SOURCE_CONTROL__COMMIT_ACTION_MENU_BORDER_RADIUS_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_GAP_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_BORDER_RADIUS_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_GAP_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_HEIGHT_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_TEXT_SIZE_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_PADDING_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_HEIGHT_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_MARGIN_Y_PX,
  SOURCE_CONTROL__COMMIT_ACTION_MENU_TOP_MARGIN_PX,
  SOURCE_CONTROL__COMMIT_ACTIONS_BORDER_RADIUS_PX,
  SOURCE_CONTROL__COMMIT_ACTIONS_GAP_PX,
  SOURCE_CONTROL__COMMIT_ACTIONS_TOP_MARGIN_PX,
  SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_WIDTH_PX,
  SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX,
  SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX,
  SOURCE_CONTROL__COMMIT_BUTTON_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_BUTTON_TEXT_SIZE_PX,
  SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX,
  SOURCE_CONTROL__COMMIT_FORM_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_FORM_TOP_PADDING_PX,
  SOURCE_CONTROL__COMMIT_ICON_SIZE_PX,
  SOURCE_CONTROL__COMMIT_MESSAGE_BORDER_RADIUS_PX,
  SOURCE_CONTROL__COMMIT_MESSAGE_MIN_HEIGHT_PX,
  SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_Y_PX,
  SOURCE_CONTROL__COMMIT_MESSAGE_TEXT_SIZE_PX,
  SOURCE_CONTROL__COMMIT_REASON_TEXT_SIZE_PX,
} from "../../../config/ui-settings/source-control-layout.js";
import {
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX,
  SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID,
  SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID,
  SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID,
} from "../../../config/definitions/ui-ids/source-control-ids.js";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex, Textarea } from "gpui-base";
import { type CommitAction } from "../../../services/source-control/commit-action.js";
import type { Palette } from "./palette.js";
import {
  ORCA_CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH,
  ORCA_CHANGES__PULL_REQUEST_ASSET_PATH,
} from "../../../config/definitions/changes-assets.js";
import { themeColor } from "../../extensions/theme-color.js";

import type { ChangesHost } from "./changes-host.js";

export function commitForm(
  host: ChangesHost,
  t: Palette,
  action: CommitAction,
  cx: Context,
): NativeElement {
  return v_flex()
    .flex_none()
    .px(SOURCE_CONTROL__COMMIT_FORM_PADDING_X_PX)
    .pt(SOURCE_CONTROL__COMMIT_FORM_TOP_PADDING_PX)
    .pb(SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX)
    .child(commitBox(host, t))
    .child(commitActionGroup(host, t, action))
    .when(host.isCommitMenuOpen, (e) => e.child(commitActionMenuList(host, t, action)));
}

export function commitBox(host: ChangesHost, t: Palette): NativeElement {
  return div()
    .id(SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID)
    .min_h(SOURCE_CONTROL__COMMIT_MESSAGE_MIN_HEIGHT_PX)
    .rounded(SOURCE_CONTROL__COMMIT_MESSAGE_BORDER_RADIUS_PX)
    .border_1()
    .border_color(themeColor(host.isCommitMessageFocused ? t.accent : t.input))
    .bg(themeColor(t.canvas))
    .px(SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_X_PX)
    .py(SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_Y_PX)
    .cursor_text()
    .on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation())
    .child(
      Textarea.new(host.input)
        .w_full()
        .text_size(SOURCE_CONTROL__COMMIT_MESSAGE_TEXT_SIZE_PX)
        .text_color(themeColor(t.foreground)),
    );
}

export function commitActionGroup(
  host: ChangesHost,
  t: Palette,
  action: CommitAction,
): NativeElement {
  return h_flex()
    .mt(SOURCE_CONTROL__COMMIT_ACTIONS_TOP_MARGIN_PX)
    .gap(SOURCE_CONTROL__COMMIT_ACTIONS_GAP_PX)
    .items_center()
    .child(
      h_flex()
        .rounded(SOURCE_CONTROL__COMMIT_ACTIONS_BORDER_RADIUS_PX)
        .border_1()
        .border_color(themeColor(t.border))
        .items_stretch()
        .child(commitPrimaryActionButton(host, t, action))
        .child(commitActionsMenuTrigger(host, t)),
    )
    .when(Boolean(action.reason), (e) =>
      e.child(
        div()
          .text_size(SOURCE_CONTROL__COMMIT_REASON_TEXT_SIZE_PX)
          .text_color(themeColor(t.dim))
          .child(action.reason as string),
      ),
    );
}

export function commitPrimaryActionButton(
  host: ChangesHost,
  t: Palette,
  action: CommitAction,
): NativeElement {
  return div()
    .id(SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID)
    .h(SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX)
    .px(SOURCE_CONTROL__COMMIT_BUTTON_PADDING_X_PX)
    .flex()
    .flex_none()
    .items_center()
    .rounded_l(SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX)
    .text_size(SOURCE_CONTROL__COMMIT_BUTTON_TEXT_SIZE_PX)
    .text_color(themeColor(action.disabled ? t.dim : t.foreground))
    .when(!action.disabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover))))
    .on_click((_e, eventCx) => {
      if (!action.disabled) host.runPrimary(eventCx);
    })
    .child(action.label);
}

export function commitActionsMenuTrigger(host: ChangesHost, t: Palette): NativeElement {
  return div()
    .id(SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID)
    .h(SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX)
    .w(SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_WIDTH_PX)
    .flex()
    .flex_none()
    .items_center()
    .justify_center()
    .rounded_r(SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX)
    .border_l(1)
    .border_color(themeColor(t.border))
    .cursor_pointer()
    .hover((s) => s.bg(themeColor(t.hover)))
    .on_click((_e, eventCx) => {
      host.isCommitMenuOpen = !host.isCommitMenuOpen;
      eventCx.notify();
    })
    .child(
      svg(ORCA_CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH)
        .size(SOURCE_CONTROL__COMMIT_ICON_SIZE_PX)
        .text_color(themeColor(t.muted)),
    );
}

function commitMenuSpecs(
  host: ChangesHost,
  canCommit: boolean,
): (ActionMenuItemSpec | "separator")[] {
  const unavailable = (id: string, label: string, icon?: string): ActionMenuItemSpec => ({
    id,
    label,
    enabled: false,
    onActivate: () => {},
    icon,
  });
  const online = Boolean(host.root);
  return [
    { id: "commit", label: "Commit", enabled: canCommit, onActivate: (cx) => host.runPrimary(cx) },
    unavailable("commit-and-push", "Commit & Push · destination binding unavailable"),
    "separator",
    unavailable("push", "Push · destination binding unavailable"),
    unavailable("force-push", "Force Push · destination binding unavailable"),
    {
      id: "create-pr",
      label: "Create PR…",
      enabled: online,
      onActivate: (cx) => host.openCreatePrDialog(cx),
      icon: ORCA_CHANGES__PULL_REQUEST_ASSET_PATH,
    },
    unavailable(
      "push-and-create-pr",
      "Push & Create PR · target unavailable",
      ORCA_CHANGES__PULL_REQUEST_ASSET_PATH,
    ),
    { id: "pull", label: "Pull", enabled: online, onActivate: (cx) => host.runPull(cx) },
    unavailable("sync", "Sync · target unavailable"),
    unavailable("rebase", "Rebase · base unavailable"),
    { id: "fetch", label: "Fetch", enabled: online, onActivate: (cx) => host.runFetch(cx) },
    unavailable("publish", "Publish · target unavailable"),
  ];
}

export function commitActionMenuList(
  host: ChangesHost,
  t: Palette,
  action: CommitAction,
): NativeElement {
  const canCommit = !action.disabled && action.kind === "commit";
  const list = v_flex()
    .w_full()
    .mt(SOURCE_CONTROL__COMMIT_ACTION_MENU_TOP_MARGIN_PX)
    .p(SOURCE_CONTROL__COMMIT_ACTION_MENU_PADDING_PX)
    .gap(SOURCE_CONTROL__COMMIT_ACTION_MENU_GAP_PX)
    .rounded(SOURCE_CONTROL__COMMIT_ACTION_MENU_BORDER_RADIUS_PX)
    .border_1()
    .border_color(themeColor(t.border))
    .bg(themeColor(t.popover));
  return commitMenuSpecs(host, canCommit).reduce(
    (menu, spec) =>
      menu.child(
        spec === "separator"
          ? div()
              .h(SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_HEIGHT_PX)
              .my(SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_MARGIN_Y_PX)
              .bg(themeColor(t.border))
          : actionMenuItem(host, t, spec),
      ),
    list,
  );
}

export type ActionMenuItemSpec = {
  id: string;
  label: string;
  enabled: boolean;
  onActivate: (eventCx: Context) => void;
  icon?: string;
};

export function actionMenuItem(
  host: ChangesHost,
  t: Palette,
  { id, label, enabled, onActivate, icon }: ActionMenuItemSpec,
): NativeElement {
  return div()
    .id(`${SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX}${id}`)
    .h(SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_HEIGHT_PX)
    .px(SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_PADDING_X_PX)
    .flex()
    .items_center()
    .gap(SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_GAP_PX)
    .rounded(SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_BORDER_RADIUS_PX)
    .text_size(SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_TEXT_SIZE_PX)
    .text_color(themeColor(enabled ? t.foreground : t.dim))
    .when(enabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover))))
    .on_click((_e, eventCx) => {
      if (!enabled) return;
      host.isCommitMenuOpen = false;
      onActivate(eventCx);
    })
    .when(Boolean(icon), (e) =>
      e.child(
        svg(icon as string)
          .size(SOURCE_CONTROL__COMMIT_ICON_SIZE_PX)
          .text_color(themeColor(enabled ? t.muted : t.dim)),
      ),
    )
    .child(label);
}
