import { Link, h_flex, v_flex } from "gpui-base";
import { div, type Context, type NativeElement } from "gpui-kit";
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
  return v_flex()
    .w_full()
    .gap(6)
    .child(
      h_flex()
        .items_center()
        .gap(8)
        .child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command"))
        .child(
          owner.button(
            AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
            "Copy",
            t,
            (_e, cx) => copyText(command, cx),
            { height: 24, px: 8 },
          ),
        ),
    )
    .child(
      div()
        .w_full()
        .p(10)
        .rounded(8)
        .border_1()
        .border_color(t.border)
        .bg(t.surface)
        .font_family((settings()?.font_family ?? "JetBrains Mono") as string)
        .text_size(11)
        .text_color(t.foreground)
        .child(command),
    )
    .child(
      div()
        .text_size(10)
        .text_color(owner.herdrEnv ? t.done : t.dim)
        .child(owner.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"),
    );
}

function agentDetailHeader(row: AgentSettingRow, t: PartsTheme): NativeElement {
  const status = installationStatus(row);
  const guide = () =>
    row.homepage
      ? Link.new(`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`)
          .href(row.homepage)
          .tooltip("Open installation guide")
          .child(
            div()
              .px(12)
              .h(30)
              .flex()
              .items_center()
              .rounded(7)
              .border_1()
              .border_color(t.border)
              .text_color(t.accent)
              .child("Install"),
          )
      : div()
          .text_size(12)
          .text_color(t.muted)
          .child("No verified installation guide is available for this CLI.");
  return v_flex()
    .id(`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`)
    .w_full()
    .gap(14)
    .child(
      h_flex()
        .items_center()
        .gap(12)
        .child(
          div()
            .size(52)
            .rounded_full()
            .bg(t.surface)
            .flex()
            .items_center()
            .justify_center()
            .child(logoIcon(row, 32, t)),
        )
        .child(
          v_flex()
            .flex_1()
            .gap(4)
            .child(div().text_size(20).font_semibold().text_color(t.foreground).child(row.name))
            .child(
              div()
                .text_size(11)
                .text_color(t.muted)
                .child(status + (row.key === FREEBUFF__APP_ID ? " · Unofficial" : " · Official")),
            ),
        )
        .when(row.installed === false, (el) => el.child(guide())),
    );
}

function agentAvailability(owner: AgentSettingsViewOwner, row: AgentSettingRow, t: PartsTheme) {
  return v_flex()
    .w_full()
    .gap(10)
    .p(12)
    .rounded(8)
    .border_1()
    .border_color(t.border)
    .bg(t.surface)
    .child(
      h_flex()
        .items_center()
        .gap(10)
        .child(
          v_flex()
            .flex_1()
            .gap(4)
            .child(
              div().font_semibold().text_color(t.foreground).child("Show in Start an agent menu"),
            )
            .child(
              div()
                .text_size(11)
                .text_color(t.muted)
                .child("Disable without uninstalling the CLI."),
            ),
        )
        .child(owner.toggle(row, t)),
    )
    .when(row.supports, (el) => el.child(permissionRow(owner.permissions, row, t)))
    .when(Boolean(owner.permissionNotice), (el) =>
      el.child(
        div()
          .text_size(11)
          .text_color(owner.permissionNotice?.tone === "blocked" ? t.blocked : t.muted)
          .child(owner.permissionNotice?.text ?? ""),
      ),
    );
}

function agentConfiguration(
  owner: AgentSettingsViewOwner,
  body: NativeElement,
  row: AgentSettingRow,
  t: PartsTheme,
  cx: Context,
): NativeElement {
  if (row.entryError || owner.programsError)
    return body.child(empty("Fix programs.json before previewing the command.", t));
  if (row.key !== FREEBUFF__APP_ID) body = body.child(owner.uninstallSection(row, t));
  if (Object.hasOwn(SPECS, row.key)) return body.child(owner.harnessView(row, t, cx));
  return body
    .child(
      div()
        .text_size(12)
        .text_color(t.muted)
        .child(
          "This agent has no dedicated harness options. Its configured command is used unchanged.",
        ),
    )
    .child(readonlyCommand(owner, row.run, t));
}

export function agentDetailView(
  owner: AgentSettingsViewOwner,
  row: AgentSettingRow,
  t: PartsTheme,
  cx: Context,
): NativeElement {
  const detail = agentDetailHeader(row, t);
  if (!row.installed)
    return detail.child(
      v_flex()
        .gap(8)
        .p(16)
        .rounded(8)
        .border_1()
        .border_color(t.border)
        .bg(t.surface)
        .child(
          div()
            .text_size(13)
            .text_color(t.foreground)
            .child(
              row.installed === undefined
                ? "Refresh to verify this CLI."
                : "Install this CLI to configure its harness.",
            ),
        )
        .when(row.installed === false, (el) =>
          el.child(
            div()
              .text_size(11)
              .text_color(t.muted)
              .child("After installation, Refresh to recheck the executable."),
          ),
        ),
    );
  return agentConfiguration(owner, detail.child(agentAvailability(owner, row, t)), row, t, cx);
}
