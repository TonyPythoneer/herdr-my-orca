import {
  SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__ICON_SIZE_PX,
} from "@/config/ui-settings/source-control-layout";
import type { Context, NativeElement } from "gpui-kit";
import type { InputState } from "gpui-base";
import { SOURCE_CONTROL__CREATE_PR_DIALOG_WIDTH_PX } from "@/config/ui-settings/source-control-dialogs";
import {
  SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID,
} from "@/config/definitions/ui-ids/source-control-ids";
import { DialogButton } from "@/ui/components/dialog-button";
import { themeColor } from "@/ui/runtime/theme-color";
import type { PrSnapshot } from "@/services/source-control/create-pr";
import type { CapturedTarget } from "@/models/source-control/operation-target";
import { dialogShell, windowHandle } from "@/ui/regions/source-control/dialog-shell";
import type { Palette } from "@/ui/regions/source-control/palette";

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
      <div text_size={11} text_color={themeColor(t.muted)}>
        {`${snapshot.name} · ${snapshot.head} → ${snapshot.base}\nHost: ${target.on ?? "local"} · already-pushed branch`}
      </div>,
    )
    .child(prTitleInput(t, title))
    .child(prBodyInput(t, body))
    .child(draftToggle(t, draft))
    .child(createPrButtons(view, t, target, snapshot, fields));
}

function prInput(state: InputState, t: Palette, heightPx: number): NativeElement {
  return (
    <Input
      state={state}
      h={heightPx}
      px={8}
      border_1
      border_color={themeColor(t.input)}
      text_color={themeColor(t.foreground)}
    />
  );
}

function prTitleInput(
  t: Palette,
  state: InputState,
  { heightPx = SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return prInput(state, t, heightPx);
}

function prBodyInput(
  t: Palette,
  state: InputState,
  { heightPx = SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return prInput(state, t, heightPx);
}

function draftToggle(
  t: Palette,
  draft: { value: boolean },
  { iconSizePx = SOURCE_CONTROL__ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      id={SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID}
      role="check_box"
      accessibility_label="Create as draft PR"
      gap={6}
      cursor_pointer
      on_click={(_e, eventCx) => {
        draft.value = !draft.value;
        eventCx.notify();
      }}
    >
      <div
        size={iconSizePx}
        border_1
        border_color={themeColor(t.border)}
        bg={themeColor(draft.value ? t.accent : t.popover)}
      />
      <div text_size={11} text_color={themeColor(t.muted)}>
        Create as draft PR
      </div>
    </h_flex>
  );
}

function createPrButtons(
  view: CreatePrSubmitter,
  t: Palette,
  target: CapturedTarget,
  snapshot: PrSnapshot,
  fields: PrFields,
): NativeElement {
  const { title, body, draft } = fields;
  return (
    <h_flex justify_end gap={8}>
      <DialogButton
        id={SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID}
        label="Cancel"
        t={{ foreground: themeColor(t.foreground) }}
        h={null}
        px={12}
        py={5}
        rounded={null}
        color={themeColor(t.muted)}
        onActivate={() => windowHandle().close_dialog()}
      />
      <DialogButton
        id={SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID}
        label="Create PR"
        t={{ foreground: themeColor(t.foreground) }}
        h={null}
        px={12}
        py={5}
        rounded={4}
        bg={themeColor(t.done)}
        color={themeColor(t.canvas)}
        onActivate={(_e, eventCx) => {
          const text = title.value().trim();
          if (!text) return;
          windowHandle().close_dialog();
          view.submitCreatePr(
            target,
            snapshot,
            { title: text, body: body.value(), draft: draft.value },
            eventCx,
          );
        }}
      />
    </h_flex>
  );
}
