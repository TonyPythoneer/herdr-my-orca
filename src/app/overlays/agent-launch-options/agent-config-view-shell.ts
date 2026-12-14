import type { Context, Element } from "gpui-kit";
import { spaces } from "herdr";
import { sectionsOf } from "@/app/services/agent/agent-launch";
import type {
  AgentConfigCore,
  PreviewCommand,
} from "@/app/overlays/agent-launch-options/agent-config-view";
import AgentConfigHeader from "@/app/overlays/agent-launch-options/AgentConfigHeader.herdr";
import AgentConfigRoot from "@/app/overlays/agent-launch-options/AgentConfigRoot.herdr";
import LaunchActionBar from "@/app/overlays/agent-launch-options/LaunchActionBar.herdr";
import LaunchCommandPreview from "@/app/overlays/agent-launch-options/LaunchCommandPreview.herdr";
import RenderSettings from "@/app/overlays/agent-launch-options/RenderSettings.herdr";
import SettingsLaunchActions from "@/app/overlays/agent-launch-options/SettingsLaunchActions.herdr";
import StatusLine from "@/app/overlays/agent-launch-options/StatusLine.herdr";
import { AGENT_LAUNCH_OPTIONS__ROOT_ID } from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import { AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID } from "@/settings/definitions/ui-ids/agent-settings-ids";

export const agentConfigShellParts = {
  header(): Element {
    return AgentConfigHeader({ view: this });
  },

  settingsStatus(): Element[] {
    return [
      ...(!this.models && !this.error
        ? [StatusLine({ text: "Loading models…", tone: "muted", px: 8, py: 6 })]
        : []),
      ...(this.error ? [StatusLine({ text: this.error, tone: "blocked", px: 8, py: 6 })] : []),
      ...(this.settingsSaveError
        ? [
            StatusLine({
              text: "Could not save: " + this.settingsSaveError,
              tone: "blocked",
              px: 8,
            }),
          ]
        : []),
    ];
  },

  sectionElements(): Element[] {
    return sectionsOf(this.spec).flatMap((section, at) => [
      ...(at ? [this.separator()] : []),
      this.sectionHeading(section.title, at === 0),
      ...(section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced
        ? []
        : [this.sectionBody(section)]),
    ]);
  },

  renderSettings(cx: Context, { argv, format, copy, enabled = false }: PreviewCommand): Element {
    if (this.settingsLoaded && this.models) this.refreshLaunchCommandPreview(argv, cx);
    const preview = this.previewResult;
    const command = preview?.argv ? format(preview.argv as string[]) : null;
    return RenderSettings({
      view: this,
      preview: LaunchCommandPreview({
        input: {
          command,
          argv,
          copy,
          unavailable: this.error ? "Command preview unavailable." : "Building command…",
          previewError: this.previewResult?.error,
          herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
          showOpencodeVariantNote: this.spec.wrap?.after === "opencodeVariant",
          isSettingsSurface: Boolean(this.settingsContext),
          isPreviewCurrent: () => this.previewKey === this.previewSignature(argv),
        },
      }),
      actions: this.settingsLaunchActions({ command, argv, enabled }),
    });
  },

  settingsLaunchActions({
    command,
    argv,
    enabled,
  }: {
    command: string | null;
    argv: string[];
    enabled: boolean;
  }): Element {
    const active = (spaces() ?? []).find((space) => space.active);
    const canLaunch = Boolean(command && enabled && active && !active.machine && !this.launching);
    return SettingsLaunchActions({
      view: this,
      argv,
      spaceId: active?.id,
      remote: Boolean(active?.machine),
      canLaunch,
    });
  },

  rootId(): string {
    return this.settingsContext
      ? AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID
      : AGENT_LAUNCH_OPTIONS__ROOT_ID;
  },

  launchActionBar(): Element {
    return LaunchActionBar({ view: this });
  },

  render(cx: Context): Element {
    this.syncAgentFromProps(cx);
    return AgentConfigRoot({ view: this });
  },
} satisfies ThisType<AgentConfigCore>;

export type AgentConfigShellParts = typeof agentConfigShellParts;
