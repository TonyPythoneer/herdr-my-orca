import { OTextarea } from "@/ui/components/input";
import { PRODUCT_ASSET__SAVE_SVG } from "@/config/definitions/product-assets";
import { type Color, type Context, type Element } from "gpui-kit";
import type { TextareaModel } from "@/ui/runtime/model";
import { settings } from "herdr";
import { OButton } from "@/ui/components/button";
import { AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX } from "@/config/definitions/ui-ids/agent-launch-options-ids";
import { AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX } from "@/config/definitions/ui-ids/agent-settings-ids";
import type { AgentSpec } from "@/services/agent/agent-launch";
import { dangerColor, type ThemeTokens } from "@/ui/overlays/agent-launch-options/theme-tokens";

export type EditorState = {
  input: TextareaModel;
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
  return (
    <v_flex
      mx={6}
      rounded={8}
      border_1
      border_color={editor.error ? danger : t.border}
      bg={t.raised}
    >
      <div px={8} py={6} font_family={json ? mono : undefined}>
        <OTextarea
          model={editor.input}
          boxWidthFull
          boxFontFamily={json ? mono : undefined}
          boxTextSizePx={json ? 11 : 12}
          boxTextColor={t.foreground}
          boxBackground={"#00000000" as never}
        />
      </div>
    </v_flex>
  );
}

export function saveOptionEditorButton(
  menu: Pick<OptionEditorOwner, "settingsContext" | "saveOptionEditor">,
  id: string,
  t: ThemeTokens,
  iconSizePx = 14,
): Element {
  return (
    <OButton
      shape="icon"
      id={`${
        menu.settingsContext
          ? AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
      }${id}`}
      label="Save"
      icon={<svg path={PRODUCT_ASSET__SAVE_SVG} size={iconSizePx} />}
      boxSizePx={22}
      boxRadiusPx={5}
      boxColor={t.accent_foreground}
      boxBackground={t.accent}
      tooltip="Save"
      boxHover={false}
      onClick={(_e, cx) => menu.saveOptionEditor(id, cx)}
    />
  );
}

export function optionEditorElements(
  owner: OptionEditorOwner,
  id: string,
  t: ThemeTokens,
  jsonBadgeHeightPx = 22,
): Element[] {
  const option = owner.spec.options[id];
  const editor = owner.editors[id];
  const json = option.language === "json";
  const mono = (settings()?.font_family ?? "JetBrains Mono") as string;
  const danger = dangerColor();
  const badge = jsonValidationBadge(editor, danger, t);
  const head = (
    <h_flex mx={6} mt={2} gap={8} items_center>
      <div text_size={12} font_medium text_color={t.foreground}>
        {option.label}
      </div>
      <div flex_1 />
      {json && (
        <h_flex
          items_center
          justify_center
          px={8}
          h={jsonBadgeHeightPx}
          rounded={6}
          border_1
          border_color={badge.border}
          bg={badge.bg}
          text_size={10}
          text_color={badge.color}
        >
          {badge.text}
        </h_flex>
      )}
      {!json && (
        <div text_size={10} text_color={editor.dirty ? t.working : t.done}>
          {editor.dirty ? "Unsaved changes" : "Saved"}
        </div>
      )}
      {!json && (
        <div text_size={10} text_color={t.muted}>
          {`${editor.input.value().length} chars`}
        </div>
      )}
      {saveOptionEditorButton(owner, id, t)}
    </h_flex>
  );
  return [head, optionEditorInput(editor, t, json, mono, danger)];
}
