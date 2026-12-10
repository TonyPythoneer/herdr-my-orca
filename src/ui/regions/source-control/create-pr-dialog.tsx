import {
  SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX,
  SOURCE_CONTROL__ICON_SIZE_PX,
} from "@/config/ui-settings/source-control-layout";
import type { Context, NativeElement } from "gpui-kit";
import type { Model } from "@/ui/runtime/model";
import { OInput } from "@/ui/components/input";
import { SOURCE_CONTROL__CREATE_PR_DIALOG_WIDTH_PX } from "@/config/ui-settings/source-control-dialogs";
import {
  SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID,
  SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID,
} from "@/config/definitions/ui-ids/source-control-ids";
import { OButton } from "@/ui/components/button";
import { defineForm, type Form } from "@/ui/runtime/form";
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

export type PrState = { title: string; body: string; draft: boolean };

export type PrForm = Form<PrState>;

export function createPrFields(
  initialTitle: string,
  onSubmit: (fields: PrState, cx: Context) => void,
): PrForm {
  return defineForm<PrState>({
    state: { title: initialTitle, body: "", draft: false },
    validate: (state) =>
      state.title.trim() ? [] : [{ name: "title", message: "Title is required" }],
    onSubmit: (state, cx) => {
      windowHandle().close_dialog();
      onSubmit({ title: state.title.trim(), body: state.body, draft: state.draft }, cx);
    },
  });
}

export function createPrDialog(
  view: CreatePrSubmitter,
  t: Palette,
  target: CapturedTarget,
  snapshot: PrSnapshot,
  form: PrForm,
): NativeElement {
  return dialogShell(t, SOURCE_CONTROL__CREATE_PR_DIALOG_WIDTH_PX, "Create Pull Request", [
    <div text_size={11} text_color={t.muted}>
      {`${snapshot.name} · ${snapshot.head} → ${snapshot.base}\nHost: ${target.on ?? "local"} · already-pushed branch`}
    </div>,
    prTitleInput(t, form.model("title", { placeholder: "Title" })),
    prBodyInput(t, form.model("body", { placeholder: "Description (optional)" })),
    draftToggle(t, form),
    createPrButtons(view, t, target, snapshot, form),
  ]);
}

function prInput(state: Model, t: Palette, heightPx: number): NativeElement {
  return (
    <OInput
      model={state}
      boxHeightPx={heightPx}
      boxPaddingXPx={8}
      boxBorderColor={t.input}
      boxTextColor={t.foreground}
    />
  );
}

function prTitleInput(
  t: Palette,
  state: Model,
  { heightPx = SOURCE_CONTROL__CREATE_PR_TITLE_INPUT_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return prInput(state, t, heightPx);
}

function prBodyInput(
  t: Palette,
  state: Model,
  { heightPx = SOURCE_CONTROL__CREATE_PR_BODY_INPUT_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  return prInput(state, t, heightPx);
}

function draftToggle(
  t: Palette,
  form: PrForm,
  { iconSizePx = SOURCE_CONTROL__ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const draft = form.state().draft;
  return (
    <h_flex
      id={SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID}
      role="check_box"
      accessibility_label="Create as draft PR"
      gap={6}
      cursor_pointer
      on_click={(_e, eventCx) => {
        form.set("draft", !form.state().draft);
        eventCx.notify();
      }}
    >
      <div size={iconSizePx} border_1 border_color={t.border} bg={draft ? t.accent : t.popover} />
      <div text_size={11} text_color={t.muted}>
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
  form: PrForm,
): NativeElement {
  return (
    <h_flex justify_end gap={8}>
      <OButton
        shape="dialog"
        id={SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID}
        label="Cancel"
        boxHeightPx={null}
        boxPaddingXPx={12}
        boxPaddingYPx={5}
        boxRadiusPx={null}
        boxColor={t.muted}
        onClick={() => windowHandle().close_dialog()}
      />
      <OButton
        shape="dialog"
        id={SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID}
        label="Create PR"
        boxHeightPx={null}
        boxPaddingXPx={12}
        boxPaddingYPx={5}
        boxRadiusPx={4}
        boxBackground={t.done}
        boxColor={t.canvas}
        onClick={(_e, eventCx) => {
          void form.submit(eventCx);
        }}
      />
    </h_flex>
  );
}
