import type { Context, Element } from "gpui-kit";
import { settings } from "herdr";
import type { TextareaModel } from "@/app/runtime/model";
import type { AgentSpec } from "@/app/services/agent/agent-launch";
import { dangerColor } from "@/app/overlays/agent-launch-options/theme-tokens";
import OptionEditorHead from "@/app/overlays/agent-launch-options/OptionEditorHead.herdr";
import OptionEditorInput from "@/app/overlays/agent-launch-options/OptionEditorInput.herdr";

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

export function optionEditorElements(
  owner: OptionEditorOwner,
  id: string,
  jsonBadgeHeightPx = 22,
): Element[] {
  const option = owner.spec.options[id];
  const editor = owner.editors[id];
  if (!editor) return [];
  const json = option.language === "json";
  const mono = (settings()?.font_family ?? "JetBrains Mono") as string;
  const danger = dangerColor();
  return [
    OptionEditorHead({ owner, id, editor, label: option.label, json, danger, jsonBadgeHeightPx }),
    OptionEditorInput({ editor, json, mono, danger }),
  ];
}
