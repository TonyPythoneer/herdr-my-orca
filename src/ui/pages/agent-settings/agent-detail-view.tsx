import { type Context, type NativeElement } from "gpui-kit";
import { settings } from "herdr";
import { FREEBUFF__APP_ID } from "@/config/definitions/freebuff";
import {
  AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX,
  AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
  AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { copyText } from "@/apis/system/clipboard";
import { formatArgv } from "@/stores/agent/state";
import { SPECS } from "@/services/agent/agent-launch";
import { empty, type PartsTheme } from "@/ui/pages/agent-settings/parts";
import { permissionRow } from "@/ui/pages/agent-settings/permission-menu";
import { logoIcon } from "@/ui/components/logo-icon";
import type {
  AgentSettingRow,
  AgentSettingsViewOwner,
} from "@/ui/pages/agent-settings/agent-settings-types";

function installationStatus(row: AgentSettingRow): string {
  if (row.installed === undefined) return "Installation not yet verified";
  if (!row.installed) return "Not installed";
  return row.enabled ? "Installed · Enabled" : "Installed · Disabled";
}

function readonlyCommand(
  owner: AgentSettingsViewOwner,
  argv: readonly string[],
  t: PartsTheme,
): NativeElement {
  const previewArgv = owner.herdrEnv ? ["env", "HERDR_ENV=1", ...argv] : argv;
  const command = formatArgv(previewArgv);
  return (
    <v_flex w_full gap={6}>
      <h_flex items_center gap={8}>
        <div flex_1 font_semibold text_color={t.foreground}>
          Preview command
        </div>
        {owner.button(
          AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
          "Copy",
          t,
          (_e, cx) => copyText(command, cx),
          { height: 24, px: 8 },
        )}
      </h_flex>
      <div
        w_full
        p={10}
        rounded={8}
        border_1
        border_color={t.border}
        bg={t.surface}
        font_family={(settings()?.font_family ?? "JetBrains Mono") as string}
        text_size={11}
        text_color={t.foreground}
      >
        {command}
      </div>
      <div text_size={10} text_color={owner.herdrEnv ? t.done : t.dim}>
        {owner.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"}
      </div>
    </v_flex>
  );
}

function agentDetailHeader(
  row: AgentSettingRow,
  t: PartsTheme,
  children: NativeElement[],
  {
    installButtonHeightPx = 30,
    logoCircleSizePx = 52,
  }: { installButtonHeightPx?: number; logoCircleSizePx?: number } = {},
): NativeElement {
  const status = installationStatus(row);
  const guide = () =>
    row.homepage ? (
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
          border_color={t.border}
          text_color={t.accent}
        >
          Install
        </div>
      </Link>
    ) : (
      <div text_size={12} text_color={t.muted}>
        No verified installation guide is available for this CLI.
      </div>
    );
  return (
    <v_flex id={`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`} w_full gap={14}>
      <h_flex items_center gap={12}>
        <div size={logoCircleSizePx} rounded_full bg={t.surface} flex items_center justify_center>
          {logoIcon(row, 32, t)}
        </div>
        <v_flex flex_1 gap={4}>
          <div text_size={20} font_semibold text_color={t.foreground}>
            {row.name}
          </div>
          <div text_size={11} text_color={t.muted}>
            {status + (row.key === FREEBUFF__APP_ID ? " · Unofficial" : " · Official")}
          </div>
        </v_flex>
        {row.installed === false && guide()}
      </h_flex>
      {children}
    </v_flex>
  );
}

function agentAvailability(
  owner: AgentSettingsViewOwner,
  row: AgentSettingRow,
  t: PartsTheme,
): NativeElement {
  return (
    <v_flex w_full gap={10} p={12} rounded={8} border_1 border_color={t.border} bg={t.surface}>
      <h_flex items_center gap={10}>
        <v_flex flex_1 gap={4}>
          <div font_semibold text_color={t.foreground}>
            Show in Start an agent menu
          </div>
          <div text_size={11} text_color={t.muted}>
            Disable without uninstalling the CLI.
          </div>
        </v_flex>
        {owner.toggle(row, t)}
      </h_flex>
      {row.supports && permissionRow(owner.permissions, row, t)}
      {Boolean(owner.permissionNotice) && (
        <div
          text_size={11}
          text_color={owner.permissionNotice?.tone === "blocked" ? t.blocked : t.muted}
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
  t: PartsTheme,
  cx: Context,
): NativeElement[] {
  if (row.entryError || owner.programsError)
    return [empty("Fix programs.json before previewing the command.", t)];
  const sections: NativeElement[] = [];
  if (row.key !== FREEBUFF__APP_ID) sections.push(owner.uninstallSection(row, t));
  if (Object.hasOwn(SPECS, row.key)) {
    sections.push(owner.harnessView(row, t, cx));
    return sections;
  }
  sections.push(
    <div text_size={12} text_color={t.muted}>
      This agent has no dedicated harness options. Its configured command is used unchanged.
    </div>,
    readonlyCommand(owner, row.run, t),
  );
  return sections;
}

export function agentDetailView(
  owner: AgentSettingsViewOwner,
  row: AgentSettingRow,
  t: PartsTheme,
  cx: Context,
): NativeElement {
  if (!row.installed)
    return agentDetailHeader(row, t, [
      <v_flex gap={8} p={16} rounded={8} border_1 border_color={t.border} bg={t.surface}>
        <div text_size={13} text_color={t.foreground}>
          {row.installed === undefined
            ? "Refresh to verify this CLI."
            : "Install this CLI to configure its harness."}
        </div>
        {row.installed === false && (
          <div text_size={11} text_color={t.muted}>
            After installation, Refresh to recheck the executable.
          </div>
        )}
      </v_flex>,
    ]);
  return agentDetailHeader(row, t, [
    agentAvailability(owner, row, t),
    ...agentConfigurationSections(owner, row, t, cx),
  ]);
}
