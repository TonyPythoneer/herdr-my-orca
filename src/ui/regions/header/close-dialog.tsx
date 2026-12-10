import { PRODUCT_ASSET__CHECK_SVG } from "@/config/definitions/product-assets";
import { PANE__COMMAND_ID } from "@/config/definitions/pane-commands";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  HEADER__CLOSE_DIALOG_ID,
  HEADER__CLOSE_TAB_CANCEL_BUTTON_ID,
  HEADER__CLOSE_TAB_CONFIRM_BUTTON_ID,
  HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID,
} from "@/config/definitions/ui-ids/header-ids";
import type { AsyncContext, Context, FocusHandle, ClickEvent } from "gpui-kit";
import { closeOverlay, props, spaces } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import { closePlan } from "@/services/tabs/close-plan";
import { OButton } from "@/ui/components/button";
import type { HeaderTheme } from "@/ui/regions/header/types";
import type { ConfirmClose, HeaderProps } from "@/models/layout";
import { headerTheme } from "@/ui/regions/header/theme";

export type DialogView = {
  dontAskAgain?: boolean;
  handle?: FocusHandle;
};

type DialogCopy = { title: string; desc: string; confirmLabel: string };

function dialogCopy(kind: string, cfg: ConfirmClose): DialogCopy {
  if (kind === "agent")
    return {
      title: "Stop this agent?",
      desc: "Closing this terminal will stop the agent's current work.",
      confirmLabel: "Stop Agent",
    };
  if (kind === "pinned")
    return {
      title: "Close pinned tab?",
      desc: "This tab is pinned. Are you sure you want to close it?",
      confirmLabel: "Close",
    };
  if (kind !== "bulk")
    return {
      title: "Stop running command?",
      desc: "Closing this terminal will stop the command running inside it.",
      confirmLabel: "Stop and Close",
    };
  return { ...bulkCopy(cfg), confirmLabel: "Close tabs" };
}

function bulkCopy(cfg: ConfirmClose): { title: string; desc: string } {
  const title = bulkTitle(cfg.scope);
  const n = (cfg.tabIds ?? []).length;
  return {
    title,
    desc: `${n} ${n === 1 ? "tab" : "tabs"} will be closed. Pinned tabs will stay open.`,
  };
}

function bulkTitle(scope: string | undefined): string {
  if (scope === "others") return "Close other tabs?";
  if (scope === "right") return "Close tabs to the right?";
  if (scope === "left") return "Close tabs to the left?";
  return "Close tabs?";
}

function rememberChoice(kind: string): void {
  try {
    if (kind === "pinned") {
      localStorage.setItem("orca.confirmClosePinnedTab", "false");
    } else if (kind === "agent" || kind === "command") {
      localStorage.setItem("orca.skipCloseTerminalWithRunningProcessConfirm", "true");
    }
  } catch {}
}

function closeTabs(view: DialogView, p: HeaderProps, cfg: ConfirmClose, kind: string): void {
  if (view.dontAskAgain) rememberChoice(kind);
  closeOverlay(p.overlay as string);
  if (cfg.tabId) {
    run(PANE__COMMAND_ID.closeTab, { id: cfg.tabId });
  } else if (cfg.tabIds) {
    for (const [command, args] of closePlan(spaces(), cfg.tabIds)) run(command, args);
  }
}

type CheckboxSizes = { boxSizePx?: number; checkSizePx?: number };

function confirmCheckbox(
  view: DialogView,
  isPinned: boolean,
  { boxSizePx = 16, checkSizePx = 12 }: CheckboxSizes = {},
) {
  const checkboxLabel = isPinned
    ? "Don't ask again for pinned tabs"
    : "Don't ask again for running terminals";
  const checked = Boolean(view.dontAskAgain);
  return (
    <h_flex
      id={HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID}
      role="check_box"
      accessibility_label={checkboxLabel}
      items_center
      gap={8}
      cursor_pointer
      on_click={(_e: ClickEvent, cx: Context) => {
        view.dontAskAgain = !view.dontAskAgain;
        cx.notify();
      }}
    >
      <div
        size={boxSizePx}
        flex_none
        rounded={4}
        border_1
        border_color={checked ? $theme.solid : $theme.input}
        bg={checked ? $theme.solid : "#00000000"}
        flex
        items_center
        justify_center
      >
        {checked ? (
          <svg
            path={PRODUCT_ASSET__CHECK_SVG}
            size={checkSizePx}
            text_color={$theme.solid_foreground}
          />
        ) : null}
      </div>
      <div text_size={12} text_color={$theme.muted}>
        {checkboxLabel}
      </div>
    </h_flex>
  );
}

function dialogFooter(confirmLabel: string, cancel: () => void, confirm: () => void) {
  return (
    <h_flex justify_end gap={8}>
      <OButton
        shape="dialog"
        id={HEADER__CLOSE_TAB_CANCEL_BUTTON_ID}
        label="Cancel"
        boxMedium
        boxBackground={$theme.raised}
        boxColor={$theme.foreground}
        boxBorderColor={$theme.border}
        boxHoverBackground={$theme.hover}
        onClick={() => cancel()}
      />
      <OButton
        shape="dialog"
        id={HEADER__CLOSE_TAB_CONFIRM_BUTTON_ID}
        label={confirmLabel}
        boxMedium
        boxBackground="#dc2626"
        boxColor="#ffffff"
        boxHoverBackground="#b91c1c"
        onClick={() => confirm()}
      />
    </h_flex>
  );
}

function dialogHeader(copy: DialogCopy, cfg: ConfirmClose) {
  return (
    <v_flex gap={4}>
      <div text_size={14} font_semibold text_color={$theme.foreground}>
        {copy.title}
      </div>
      <div text_size={12} text_color={$theme.muted}>
        {copy.desc}
      </div>
      {cfg.detail ? (
        <div text_size={12} text_color={$theme.muted}>
          {cfg.detail as string}
        </div>
      ) : null}
    </v_flex>
  );
}

export function renderCloseDialog(view: DialogView, cx: AsyncContext) {
  const p: HeaderProps = props() ?? {};
  const cfg: ConfirmClose = p.confirmClose ?? {};
  const kind = cfg.kind ?? "command";
  const isAgent = kind === "agent";
  const isPinned = kind === "pinned";
  const isBulk = kind === "bulk";

  if (!view.handle) {
    view.handle = cx.focus_handle();
    view.handle.focus();
  }
  const focusHandle = view.handle;

  const copy = dialogCopy(kind, cfg);
  const confirm = () => closeTabs(view, p, cfg, kind);
  const cancel = () => {
    closeOverlay(p.overlay as string);
  };

  return (
    <v_flex
      id={HEADER__CLOSE_DIALOG_ID}
      track_focus={focusHandle}
      on_key_down={(e, keyCx) => {
        if (e.key === KEYBOARD__ENTER_KEY) {
          keyCx.stop_propagation();
          confirm();
        } else if (e.key === KEYBOARD__ESCAPE_KEY) {
          keyCx.stop_propagation();
          cancel();
        }
      }}
      size_full
      p={24}
      gap={16}
      rounded={8}
      bg={$theme.popover}
      border_1
      border_color={$theme.border}
    >
      {dialogHeader(copy, cfg)}
      {isAgent ? (
        <div text_size={12} text_color={$theme.muted}>
          {
            "This terminal will not resume automatically. Cancel and put the workspace to sleep to resume it later."
          }
        </div>
      ) : null}
      {cfg.tabLabel ? (
        <div truncate text_size={12} font_medium text_color={$theme.foreground}>
          {cfg.tabLabel as string}
        </div>
      ) : null}
      {isBulk ? null : confirmCheckbox(view, isPinned)}
      {dialogFooter(copy.confirmLabel, cancel, confirm)}
    </v_flex>
  );
}
