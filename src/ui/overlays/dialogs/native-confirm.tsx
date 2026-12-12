import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  type AsyncContext,
  type Color,
  type Context,
  type Element,
  type FocusHandle,
  type KeyEvent,
} from "gpui-kit";
import { props, closeOverlay } from "herdr";
import { sharedStateByKey } from "@/stores/shared-state";
import { run } from "@/apis/native/herdr/core-routing";
import { OButton } from "@/ui/components/button";
import { readTheme as readHostTheme } from "@/ui/runtime/theme-color";
import { CONFIRM_DIALOG__DESCRIPTION_ID } from "@/config/definitions/ui-ids/confirm-dialog-ids";
import {
  CONFIRM_DIALOG__RADIUS_PX,
  CONFIRM_DIALOG__HEADER_TITLE_TEXT_SIZE_PX,
  CONFIRM_DIALOG__HINT_TEXT_SIZE_PX,
  CONFIRM_DIALOG__BUTTON_HEIGHT_PX,
  CONFIRM_DIALOG__BUTTON_PADDING_X_PX,
  CONFIRM_DIALOG__BUTTON_HOVER_OPACITY,
  CONFIRM_DIALOG__ACTIONS_GAP_PX,
  CONFIRM_DIALOG__ACTIONS_TEXT_SIZE_PX,
  CONFIRM_DIALOG__ROOT_PADDING_PX,
  CONFIRM_DIALOG__ROOT_GAP_PX,
  CONFIRM_DIALOG__ROOT_TEXT_SIZE_PX,
} from "@/config/ui-settings/confirm-dialog-layout";

type ConfirmProps = {
  overlay: string;
  command: { name: string; args?: Record<string, unknown> };
  confirmShared?: { stateKey: string; value: unknown };
  title?: string;
  detail?: string;
};

type ConfirmTheme = {
  input: Color;
  raised: Color;
  foreground: Color;
  solid: Color;
  solid_foreground: Color;
  popover: Color;
  dim: Color;
  muted: Color;
};

type ButtonStyle = { border: Color; bg: Color; fg: Color };

const ROOT_ID = "confirm";
const CANCEL_ID = "no";
const CONFIRM_ID = "yes";
const DEFAULT_TITLE = "Are you sure?";
const CANCEL_LABEL = "Cancel";
const CONFIRM_LABEL = "Confirm";
const ESCAPE_HINT = "Esc";

const readConfirm = (): ConfirmProps => props();
const readDialog = (): Partial<ConfirmProps> => props() ?? {};
const dismiss = (): void => {
  closeOverlay(readConfirm().overlay);
};

function readTheme(): ConfirmTheme {
  const t = readHostTheme();
  return {
    input: t.input,
    raised: t.raised,
    foreground: t.foreground,
    solid: t.solid,
    solid_foreground: t.solid_foreground,
    popover: t.popover,
    dim: t.dim,
    muted: t.muted,
  };
}

function dialogHeader(t: ConfirmTheme, title: string): Element {
  return (
    <h_flex items_center>
      <div
        flex_1
        text_size={CONFIRM_DIALOG__HEADER_TITLE_TEXT_SIZE_PX}
        font_semibold
        text_color={t.foreground}
      >
        {title}
      </div>
      <div text_size={CONFIRM_DIALOG__HINT_TEXT_SIZE_PX} text_color={t.dim}>
        {ESCAPE_HINT}
      </div>
    </h_flex>
  );
}

function dialogDescription(t: ConfirmTheme, detail: string): Element {
  return (
    <div
      id={CONFIRM_DIALOG__DESCRIPTION_ID}
      flex_1
      min_h={0}
      overflow_y_scrollbar
      text_color={t.muted}
    >
      {detail}
    </div>
  );
}

export function confirmButton(
  id: string,
  label: string,
  style: ButtonStyle,
  onActivate: () => void,
): Element {
  return (
    <OButton
      shape="dialog"
      id={id}
      label={label}
      boxHeightPx={CONFIRM_DIALOG__BUTTON_HEIGHT_PX}
      boxPaddingXPx={CONFIRM_DIALOG__BUTTON_PADDING_X_PX}
      boxRadiusPx={CONFIRM_DIALOG__RADIUS_PX}
      boxFontSizePx={CONFIRM_DIALOG__ACTIONS_TEXT_SIZE_PX}
      boxBorderColor={style.border}
      boxBackground={style.bg}
      boxColor={style.fg}
      boxHoverOpacity={CONFIRM_DIALOG__BUTTON_HOVER_OPACITY}
      onClick={onActivate}
    />
  );
}

function dialogActions(t: ConfirmTheme, onCancel: () => void, onConfirm: () => void): Element {
  return (
    <h_flex
      justify_end
      gap={CONFIRM_DIALOG__ACTIONS_GAP_PX}
      text_size={CONFIRM_DIALOG__ACTIONS_TEXT_SIZE_PX}
    >
      {confirmButton(
        CANCEL_ID,
        CANCEL_LABEL,
        { border: t.input, bg: t.raised, fg: t.foreground },
        onCancel,
      )}
      {confirmButton(
        CONFIRM_ID,
        CONFIRM_LABEL,
        { border: t.solid, bg: t.solid, fg: t.solid_foreground },
        onConfirm,
      )}
    </h_flex>
  );
}

export default class Confirm {
  handle!: FocusHandle;

  init(_props: unknown, cx: AsyncContext): void {
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  yes(): void {
    const p = readConfirm();
    if (p.confirmShared) sharedStateByKey(p.confirmShared.stateKey)?.set(p.confirmShared.value);
    closeOverlay(p.overlay);
    run(p.command.name, p.command.args ?? {});
  }

  render(_cx: Context): Element {
    const t = readTheme();
    const p = readDialog();
    return (
      <v_flex
        id={ROOT_ID}
        track_focus={this.handle}
        on_key_down={(e: KeyEvent, cx: Context) => {
          if (e.key === KEYBOARD__ENTER_KEY) this.yes();
          else if (e.key === KEYBOARD__ESCAPE_KEY) dismiss();
          else return;
          cx.stop_propagation();
        }}
        size_full
        min_h={0}
        p={CONFIRM_DIALOG__ROOT_PADDING_PX}
        gap={CONFIRM_DIALOG__ROOT_GAP_PX}
        rounded={CONFIRM_DIALOG__RADIUS_PX}
        bg={t.popover}
        text_size={CONFIRM_DIALOG__ROOT_TEXT_SIZE_PX}
      >
        {dialogHeader(t, p.title ?? DEFAULT_TITLE)}
        {dialogDescription(t, p.detail ?? "")}
        {dialogActions(t, dismiss, () => this.yes())}
      </v_flex>
    );
  }
}
