import {
  PRODUCT_ASSET__BOT_SVG,
  PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG,
  PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG,
} from "@/config/definitions/product-assets";
import {
  AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID,
  AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__ROOT_ID,
} from "@/config/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID,
  AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID,
  AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID,
  AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { IconButton } from "@/ui/components/icon-button";
import { launchCommandPreview } from "@/ui/overlays/agent-launch-options/command-preview";
import { themeTokens, type ThemeTokens } from "@/ui/overlays/agent-launch-options/theme-tokens";
import { sectionsOf } from "@/services/agent/agent-launch";
import type { Context, Element } from "gpui-kit";
import { spaces } from "herdr";
import type {
  AgentConfigCore,
  AgentSettingsContext,
  PreviewCommand,
} from "@/ui/overlays/agent-launch-options/agent-config-view";

type ResetButtonSizes = { heightPx?: number; iconSizePx?: number };

export function resetDefaultsButton(
  settingsContext: AgentSettingsContext | undefined,
  t: ThemeTokens,
  onReset: (event: unknown, cx: Context) => void,
  { heightPx = 24, iconSizePx = 14 }: ResetButtonSizes = {},
): Element {
  return (
    <h_flex
      id={
        settingsContext
          ? AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID
          : AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID
      }
      h={heightPx}
      px={6}
      gap={6}
      items_center
      rounded={6}
      cursor_pointer
      hover={(s) => s.bg(t.hover)}
      on_click={onReset}
    >
      <div text_size={10} text_color={t.muted}>
        Reset defaults
      </div>
      <svg
        path={PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG}
        size={iconSizePx}
        text_color={t.muted}
      />
    </h_flex>
  );
}

export const agentConfigShellParts = {
  header(t: ThemeTokens): Element {
    return (
      <h_flex h={26} mx={6} mb={2} gap={8} items_center>
        <div text_size={13} font_medium text_color={t.foreground}>
          {this.settingsContext ? "Harness CLI arguments" : this.spec.label}
        </div>
        <div flex_1 />
        {Boolean(this.models && this.spec.ui?.reset) && this.resetDefaultsButton(t)}
        {this.showSettingsShortcut() &&
          IconButton({
            id: this.settingsContext
              ? AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID
              : AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
            label: "Open " + this.spec.label + " settings",
            icon: <svg path={PRODUCT_ASSET__BOT_SVG} size={19} />,
            ...{
              t: {
                muted: t.muted,
                foreground: t.foreground,
                background: t.background,
                hover: t.hover,
                dim: t.dim,
              },
              size: 26,
              radius: null,
              hoverBg: null,
              tooltip: "Open agent settings on this computer",
              onActivate: (_e, cx) => {
                cx.stop_propagation();
                this.openAgentSettings();
              },
            },
          })}
      </h_flex>
    );
  },

  resetDefaultsButton(t: ThemeTokens): Element {
    return resetDefaultsButton(this.settingsContext, t, (_e, cx) => this.resetLaunchDefaults(cx));
  },

  settingsStatus(t: ThemeTokens): Element[] {
    return [
      ...(!this.models && !this.error
        ? [
            <div px={8} py={6} text_color={t.muted}>
              Loading models…
            </div>,
          ]
        : []),
      ...(this.error
        ? [
            <div px={8} py={6} text_color={t.blocked}>
              {this.error}
            </div>,
          ]
        : []),
      ...(this.settingsSaveError
        ? [
            <div px={8} text_color={t.blocked}>
              {"Could not save: " + this.settingsSaveError}
            </div>,
          ]
        : []),
    ];
  },

  sectionElements(t: ThemeTokens): Element[] {
    return sectionsOf(this.spec).flatMap((section, at) => [
      ...(at ? [this.separator(t)] : []),
      this.sectionHeading(section.title, t, at === 0),
      ...(section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced
        ? []
        : [this.sectionBody(section, t)]),
    ]);
  },

  renderSettings(
    t: ThemeTokens,
    cx: Context,
    { argv, format, copy, enabled = false }: PreviewCommand,
  ): Element {
    if (this.settingsLoaded && this.models) this.refreshLaunchCommandPreview(argv, cx);
    const preview = this.previewResult;
    const command = preview?.argv ? format(preview.argv as string[]) : null;
    return (
      <v_flex id={AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID} w_full min_w={0} gap={6}>
        {this.header(t)}
        {this.settingsStatus(t)}
        {this.settingsLoaded && this.sectionElements(t)}
        {this.separator(t)}
        {launchCommandPreview(t, {
          command,
          argv,
          copy,
          unavailable: this.error ? "Command preview unavailable." : "Building command…",
          previewError: this.previewResult?.error,
          herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
          showOpencodeVariantNote: this.spec.wrap?.after === "opencodeVariant",
          isSettingsSurface: Boolean(this.settingsContext),
          isPreviewCurrent: () => this.previewKey === this.previewSignature(argv),
        })}
        {this.settingsLaunchActions(t, { command, argv, enabled })}
      </v_flex>
    );
  },

  settingsLaunchActions(
    t: ThemeTokens,
    { command, argv, enabled }: { command: string | null; argv: string[]; enabled: boolean },
  ): Element {
    const active = (spaces() ?? []).find((space) => space.active);
    const canLaunch = Boolean(command && enabled && active && !active.machine && !this.launching);
    return (
      <h_flex items_center gap={8}>
        <div flex_1 text_size={11} text_color={t.muted}>
          Selections save automatically. Text editors have their own Save control.
        </div>
        <div
          id={
            this.settingsContext
              ? AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID
              : AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID
          }
          h={30}
          px={12}
          rounded={7}
          flex
          items_center
          justify_center
          role="button"
          accessibility_label="Launch terminal"
          bg={canLaunch ? t.accent : t.raised}
          text_color={canLaunch ? t.accent_foreground : t.muted}
          tooltip={
            active?.machine
              ? "Choose a local workspace to launch this agent"
              : "Launch with the current configuration"
          }
          cursor_pointer={canLaunch}
          on_click={
            canLaunch
              ? (_e, eventCx) => {
                  if (this.previewKey !== this.previewSignature(argv)) return;
                  this.settingsContext = { ...this.settingsContext, argv, space: active!.id };
                  this.launch(eventCx);
                }
              : undefined
          }
        >
          Launch terminal
        </div>
      </h_flex>
    );
  },

  rootId(): string {
    return this.settingsContext
      ? AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID
      : AGENT_LAUNCH_OPTIONS__ROOT_ID;
  },

  launchActionBar(t: ThemeTokens): Element {
    return (
      <h_flex
        id={
          this.settingsContext
            ? AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID
            : AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID
        }
        h={34}
        mx={6}
        mt={14}
        px={12}
        gap={8}
        items_center
        rounded={7}
        cursor_pointer
        role="button"
        accessibility_label="Launch terminal"
        bg={t.accent}
        text_color={t.background}
        on_click={(_e, cx) => this.launch(cx)}
      >
        <svg path={PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG} size={16} flex_none />
        <div flex_1>Launch terminal</div>
        <div flex_none text_size={13}>
          ↵
        </div>
      </h_flex>
    );
  },

  render(): Element {
    const t = themeTokens();
    return (
      <v_flex
        id={this.rootId()}
        on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
        on_mouse_down_out={(e, cx) => this.handleMouseDownOut(e, cx)}
        on_key_down={(e, cx) => this.handleKeyDown(e, cx)}
        w_full
        p={6}
        gap={2}
        bg={t.popover}
        text_size={12}
      >
        {(this.models || this.showSettingsShortcut()) && this.header(t)}
        {!this.models && !this.error && (
          <div px={14} py={6} text_color={t.muted}>
            Loading models…
          </div>
        )}
        {Boolean(this.error) && (
          <div px={14} py={6} text_color={t.blocked}>
            {this.error}
          </div>
        )}
        {this.models && this.sectionElements(t)}
        {this.launchActionBar(t)}
      </v_flex>
    );
  },
} satisfies ThisType<AgentConfigCore>;

export type AgentConfigShellParts = typeof agentConfigShellParts;
