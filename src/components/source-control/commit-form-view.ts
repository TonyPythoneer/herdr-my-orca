import {
  SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX,
  SOURCE_CONTROL__COMMIT_BUTTON_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX,
  SOURCE_CONTROL__COMMIT_FORM_PADDING_X_PX,
  SOURCE_CONTROL__COMMIT_ICON_SIZE_PX,
} from "../../config/ui-settings/source-control-layout.js";
import {
  SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID,
  SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID,
  SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID,
} from "../../config/definitions/ui-ids/source-control-ids.js";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import { v_flex, h_flex, Textarea } from "gpui-base";
import { type CommitAction } from "../../services/source-control/commit-action.js";
import type { Palette } from "./palette.js";
import { themeColor } from "../../primitives/theme-color.js";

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
    .pt(12)
    .pb(SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX)
    .child(commitBox(host, t))
    .child(commitActionGroup(host, t, action))
    .when(host.isCommitMenuOpen, (e) => e.child(commitActionMenuList(host, t, action)));
}

export function commitBox(host: ChangesHost, t: Palette): NativeElement {
  return div()
    .id(SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID)
    .min_h(56)
    .rounded(6)
    .border_1()
    .border_color(themeColor(host.isCommitMessageFocused ? t.accent : t.input))
    .bg(themeColor(t.canvas))
    .px(8)
    .py(6)
    .cursor_text()
    .on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation())
    .child(Textarea.new(host.input).w_full().text_size(12).text_color(themeColor(t.foreground)));
}

export function commitActionGroup(
  host: ChangesHost,
  t: Palette,
  action: CommitAction,
): NativeElement {
  return h_flex()
    .mt(4)
    .gap(4)
    .items_center()
    .child(
      h_flex()
        .rounded(6)
        .border_1()
        .border_color(themeColor(t.border))
        .items_stretch()
        .child(commitPrimaryActionButton(host, t, action))
        .child(commitActionsMenuTrigger(host, t)),
    )
    .when(Boolean(action.reason), (e) =>
      e.child(
        div()
          .text_size(11)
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
    .rounded_l(5)
    .text_size(11)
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
    .w(22)
    .flex()
    .flex_none()
    .items_center()
    .justify_center()
    .rounded_r(5)
    .border_l(1)
    .border_color(themeColor(t.border))
    .cursor_pointer()
    .hover((s) => s.bg(themeColor(t.hover)))
    .on_click((_e, eventCx) => {
      host.isCommitMenuOpen = !host.isCommitMenuOpen;
      eventCx.notify();
    })
    .child(
      svg("mods/orca-assets/chevron-down--orca-agent-settings.svg")
        .size(SOURCE_CONTROL__COMMIT_ICON_SIZE_PX)
        .text_color(themeColor(t.muted)),
    );
}

const PULL_REQUEST_ICON = "mods/orca-assets/git-pull-request.svg";

function commitMenuSpecs(
  host: ChangesHost,
  canCommit: boolean,
): (ActionMenuItemSpec | "separator")[] {
  const unavailable = (label: string, icon?: string): ActionMenuItemSpec => ({
    label,
    enabled: false,
    onClick: () => {},
    icon,
  });
  const online = Boolean(host.root);
  return [
    { label: "Commit", enabled: canCommit, onClick: (cx) => host.runPrimary(cx) },
    unavailable("Commit & Push · destination binding unavailable"),
    "separator",
    unavailable("Push · destination binding unavailable"),
    unavailable("Force Push · destination binding unavailable"),
    {
      label: "Create PR…",
      enabled: online,
      onClick: (cx) => host.openCreatePrDialog(cx),
      icon: PULL_REQUEST_ICON,
    },
    unavailable("Push & Create PR · target unavailable", PULL_REQUEST_ICON),
    { label: "Pull", enabled: online, onClick: (cx) => host.runPull(cx) },
    unavailable("Sync · target unavailable"),
    unavailable("Rebase · base unavailable"),
    { label: "Fetch", enabled: online, onClick: (cx) => host.runFetch(cx) },
    unavailable("Publish · target unavailable"),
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
    .mt(4)
    .p(4)
    .gap(2)
    .rounded(6)
    .border_1()
    .border_color(themeColor(t.border))
    .bg(themeColor(t.popover));
  return commitMenuSpecs(host, canCommit).reduce(
    (menu, spec) =>
      menu.child(
        spec === "separator"
          ? div().h(1).my(2).bg(themeColor(t.border))
          : actionMenuItem(host, t, spec),
      ),
    list,
  );
}

export type ActionMenuItemSpec = {
  label: string;
  enabled: boolean;
  onClick: (eventCx: Context) => void;
  icon?: string;
};

export function actionMenuItem(
  host: ChangesHost,
  t: Palette,
  { label, enabled, onClick, icon }: ActionMenuItemSpec,
): NativeElement {
  return div()
    .h(26)
    .px(10)
    .flex()
    .items_center()
    .gap(6)
    .rounded(4)
    .text_size(11)
    .text_color(themeColor(enabled ? t.foreground : t.dim))
    .when(enabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover))))
    .on_click((_e, eventCx) => {
      if (!enabled) return;
      host.isCommitMenuOpen = false;
      onClick(eventCx);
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
