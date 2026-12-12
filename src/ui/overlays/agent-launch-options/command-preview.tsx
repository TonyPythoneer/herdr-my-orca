import { AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID } from "@/config/definitions/ui-ids/agent-launch-options-ids";
import { AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID } from "@/config/definitions/ui-ids/agent-settings-ids";
import { settings } from "herdr";
import { type Color, type Context, type Element } from "gpui-kit";
import { OButton } from "@/ui/components/button";

export type CommandPreviewTheme = Record<string, Color> & { hover: Color };

export type LaunchCommandPreviewInput = {
  command: string | null;
  argv: string[];
  copy: (command: string, cx: Context) => void;
  unavailable: string;
  previewError: string | undefined;
  herdrEnvEnabled: boolean;
  showOpencodeVariantNote: boolean;
  isSettingsSurface: boolean;
  isPreviewCurrent: () => boolean;
};

export function copyLaunchCommandButton(
  t: CommandPreviewTheme,
  { command, copy, isSettingsSurface, isPreviewCurrent }: LaunchCommandPreviewInput,
): Element {
  return (
    <OButton
      shape="dialog"
      id={
        isSettingsSurface
          ? AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID
          : AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID
      }
      label="Copy"
      accessibilityName="Copy command"
      boxHeightPx={24}
      boxPaddingXPx={8}
      boxRadiusPx={6}
      boxHoverBackground={t.hover}
      onClick={(_e, eventCx) => {
        if (isPreviewCurrent()) copy(command as string, eventCx);
      }}
    />
  );
}

export function launchCommandPreview(
  t: CommandPreviewTheme,
  input: LaunchCommandPreviewInput,
): Element {
  const { command, unavailable, previewError, herdrEnvEnabled, showOpencodeVariantNote } = input;
  return (
    <v_flex w_full gap={6}>
      <h_flex items_center gap={8}>
        <div flex_1 font_semibold text_color={t.foreground}>
          Preview command
        </div>
        {Boolean(command) && copyLaunchCommandButton(t, input)}
      </h_flex>
      <div
        w_full
        p={10}
        rounded={8}
        bg={t.surface}
        border_1
        border_color={t.border}
        font_family={(settings()?.font_family ?? "JetBrains Mono") as string}
        text_size={11}
        text_color={command ? t.foreground : t.muted}
      >
        {command ?? previewError ?? unavailable}
      </div>
      {Boolean(command) && (
        <div text_size={10} text_color={herdrEnvEnabled ? t.done : t.dim}>
          {herdrEnvEnabled ? "HERDR_ENV=1" : "HERDR_ENV: not set"}
        </div>
      )}
      {showOpencodeVariantNote && Boolean(command) && (
        <div text_size={11} text_color={t.muted}>
          OpenCode effort is stored separately as its model variant; it is not an argv flag.
        </div>
      )}
    </v_flex>
  );
}
