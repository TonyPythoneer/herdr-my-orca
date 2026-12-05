import { AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID } from "../../../config/definitions/ui-ids/agent-launch-options-ids.js";
import { AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID } from "../../../config/definitions/ui-ids/agent-settings-ids.js";
import { settings } from "herdr";
import { div, type Color, type Context, type Element } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { DialogButton } from "../../components/dialog-button.js";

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
  return DialogButton(
    isSettingsSurface
      ? AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID
      : AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID,
    "Copy",
    {
      t: { foreground: t.foreground },
      name: "Copy command",
      h: 24,
      px: 8,
      rounded: 6,
      hoverBg: t.hover,
      onActivate: (_e, eventCx) => {
        if (isPreviewCurrent()) copy(command as string, eventCx);
      },
    },
  );
}

export function launchCommandPreview(
  t: CommandPreviewTheme,
  input: LaunchCommandPreviewInput,
): Element {
  const { command, unavailable, previewError, herdrEnvEnabled, showOpencodeVariantNote } = input;
  return v_flex()
    .w_full()
    .gap(6)
    .child(
      h_flex()
        .items_center()
        .gap(8)
        .child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command"))
        .when(Boolean(command), (el) => el.child(copyLaunchCommandButton(t, input))),
    )
    .child(
      div()
        .w_full()
        .p(10)
        .rounded(8)
        .bg(t.surface)
        .border_1()
        .border_color(t.border)
        .font_family((settings()?.font_family ?? "JetBrains Mono") as string)
        .text_size(11)
        .text_color(command ? t.foreground : t.muted)
        .child(command ?? previewError ?? unavailable),
    )
    .when(Boolean(command), (el) =>
      el.child(
        div()
          .text_size(10)
          .text_color(herdrEnvEnabled ? t.done : t.dim)
          .child(herdrEnvEnabled ? "HERDR_ENV=1" : "HERDR_ENV: not set"),
      ),
    )
    .when(showOpencodeVariantNote && Boolean(command), (el) =>
      el.child(
        div()
          .text_size(11)
          .text_color(t.muted)
          .child(
            "OpenCode effort is stored separately as its model variant; it is not an argv flag.",
          ),
      ),
    );
}
