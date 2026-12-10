import { OTextarea } from "@/ui/components/input";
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
} from "@/config/ui-settings/source-control-layout";
import {
  SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX,
  SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID,
  SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID,
  SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID,
} from "@/config/definitions/ui-ids/source-control-ids";
import type { Context, NativeElement } from "gpui-kit";
import { type CommitAction } from "@/services/source-control/commit-action";
import type { Palette } from "@/ui/regions/source-control/palette";
import {
  CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH,
  CHANGES__PULL_REQUEST_ASSET_PATH,
} from "@/config/definitions/changes-assets";

import type { ChangesHost } from "@/ui/regions/source-control/changes-host";

export function commitForm(host: ChangesHost, action: CommitAction, cx: Context): NativeElement {
  return (
    <v_flex
      flex_none
      px={SOURCE_CONTROL__COMMIT_FORM_PADDING_X_PX}
      pt={SOURCE_CONTROL__COMMIT_FORM_TOP_PADDING_PX}
      pb={SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX}
    >
      {commitBox(host)}
      {commitActionGroup(host, action)}
      {host.isCommitMenuOpen && commitActionMenuList(host, action)}
    </v_flex>
  );
}

export function commitBox(
  host: ChangesHost,
  {
    messageMinHeightPx = SOURCE_CONTROL__COMMIT_MESSAGE_MIN_HEIGHT_PX,
  }: { messageMinHeightPx?: number } = {},
): NativeElement {
  return (
    <div
      id={SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID}
      min_h={messageMinHeightPx}
      rounded={SOURCE_CONTROL__COMMIT_MESSAGE_BORDER_RADIUS_PX}
      border_1
      border_color={host.isCommitMessageFocused ? $theme.accent : $theme.input}
      bg={$theme.canvas}
      px={SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_X_PX}
      py={SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_Y_PX}
      cursor_text
      on_mouse_down={["left", (_e, eventCx) => eventCx.stop_propagation()]}
    >
      <OTextarea
        model={host.input}
        boxWidthFull
        boxTextSizePx={SOURCE_CONTROL__COMMIT_MESSAGE_TEXT_SIZE_PX}
        boxTextColor={$theme.foreground}
      />
    </div>
  );
}

export function commitActionGroup(host: ChangesHost, action: CommitAction): NativeElement {
  return (
    <h_flex
      mt={SOURCE_CONTROL__COMMIT_ACTIONS_TOP_MARGIN_PX}
      gap={SOURCE_CONTROL__COMMIT_ACTIONS_GAP_PX}
      items_center
    >
      <h_flex
        rounded={SOURCE_CONTROL__COMMIT_ACTIONS_BORDER_RADIUS_PX}
        border_1
        border_color={$theme.border}
        items_stretch
      >
        {commitPrimaryActionButton(host, action)}
        {commitActionsMenuTrigger(host)}
      </h_flex>
      {Boolean(action.reason) && (
        <div text_size={SOURCE_CONTROL__COMMIT_REASON_TEXT_SIZE_PX} text_color={$theme.dim}>
          {action.reason as string}
        </div>
      )}
    </h_flex>
  );
}

export function commitPrimaryActionButton(
  host: ChangesHost,
  action: CommitAction,
  { buttonHeightPx = SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX }: { buttonHeightPx?: number } = {},
): NativeElement {
  return (
    <div
      id={SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID}
      h={buttonHeightPx}
      px={SOURCE_CONTROL__COMMIT_BUTTON_PADDING_X_PX}
      flex
      flex_none
      items_center
      rounded_l={SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX}
      text_size={SOURCE_CONTROL__COMMIT_BUTTON_TEXT_SIZE_PX}
      text_color={action.disabled ? $theme.dim : $theme.foreground}
      cursor_pointer={!action.disabled}
      hover={action.disabled ? undefined : (s) => s.bg($theme.hover)}
      on_click={(_e, eventCx) => {
        if (!action.disabled) host.runPrimary(eventCx);
      }}
    >
      {action.label}
    </div>
  );
}

type MenuTriggerSizes = { buttonHeightPx?: number; triggerWidthPx?: number; iconSizePx?: number };

export function commitActionsMenuTrigger(
  host: ChangesHost,
  {
    buttonHeightPx = SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX,
    triggerWidthPx = SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_WIDTH_PX,
    iconSizePx = SOURCE_CONTROL__COMMIT_ICON_SIZE_PX,
  }: MenuTriggerSizes = {},
): NativeElement {
  return (
    <div
      id={SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID}
      h={buttonHeightPx}
      w={triggerWidthPx}
      flex
      flex_none
      items_center
      justify_center
      rounded_r={SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX}
      border_l={1}
      border_color={$theme.border}
      cursor_pointer
      hover={(s) => s.bg($theme.hover)}
      on_click={(_e, eventCx) => {
        host.isCommitMenuOpen = !host.isCommitMenuOpen;
        eventCx.notify();
      }}
    >
      <svg
        path={CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH}
        size={iconSizePx}
        text_color={$theme.muted}
      />
    </div>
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
      icon: CHANGES__PULL_REQUEST_ASSET_PATH,
    },
    unavailable(
      "push-and-create-pr",
      "Push & Create PR · target unavailable",
      CHANGES__PULL_REQUEST_ASSET_PATH,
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
  action: CommitAction,
  {
    separatorHeightPx = SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_HEIGHT_PX,
  }: { separatorHeightPx?: number } = {},
): NativeElement {
  const canCommit = !action.disabled && action.kind === "commit";
  return (
    <v_flex
      w_full
      mt={SOURCE_CONTROL__COMMIT_ACTION_MENU_TOP_MARGIN_PX}
      p={SOURCE_CONTROL__COMMIT_ACTION_MENU_PADDING_PX}
      gap={SOURCE_CONTROL__COMMIT_ACTION_MENU_GAP_PX}
      rounded={SOURCE_CONTROL__COMMIT_ACTION_MENU_BORDER_RADIUS_PX}
      border_1
      border_color={$theme.border}
      bg={$theme.popover}
    >
      {commitMenuSpecs(host, canCommit).map((spec) =>
        spec === "separator" ? (
          <div
            h={separatorHeightPx}
            my={SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_MARGIN_Y_PX}
            bg={$theme.border}
          />
        ) : (
          actionMenuItem(host, spec)
        ),
      )}
    </v_flex>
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
  { id, label, enabled, onActivate, icon }: ActionMenuItemSpec,
  {
    itemHeightPx = SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_HEIGHT_PX,
    iconSizePx = SOURCE_CONTROL__COMMIT_ICON_SIZE_PX,
  }: { itemHeightPx?: number; iconSizePx?: number } = {},
): NativeElement {
  return (
    <div
      id={`${SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX}${id}`}
      h={itemHeightPx}
      px={SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_PADDING_X_PX}
      flex
      items_center
      gap={SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_GAP_PX}
      rounded={SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_BORDER_RADIUS_PX}
      text_size={SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_TEXT_SIZE_PX}
      text_color={enabled ? $theme.foreground : $theme.dim}
      cursor_pointer={enabled}
      hover={enabled ? (s) => s.bg($theme.hover) : undefined}
      on_click={(_e, eventCx) => {
        if (!enabled) return;
        host.isCommitMenuOpen = false;
        onActivate(eventCx);
      }}
    >
      {Boolean(icon) && (
        <svg
          path={icon as string}
          size={iconSizePx}
          text_color={enabled ? $theme.muted : $theme.dim}
        />
      )}
      {label}
    </div>
  );
}
