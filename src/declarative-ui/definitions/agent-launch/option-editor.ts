import { PRODUCT_ASSET__SAVE_SVG } from "../../../config/definitions/product-assets.js";
import { div, svg, type Color, type Context, type Element } from "gpui-kit";
import { h_flex, v_flex, Textarea, TextareaState } from "gpui-base";
import { settings } from "herdr";
import { IconButton, type IconButtonTheme } from "../../extensions/icon-button.js";
import { AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX } from "../../../config/definitions/ui-ids/agent-launch-options-ids.js";
import { AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX } from "../../../config/definitions/ui-ids/agent-settings-ids.js";
import type { AgentSpec } from "../../../services/agent-launch/agent-launch.js";
import { dangerColor, type ThemeTokens } from "./theme-tokens.js";

export type EditorState = {
  input: TextareaState;
  dirty: boolean;
  error: { message: string; line: number } | null;
};

export type OptionEditorOwner = {
  spec: AgentSpec;
  editors: Record<string, EditorState>;
  settingsContext: unknown;
  saveOptionEditor(id: string, cx: Context): void;
};

type JsonEditor = { error: { line: number } | null; dirty: boolean };

function jsonValidationBadge(
  editor: JsonEditor,
  danger: Color,
  t: ThemeTokens,
): { text: string; color: Color; bg: Color; border: Color } {
  if (editor.error)
    return {
      text: `Invalid JSON · line ${editor.error.line}`,
      color: danger,
      bg: "#ef444414",
      border: "#ef444440",
    };
  if (editor.dirty)
    return { text: "Unsaved changes", color: t.working, bg: "#eab30814", border: "#eab30840" };
  return { text: "Valid JSON", color: t.done, bg: "#10b98114", border: "#10b98138" };
}

function optionEditorInput(
  editor: EditorState,
  t: ThemeTokens,
  json: boolean,
  mono: string,
  danger: Color,
): Element {
  return v_flex()
    .mx(6)
    .rounded(8)
    .border_1()
    .border_color(editor.error ? danger : t.border)
    .bg(t.raised)
    .child(
      (json ? div().px(8).py(6).font_family(mono) : div().px(8).py(6)).child(
        (json
          ? Textarea.new(editor.input).w_full().font_family(mono)
          : Textarea.new(editor.input).w_full()
        )
          .text_size(json ? 11 : 12)
          .text_color(t.foreground)
          .bg("#00000000"),
      ),
    );
}

export function saveOptionEditorButton(
  menu: Pick<OptionEditorOwner, "settingsContext" | "saveOptionEditor">,
  id: string,
  t: ThemeTokens,
): Element {
  return IconButton(
    `${
      menu.settingsContext
        ? AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
        : AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
    }${id}`,
    "Save",
    svg(PRODUCT_ASSET__SAVE_SVG).size(14),
    {
      t: t as unknown as IconButtonTheme,
      size: 22,
      radius: 5,
      color: t.accent_foreground,
      bg: t.accent,
      tooltip: "Save",
      hover: false,
      onActivate: (_e, cx) => menu.saveOptionEditor(id, cx),
    },
  );
}

export function optionEditorElements(
  owner: OptionEditorOwner,
  id: string,
  t: ThemeTokens,
): Element[] {
  const option = owner.spec.options[id];
  const editor = owner.editors[id];
  const json = option.language === "json";
  const mono = (settings()?.font_family ?? "JetBrains Mono") as string;
  const danger = dangerColor();
  const badge = jsonValidationBadge(editor, danger, t);
  const head = h_flex()
    .mx(6)
    .mt(2)
    .gap(8)
    .items_center()
    .child(div().text_size(12).font_medium().text_color(t.foreground).child(option.label))
    .child(div().flex_1())
    .when(json, (el) =>
      el.child(
        h_flex()
          .items_center()
          .justify_center()
          .px(8)
          .h(22)
          .rounded(6)
          .border_1()
          .border_color(badge.border)
          .bg(badge.bg)
          .text_size(10)
          .text_color(badge.color)
          .child(badge.text),
      ),
    )
    .when(!json, (el) =>
      el
        .child(
          div()
            .text_size(10)
            .text_color(editor.dirty ? t.working : t.done)
            .child(editor.dirty ? "Unsaved changes" : "Saved"),
        )
        .child(
          div().text_size(10).text_color(t.muted).child(`${editor.input.value().length} chars`),
        ),
    )
    .child(saveOptionEditorButton(owner, id, t));
  return [head, optionEditorInput(editor, t, json, mono, danger)];
}
