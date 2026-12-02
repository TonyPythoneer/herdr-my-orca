import {
  SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__ICON_SIZE_PX,
} from "../../../config/ui-settings/source-control-layout.js";
import { div, type Context, type NativeElement } from "gpui-kit";
import { h_flex, Input, type InputState } from "gpui-base";
import { SOURCE_CONTROL__CREATE_PR_DIALOG_WIDTH_PX } from "../../../config/ui-settings/source-control-dialogs.js";
import {
  SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID,
} from "../../../config/definitions/ui-ids/source-control-ids.js";
import { DialogButton } from "../../native/dialog-button.js";
import { themeColor } from "../../extensions/theme-color.js";
import type { PrSnapshot } from "../../../services/source-control/create-pr.js";
import type { CapturedTarget } from "../../../services/source-control/operation-target.js";
import { dialogShell, windowHandle } from "./dialog-shell.js";
import type { Palette } from "./palette.js";

export type CreatePrSubmitter = {
  submitCreatePr(
    target: CapturedTarget,
    snapshot: PrSnapshot,
    fields: { title: string; body: string; draft: boolean },
    cx: Context,
  ): void;
};

export type PrFields = { title: InputState; body: InputState; draft: { value: boolean } };

export function createPrDialog(
  view: CreatePrSubmitter,
  t: Palette,
  target: CapturedTarget,
  snapshot: PrSnapshot,
  fields: PrFields,
): NativeElement {
  const { title, body, draft } = fields;
  return dialogShell(t, SOURCE_CONTROL__CREATE_PR_DIALOG_WIDTH_PX, "Create Pull Request")
    .child(
      div()
        .text_size(11)
        .text_color(themeColor(t.muted))
        .child(
          `${snapshot.name} · ${snapshot.head} → ${snapshot.base}\nHost: ${target.on ?? "local"} · already-pushed branch`,
        ),
    )
    .child(
      Input.new(title)
        .h(SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX)
        .px(8)
        .border_1()
        .border_color(themeColor(t.input))
        .text_color(themeColor(t.foreground)),
    )
    .child(
      Input.new(body)
        .h(SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX)
        .px(8)
        .border_1()
        .border_color(themeColor(t.input))
        .text_color(themeColor(t.foreground)),
    )
    .child(draftToggle(t, draft))
    .child(createPrButtons(view, t, target, snapshot, fields));
}

function draftToggle(t: Palette, draft: { value: boolean }): NativeElement {
  return h_flex()
    .id(SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID)
    .role("check_box")
    .accessibility_label("Create as draft PR")
    .gap(6)
    .cursor_pointer()
    .on_click((_e, eventCx) => {
      draft.value = !draft.value;
      eventCx.notify();
    })
    .child(
      div()
        .size(SOURCE_CONTROL__ICON_SIZE_PX)
        .border_1()
        .border_color(themeColor(t.border))
        .bg(themeColor(draft.value ? t.accent : t.popover)),
    )
    .child(div().text_size(11).text_color(themeColor(t.muted)).child("Create as draft PR"));
}

function createPrButtons(
  view: CreatePrSubmitter,
  t: Palette,
  target: CapturedTarget,
  snapshot: PrSnapshot,
  fields: PrFields,
): NativeElement {
  const { title, body, draft } = fields;
  return h_flex()
    .justify_end()
    .gap(8)
    .child(
      DialogButton(SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID, "Cancel", {
        t: { foreground: themeColor(t.foreground) },
        h: null,
        px: 12,
        py: 5,
        rounded: null,
        color: themeColor(t.muted),
        onActivate: () => windowHandle().close_dialog(),
      }),
    )
    .child(
      DialogButton(SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID, "Create PR", {
        t: { foreground: themeColor(t.foreground) },
        h: null,
        px: 12,
        py: 5,
        rounded: 4,
        bg: themeColor(t.done),
        color: themeColor(t.canvas),
        onActivate: (_e, eventCx) => {
          const text = title.value().trim();
          if (!text) return;
          windowHandle().close_dialog();
          view.submitCreatePr(
            target,
            snapshot,
            { title: text, body: body.value(), draft: draft.value },
            eventCx,
          );
        },
      }),
    );
}
