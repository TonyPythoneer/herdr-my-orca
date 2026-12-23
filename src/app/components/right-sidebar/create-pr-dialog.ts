import type { Context } from "gpui-kit";
import { defineForm, type Form } from "@/app/runtime/form";
import { windowHandle } from "@/app/components/right-sidebar/dialog-shell";

export type PrState = { title: string; body: string; draft: boolean };

export type PrForm = Form<PrState>;

let lastPrForm: PrForm | undefined;

export function createPrFields(
  initialTitle: string,
  onSubmit: (fields: PrState, cx: Context) => void,
): PrForm {
  lastPrForm?.release();
  lastPrForm = defineForm<PrState>({
    state: { title: initialTitle, body: "", draft: false },
    validate: (state) =>
      state.title.trim() ? [] : [{ name: "title", message: "Title is required" }],
    onSubmit: (state, cx) => {
      windowHandle().close_dialog();
      onSubmit({ title: state.title.trim(), body: state.body, draft: state.draft }, cx);
    },
  });
  return lastPrForm;
}
