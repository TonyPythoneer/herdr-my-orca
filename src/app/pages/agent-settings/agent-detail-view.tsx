import { type Context, type NativeElement } from "gpui-kit";
import { settings } from "herdr";
import { FREEBUFF__APP_ID } from "@/settings/definitions/freebuff";
import {
  AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX,
  AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
  AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import { copyText } from "@/app/apis/system/clipboard";
import { formatArgv } from "@/app/stores/agent/state";
import { SPECS } from "@/app/services/agent/agent-launch";
import { empty } from "@/app/pages/agent-settings/parts";
import { permissionRow } from "@/app/pages/agent-settings/permission-menu";
import { logoIcon } from "@/app/components/logo-icon";
import type {
  AgentSettingRow,
  AgentSettingsViewOwner,
} from "@/app/pages/agent-settings/agent-settings-types";

function installationStatus(row: AgentSettingRow): string {
  if (row.installed === undefined) return "Installation not yet verified";
  if (!row.installed) return "Not installed";
  return row.enabled ? "Installed · Enabled" : "Installed · Disabled";
}

function readonlyCommand(owner: AgentSettingsViewOwner, argv: readonly string[]): NativeElement {
  const previewArgv = owner.herdrEnv ? ["env", "HERDR_ENV=1", ...argv] : argv;
  const command = formatArgv(previewArgv);
  return (
    <v_flex w_full gap={6}>
      <h_flex items_center gap={8}>
        <div flex_1 font_semibold text_color={$theme.foreground}>
          Preview command
        </div>
        {owner.button(
          AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
          "Copy",
          (_e, cx) => copyText(command, cx),
          { height: 24, px: 8 },
        )}
      </h_flex>
      <div
        w_full
        p={10}
        rounded={8}
        border_1
        border_color={$theme.border}
        bg={$theme.surface}
        font_family={(settings()?.font_family ?? "JetBrains Mono") as string}
        text_size={11}
        text_color={$theme.foreground}
      >
        {command}
      </div>
      <div text_size={10} text_color={owner.herdrEnv ? $theme.done : $theme.dim}>
        {owner.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"}
      </div>
    </v_flex>
  );
}

function installGuide(
  row: AgentSettingRow,
  { installButtonHeightPx = 30 }: { installButtonHeightPx?: number } = {},
): NativeElement {
  return row.homepage ? (
    <Link
      id={`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`}
      href={row.homepage}
      tooltip="Open installation guide"
    >
      <div
        px={12}
        h={installButtonHeightPx}
        flex
        items_center
        rounded={7}
        border_1
        border_color={$theme.border}
        text_color={$theme.accent}
      >
        Install
      </div>
    </Link>
  ) : (
    <div text_size={12} text_color={$theme.muted}>
      No verified installation guide is available for this CLI.
    </div>
  );
}

function agentDetailHeader(
  row: AgentSettingRow,
  children: NativeElement[],
  {
    installButtonHeightPx = 30,
    logoCircleSizePx = 52,
  }: { installButtonHeightPx?: number; logoCircleSizePx?: number } = {},
): NativeElement {
  const status = installationStatus(row);
  return (
    <v_flex id={`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`} w_full gap={14}>
      <h_flex items_center gap={12}>
        <div
          size={logoCircleSizePx}
          rounded_full
          bg={$theme.surface}
          flex
          items_center
          justify_center
        >
          {logoIcon(row, 32)}
        </div>
        <v_flex flex_1 gap={4}>
          <div text_size={20} font_semibold text_color={$theme.foreground}>
            {row.name}
          </div>
          <div text_size={11} text_color={$theme.muted}>
            {status + (row.key === FREEBUFF__APP_ID ? " · Unofficial" : " · Official")}
          </div>
        </v_flex>
        {row.installed === false && installGuide(row, { installButtonHeightPx })}
      </h_flex>
      {children}
    </v_flex>
  );
}

function agentAvailability(owner: AgentSettingsViewOwner, row: AgentSettingRow): NativeElement {
  return (
    <v_flex
      w_full
      gap={10}
      p={12}
      rounded={8}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
    >
      <h_flex items_center gap={10}>
        <v_flex flex_1 gap={4}>
          <div font_semibold text_color={$theme.foreground}>
            Show in Start an agent menu
          </div>
          <div text_size={11} text_color={$theme.muted}>
            Disable without uninstalling the CLI.
          </div>
        </v_flex>
        {owner.toggle(row)}
      </h_flex>
      {row.supports && permissionRow(owner.permissions, row)}
      {Boolean(owner.permissionNotice) && (
        <div
          text_size={11}
          text_color={owner.permissionNotice?.tone === "blocked" ? $theme.blocked : $theme.muted}
        >
          {owner.permissionNotice?.text ?? ""}
        </div>
      )}
    </v_flex>
  );
}

function agentConfigurationSections(
  owner: AgentSettingsViewOwner,
  row: AgentSettingRow,
  cx: Context,
): NativeElement[] {
  if (row.entryError || owner.programsError)
    return [empty("Fix programs.json before previewing the command.")];
  const sections: NativeElement[] = [];
  if (row.key !== FREEBUFF__APP_ID) sections.push(owner.uninstallSection(row));
  if (Object.hasOwn(SPECS, row.key)) {
    sections.push(owner.harnessView(row, cx));
    return sections;
  }
  sections.push(
    <div text_size={12} text_color={$theme.muted}>
      This agent has no dedicated harness options. Its configured command is used unchanged.
    </div>,
    readonlyCommand(owner, row.run),
  );
  return sections;
}

export function agentDetailView(
  owner: AgentSettingsViewOwner,
  row: AgentSettingRow,
  cx: Context,
): NativeElement {
  if (!row.installed)
    return agentDetailHeader(row, [
      <v_flex gap={8} p={16} rounded={8} border_1 border_color={$theme.border} bg={$theme.surface}>
        <div text_size={13} text_color={$theme.foreground}>
          {row.installed === undefined
            ? "Refresh to verify this CLI."
            : "Install this CLI to configure its harness."}
        </div>
        {row.installed === false && (
          <div text_size={11} text_color={$theme.muted}>
            After installation, Refresh to recheck the executable.
          </div>
        )}
      </v_flex>,
    ]);
  return agentDetailHeader(row, [
    agentAvailability(owner, row),
    ...agentConfigurationSections(owner, row, cx),
  ]);
}
