import { OInput } from "@/app/components/input";
import { PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG } from "@/settings/definitions/product-assets";
import { type Color, type Context, type NativeElement } from "gpui-kit";
import { OSwitch } from "@/app/components/switch";
import type { Model } from "@/app/runtime/model";
import { layout, settings } from "herdr";
import { settingsAnchorState, type SettingsAnchor } from "@/app/stores/workspace/header-state";
import { PERMISSION_LABELS, type Permissions } from "@/app/services/agent/permissions";
import {
  defaultPermissionItems,
  permissionSelect,
} from "@/app/pages/agent-settings/permission-menu";
import type { LiteLLMStatus } from "@/app/apis/providers/litellm";
import { permissionSummary } from "@/app/services/agent/permission-plan";
import { timeLabel } from "@/app/models/agent-settings";
import { badge, banner, empty, group } from "@/app/pages/agent-settings/parts";
import { agentListRows } from "@/app/pages/agent-settings/agent-settings-sidebar";
import {
  AgentSettingRow,
  AgentSettingsViewOwner,
  UnofficialAgentRow,
} from "@/app/pages/agent-settings/agent-settings-types";
import { AGENT_SETTINGS__PAGE_ROOT_ID } from "@/settings/definitions/ui-ids/agent-settings-ids";
import {
  AGENT_SETTINGS__DISMISS_EXTERNAL_CONFLICT_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_API_HOST_FIELD_ID,
  AGENT_SETTINGS__LITELLM_API_KEY_FIELD_ID,
  AGENT_SETTINGS__LITELLM_EXISTING_MODE_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_QUICKSTART_MODE_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_QUICKSTART_REFRESH_STATUS_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_EXISTING_REFRESH_STATUS_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_REPLACE_API_KEY_BUTTON_ID,
  AGENT_SETTINGS__LITELLM_SAVE_REMOTE_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__HERDR_ENVIRONMENT_CARD_ID,
  AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID,
  AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID,
  AGENT_SETTINGS__LITELLM_CARD_ID,
  AGENT_SETTINGS__LITELLM_TOGGLE_ID,
  AGENT_SETTINGS__PERMISSION_APPLY_DEFAULT_BUTTON_ID,
  AGENT_SETTINGS__PERMISSION_RETRY_BUTTON_ID,
  AGENT_SETTINGS__RELOAD_AGENT_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__RETRY_AGENT_DETECTION_BUTTON_ID,
  AGENT_SETTINGS__SCROLL_AREA_VIEWPORT_ID,
} from "@/settings/definitions/ui-ids/agent-settings-page-ids";
import {
  AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT,
  AGENT_SETTINGS__NARROW_WIDTH_PX,
} from "@/settings/ui-settings/agent-settings/agent-settings-page-layout";
import {
  AGENT_SETTINGS__DISABLED_OPACITY,
  AGENT_SETTINGS__SPINNER_FRAME_MS,
  AGENT_SETTINGS__SPINNER_FRAMES,
} from "@/settings/ui-settings/agent-settings/agent-settings-parts-layout";

const spinner = (size: number): NativeElement => (
  <div
    flex_none
    text_size={size}
    text_color={$theme.muted}
    frames={[AGENT_SETTINGS__SPINNER_FRAMES, AGENT_SETTINGS__SPINNER_FRAME_MS]}
  />
);

function environmentDescription(): NativeElement {
  return (
    <v_flex flex_1 min_w={0} gap={3}>
      <div text_size={13} font_semibold text_color={$theme.foreground}>
        Agent environment
      </div>
      <div text_size={11} line_height="16px" text_color={$theme.muted}>
        Adds HERDR_ENV=1 to new agent commands, so tools can tell they are running inside Herdr.
      </div>
    </v_flex>
  );
}

function environmentSwitch(owner: AgentSettingsViewOwner, on: boolean): NativeElement {
  const disabled = Boolean(owner.herdrEnvSaving || owner.persisting || owner.managerError);
  return (
    <OSwitch
      id={AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID}
      label="Add HERDR_ENV=1 to new agent commands"
      checked={on}
      disabled={disabled}
      tooltip={owner.herdrEnvSaving ? "Saving…" : "Add HERDR_ENV=1 to new agent commands"}
      onUpdateChecked={() => undefined}
      onClick={(_event, cx) => owner.setHerdrEnv(!on, cx)}
    />
  );
}

export function permissionsCardView(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  compact = false,
) {
  const permissions = owner.currentPermissions(rows);
  const managed = rows.filter((row) => row.supports);
  const summary = permissionSummary(managed, permissions);
  return (
    <v_flex
      w_full
      p={12}
      gap={10}
      rounded={10}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
    >
      {permissionTitleRow(owner, managed, permissions, { compact })}
      {(Boolean(summary.exceptionLine) || summary.custom > 0) &&
        permissionSummaryRow(owner, summary, permissions)}
      {Boolean(summary.noChoiceLine) && (
        <div text_size={11} text_color={$theme.dim}>
          {summary.noChoiceLine ?? ""}
        </div>
      )}
      {Boolean(owner.permissionNotice) && permissionNoticeRow(owner)}
    </v_flex>
  );
}

export function environmentCardView(owner: AgentSettingsViewOwner): NativeElement {
  const on = owner.herdrEnv;
  return (
    <v_flex
      id={AGENT_SETTINGS__HERDR_ENVIRONMENT_CARD_ID}
      w_full
      p={12}
      gap={10}
      rounded={10}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
    >
      <h_flex w_full items_center gap={16}>
        {environmentDescription()}
        {environmentSwitch(owner, on)}
      </h_flex>
    </v_flex>
  );
}

function gatewayField(
  id: string,
  label: string,
  state: Model,
  { inputHeightPx = 32 }: { inputHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex w_full gap={4}>
      <div text_size={10} font_semibold text_color={$theme.dim}>
        {label}
      </div>
      <h_flex
        w_full
        h={inputHeightPx}
        px={8}
        rounded={6}
        border_1
        border_color={$theme.input}
        bg={$theme.background}
      >
        <OInput
          model={state}
          boxFlex1
          boxMinWidthPx={0}
          boxTextSizePx={12}
          boxTextColor={$theme.foreground}
          boxBackground={"#00000000" as never}
        />
      </h_flex>
    </v_flex>
  );
}

function gatewayKeyField(owner: AgentSettingsViewOwner): NativeElement {
  if (!owner.litellmHasApiKey || owner.litellmReplaceKey)
    return gatewayField(AGENT_SETTINGS__LITELLM_API_KEY_FIELD_ID, "API KEY", owner.litellmApiKey);
  return (
    <h_flex w_full items_center gap={8}>
      <div flex_1 text_size={11} text_color={$theme.muted}>
        API key saved securely
      </div>
      {owner.button(
        AGENT_SETTINGS__LITELLM_REPLACE_API_KEY_BUTTON_ID,
        "Replace",
        (_event, cx) => {
          owner.litellmReplaceKey = true;
          cx.notify();
        },
        { height: 24, px: 8, color: $theme.muted },
      )}
    </h_flex>
  );
}

function gatewayHealth(owner: AgentSettingsViewOwner) {
  const remote = owner.litellmStatus?.remote;
  if (remote?.healthy)
    return remote.models.length
      ? { text: `Reachable · ${remote.models.length} models available`, color: $theme.done }
      : { text: "Reachable · no models advertised", color: $theme.done };
  return {
    text:
      remote?.error ??
      (owner.litellmMode === "quickstart"
        ? "Quickstart has not been checked"
        : "Existing connection has not been checked"),
    color: remote ? $theme.blocked : $theme.muted,
  };
}

type ToggleSizes = { trackWidthPx?: number; trackHeightPx?: number; knobSizePx?: number };

function gatewayToggle(
  owner: AgentSettingsViewOwner,
  on: boolean,
  { trackWidthPx = 36, trackHeightPx = 20, knobSizePx = 16 }: ToggleSizes = {},
): NativeElement {
  return (
    <div
      id={AGENT_SETTINGS__LITELLM_TOGGLE_ID}
      w={trackWidthPx}
      h={trackHeightPx}
      flex_none
      flex
      items_center
      justify_end={on}
      p={2}
      rounded_full
      bg={on ? $theme.foreground : $theme.input}
      opacity={owner.litellmBusy ? AGENT_SETTINGS__DISABLED_OPACITY : undefined}
      cursor_pointer={!owner.litellmBusy}
      role="switch"
      checked={on}
      accessibility_label="Enable LiteLLM for Model Provider launches"
      tooltip={owner.litellmBusy ? "Saving…" : "Applies to new Model Provider launches"}
      on_click={owner.litellmBusy ? undefined : (_event, cx) => owner.toggleLiteLLM(cx)}
    >
      <div size={knobSizePx} rounded_full bg={on ? $theme.background : $theme.muted} />
    </div>
  );
}

function gatewayDescription({
  faviconSizePx = 16,
}: { faviconSizePx?: number } = {}): NativeElement {
  return (
    <v_flex flex_1 min_w={0} gap={3}>
      <h_flex items_center gap={6}>
        <img
          path={PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG}
          w={faviconSizePx}
          h={faviconSizePx}
          rounded_full
        />
        <div text_size={13} font_semibold text_color={$theme.foreground}>
          LiteLLM
        </div>
      </h_flex>
      <div text_size={11} line_height="16px" text_color={$theme.muted}>
        Managed records usage; existing checks health. Running sessions keep their current route.
      </div>
    </v_flex>
  );
}

function gatewayHeader(owner: AgentSettingsViewOwner, on: boolean): NativeElement {
  return (
    <h_flex w_full items_center gap={16}>
      {gatewayDescription()}
      {gatewayToggle(owner, on)}
    </h_flex>
  );
}

function gatewayModeButtons(owner: AgentSettingsViewOwner): NativeElement {
  return (
    <h_flex gap={6}>
      {owner.button(
        AGENT_SETTINGS__LITELLM_QUICKSTART_MODE_BUTTON_ID,
        "Quickstart",
        (_event, cx) => owner.setLiteLLMMode("quickstart", cx),
        {
          primary: owner.litellmMode === "quickstart",
          disabled: owner.litellmBusy || owner.litellmEnabled,
        },
      )}
      {owner.button(
        AGENT_SETTINGS__LITELLM_EXISTING_MODE_BUTTON_ID,
        "Existing",
        (_event, cx) => owner.setLiteLLMMode("remote", cx),
        {
          primary: owner.litellmMode === "remote",
          disabled: owner.litellmBusy || owner.litellmEnabled,
        },
      )}
    </h_flex>
  );
}

function gatewayQuickstartSection(
  owner: AgentSettingsViewOwner,
  remote: NonNullable<LiteLLMStatus["remote"]>,
  health: { text: string; color: Color },
  on: boolean,
): NativeElement {
  return (
    <v_flex w_full gap={8}>
      <div text_size={10} line_height="15px" text_color={$theme.dim}>
        Uses the LiteLLM quickstart running on this Mac. Its address and key are read from its
        folder each time and are never saved here.
      </div>
      <div text_size={11} text_color={health.color}>
        {health.text}
      </div>
      {remote?.healthy && remote.models.length === 0 && (
        <div text_size={11} line_height="16px" text_color={$theme.blocked}>
          {on
            ? "The quickstart is running but advertises no models. New Model Provider launches will fail until it returns one."
            : "The quickstart is running but advertises no models. Add one in its Admin UI before enabling LiteLLM."}
        </div>
      )}
      {Boolean(remote?.models?.length) && (
        <div text_size={10} line_height="15px" text_color={$theme.dim}>
          {`Models: ${remote.models.slice(0, AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT).join(", ")}${remote.models.length > AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT ? ", …" : ""}`}
        </div>
      )}
      <h_flex items_center gap={8}>
        {owner.button(
          AGENT_SETTINGS__LITELLM_QUICKSTART_REFRESH_STATUS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Check quickstart",
          (_event, cx) => owner.refreshLiteLLMStatus(cx),
          { height: 24, px: 8, color: $theme.muted, disabled: owner.litellmBusy },
        )}
        <div text_size={10} text_color={$theme.dim}>
          {timeLabel(owner.litellmCheckedAt)}
        </div>
      </h_flex>
    </v_flex>
  );
}

function gatewayRemoteSection(
  owner: AgentSettingsViewOwner,
  remote: NonNullable<LiteLLMStatus["remote"]>,
  health: { text: string; color: Color },
  on: boolean,
): NativeElement {
  return (
    <v_flex w_full gap={8}>
      {gatewayField(AGENT_SETTINGS__LITELLM_API_HOST_FIELD_ID, "API HOST", owner.litellmHost)}
      {gatewayKeyField(owner)}
      <div text_size={10} text_color={$theme.dim}>
        Use an inference-only LiteLLM API key where available.
      </div>
      <div text_size={11} text_color={health.color}>
        {health.text}
      </div>
      {remote?.healthy && remote.models.length === 0 && (
        <div text_size={11} line_height="16px" text_color={$theme.blocked}>
          {on
            ? "The server is reachable, but advertises no models. New Model Provider launches will fail until it returns one."
            : "The server is reachable, but advertises no models. Add one before enabling LiteLLM."}
        </div>
      )}
      {Boolean(remote?.models?.length) && (
        <div text_size={10} line_height="15px" text_color={$theme.dim}>
          {`Models: ${remote.models.slice(0, AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT).join(", ")}${remote.models.length > AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT ? ", …" : ""}`}
        </div>
      )}
      {owner.litellmRemoteDirty && (
        <div text_size={10} text_color={$theme.dim}>
          Connection status is for the saved settings.
        </div>
      )}
      <h_flex items_center gap={8}>
        {owner.button(
          AGENT_SETTINGS__LITELLM_SAVE_REMOTE_SETTINGS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Save & check",
          (_event, cx) => owner.saveRemoteLiteLLM(cx),
          { height: 24, px: 8, primary: true, disabled: owner.litellmBusy },
        )}
        {owner.button(
          AGENT_SETTINGS__LITELLM_EXISTING_REFRESH_STATUS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Check server",
          (_event, cx) => owner.refreshLiteLLMStatus(cx),
          { height: 24, px: 8, color: $theme.muted, disabled: owner.litellmBusy },
        )}
        <div text_size={10} text_color={$theme.dim}>
          {timeLabel(owner.litellmCheckedAt)}
        </div>
      </h_flex>
    </v_flex>
  );
}

export function gatewayCardView(owner: AgentSettingsViewOwner): NativeElement {
  const on = owner.litellmEnabled;
  const remote = owner.litellmStatus?.remote;
  const health = gatewayHealth(owner);
  return (
    <v_flex
      id={AGENT_SETTINGS__LITELLM_CARD_ID}
      w_full
      p={12}
      gap={10}
      rounded={10}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
    >
      {gatewayHeader(owner, on)}
      {gatewayModeButtons(owner)}
      {on && (
        <div text_size={11} text_color={$theme.muted}>
          Turn off LiteLLM to change mode.
        </div>
      )}
      {owner.litellmMode === "quickstart" &&
        remote &&
        gatewayQuickstartSection(owner, remote, health, on)}
      {owner.litellmMode === "remote" && remote && gatewayRemoteSection(owner, remote, health, on)}
      {Boolean(owner.litellmError) && (
        <div text_size={11} text_color={$theme.blocked}>
          {owner.litellmError ?? ""}
        </div>
      )}
    </v_flex>
  );
}

function permissionTitleRow(
  owner: AgentSettingsViewOwner,
  managed: AgentSettingRow[],
  permissions: Permissions,
  { compact, compactMaxWidthPx = 300 }: { compact: boolean; compactMaxWidthPx?: number },
): NativeElement {
  const title = (
    <v_flex min_w={0} gap={3} w_full={compact} flex_1={!compact}>
      <div text_size={13} font_semibold text_color={$theme.foreground}>
        Permissions
      </div>
      <div text_size={11} line_height="16px" text_color={$theme.muted}>
        How much every agent may do without asking. Each agent can keep its own.
      </div>
    </v_flex>
  );
  const select = (
    <div w_full={compact} max_w={compact ? compactMaxWidthPx : undefined}>
      {permissionSelect({
        id: "default",
        open: owner.permissionOpen === "default",
        active: owner.permissionActive,
        choice: permissions.default,
        label: PERMISSION_LABELS[permissions.default],
        warn: permissions.default === "full-access",
        width: compact ? compactMaxWidthPx : 340,
        items: defaultPermissionItems(owner, managed),
        onOpenChange: (open, cx) => owner.setPermissionMenu("default", open, cx),
      })}
    </div>
  );
  return compact ? (
    <v_flex w_full gap={8}>
      {title}
      {select}
    </v_flex>
  ) : (
    <h_flex w_full items_start gap={16}>
      {title}
      {select}
    </h_flex>
  );
}

function permissionSummaryRow(
  owner: AgentSettingsViewOwner,
  summary: ReturnType<typeof permissionSummary>,
  permissions: Permissions,
  { summaryMinWidthPx = 180 }: { summaryMinWidthPx?: number } = {},
): NativeElement {
  return (
    <h_flex w_full gap={10} items_center flex_wrap>
      <v_flex flex_1 min_w={summaryMinWidthPx} gap={2}>
        {Boolean(summary.exceptionLine) && (
          <div text_size={11} text_color={$theme.muted}>
            {summary.exceptionLine ?? ""}
          </div>
        )}
        {summary.custom > 0 && (
          <div text_size={11} text_color={$theme.dim}>
            {summary.customLine ?? ""}
          </div>
        )}
      </v_flex>
      {Boolean(summary.exceptionLine) &&
        owner.button(
          AGENT_SETTINGS__PERMISSION_APPLY_DEFAULT_BUTTON_ID,
          permissions.default === "own"
            ? "Reset every agent to its own settings"
            : `Use ${PERMISSION_LABELS[permissions.default]} for all`,
          (_event, cx) => owner.setDefaultPermission(permissions.default, cx),
          { height: 24, px: 8 },
        )}
    </h_flex>
  );
}

function permissionNoticeRow(owner: AgentSettingsViewOwner): NativeElement {
  const notice = owner.permissionNotice;
  if (!notice) return <div />;
  return (
    <h_flex w_full gap={10} items_center>
      <div
        flex_1
        min_w={0}
        text_size={11}
        text_color={notice.tone === "blocked" ? $theme.blocked : $theme.muted}
      >
        {notice.text}
      </div>
      {Boolean(notice.retry) &&
        owner.button(
          AGENT_SETTINGS__PERMISSION_RETRY_BUTTON_ID,
          "Retry",
          (_event, cx) => {
            const retry = owner.permissionNotice?.retry;
            owner.permissionNotice = null;
            retry?.(cx);
          },
          { height: 24, px: 8, color: $theme.blocked },
        )}
    </h_flex>
  );
}

function conflictActions(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
): NativeElement | null {
  if (!owner.externalConflict || !owner.anyDirty()) return null;
  return (
    <h_flex gap={8}>
      {owner.button(
        AGENT_SETTINGS__RELOAD_AGENT_SETTINGS_BUTTON_ID,
        "Reload from disk",
        (_event, cx) => owner.reloadAllFromDisk(rows, cx),
        { height: 24, px: 8 },
      )}
      {owner.button(
        AGENT_SETTINGS__DISMISS_EXTERNAL_CONFLICT_BUTTON_ID,
        "Dismiss",
        (_event, cx) => {
          owner.externalConflict = false;
          cx.notify();
        },
        { height: 24, px: 8, color: $theme.muted },
      )}
    </h_flex>
  );
}

const bannerNote = (text: string): NativeElement => (
  <div text_size={11} text_color={$theme.blocked}>
    {text}
  </div>
);

function detectionErrorBanner(owner: AgentSettingsViewOwner): NativeElement {
  return banner(owner.detectionError ?? "", {
    actions: (
      <h_flex gap={8}>
        {owner.button(
          AGENT_SETTINGS__RETRY_AGENT_DETECTION_BUTTON_ID,
          "Retry",
          (_event, cx) => owner.refresh(cx),
          {
            height: 24,
            px: 8,
            color: $theme.blocked,
          },
        )}
      </h_flex>
    ),
  });
}

function loadingRow(): NativeElement {
  return (
    <h_flex
      w_full
      gap={8}
      p={16}
      rounded={8}
      border_1
      border_color={$theme.border}
      border_dashed
      items_center
    >
      {spinner(12)}
      <div text_size={12} text_color={$theme.muted}>
        Detecting installed agents…
      </div>
    </h_flex>
  );
}

type SidebarNodeData = {
  id?: string;
  hidden?: boolean;
  size?: { px?: number };
  children?: SidebarNodeData[];
};
function isSidebarNode(value: unknown): value is SidebarNodeData {
  return Boolean(
    value && typeof value === "object" && !("id" in value && typeof value.id !== "string"),
  );
}

function sidebarNode(value: unknown): SidebarNodeData | null {
  if (!isSidebarNode(value)) return null;
  const node = value;
  if (node.id === "left-sidebar") return node;
  for (const child of node.children ?? []) {
    const found = sidebarNode(child);
    if (found) return found;
  }
  return null;
}

function globalSettingsBody(owner: AgentSettingsViewOwner, rows: AgentSettingRow[]): NativeElement {
  return (
    <div>
      <div text_size={18} font_semibold text_color={$theme.foreground}>
        Global Agent Settings
      </div>
      <div mt={4} text_size={12} line_height="18px" text_color={$theme.muted}>
        Defaults for every agent on this computer. Changes apply to new launches.
      </div>
      {group("Agent launch arguments", "Defaults Herdr applies when it launches an agent command.")}
      <v_flex w_full gap={8}>
        {rows.some((row) => row.supports) && permissionsCardView(owner, rows, true)}
        {environmentCardView(owner)}
      </v_flex>
      {group(
        "Global model providers",
        "Routing for new Model Provider launches. Official and unofficial agents are unaffected.",
      )}
      {gatewayCardView(owner)}
    </div>
  );
}

type SettingsPageParts = {
  owner: AgentSettingsViewOwner;
  rows: AgentSettingRow[];
  unofficial: UnofficialAgentRow[];
  pad: number;
  cx: Context;
};
type SettingsViewport = {
  anchor: SettingsAnchor | null;
  zoom: number;
  currentLeft: number;
  pad: number;
};

function providersSection(owner: AgentSettingsViewOwner): NativeElement[] {
  return [
    <div text_size={18} font_semibold text_color={$theme.foreground}>
      Model providers
    </div>,
    <div mt={4} text_size={12} line_height="18px" text_color={$theme.muted}>
      Configure the model sources shared by supported agents.
    </div>,
    owner.modelProvidersCard(),
  ];
}

function agentSection({ owner, rows, unofficial, cx }: SettingsPageParts): NativeElement {
  const selected = [...rows, ...unofficial].find(
    (row): row is AgentSettingRow | UnofficialAgentRow => row.key === owner.sidebarSelection,
  );
  return selected
    ? owner.agentDetail(selected, cx)
    : empty("Agent unavailable on this computer. Refresh or select another agent.");
}

function visibleSections(owner: AgentSettingsViewOwner) {
  const providersSelected = owner.sidebarSelection === "providers";
  const loading = !providersSelected && owner.loading && !owner.agents;
  const globalSelected = owner.sidebarSelection === "global";
  const showAgent = !loading && !providersSelected && !globalSelected;
  const showProviders = !loading && providersSelected;
  return { providersSelected, loading, globalSelected, showAgent, showProviders };
}

function settingsBody(
  parts: SettingsPageParts,
  { contentMaxWidthPx = 760 }: { contentMaxWidthPx?: number } = {},
): NativeElement {
  const { owner, rows, pad } = parts;
  const { providersSelected, loading, globalSelected, showAgent, showProviders } =
    visibleSections(owner);
  return (
    <v_flex w_full max_w={contentMaxWidthPx} mx_auto px={pad} pb={20} gap={2}>
      {loading && loadingRow()}
      {showProviders && providersSection(owner)}
      {!loading && globalSelected && globalSettingsBody(owner, rows)}
      {showAgent && agentSection(parts)}
      {!providersSelected && (
        <div pt={12} text_size={11} text_color={$theme.dim}>
          {timeLabel(owner.lastChecked)}
        </div>
      )}
    </v_flex>
  );
}

function settingsHeader(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  pad: number,
  { contentMaxWidthPx = 760 }: { contentMaxWidthPx?: number } = {},
): NativeElement {
  return (
    <v_flex w_full max_w={contentMaxWidthPx} mx_auto px={pad} pt={20} gap={2}>
      <h_flex w_full items_center gap={8}>
        <div flex_1 />
        {badge("This computer", { border: true })}
      </h_flex>
      {settingsBanners(owner, rows)}
    </v_flex>
  );
}

function settingsBanners(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
): (NativeElement | null)[] {
  const actions = conflictActions(owner, rows);
  return [
    visible(Boolean(owner.managerError), () =>
      banner(`agent-manager.json is invalid: ${owner.managerError}`, {
        actions: bannerNote("Agent settings switches are paused until the file is fixed."),
      }),
    ),
    visible(Boolean(owner.programsError), () =>
      banner(owner.programsError ?? "", {
        actions: bannerNote(
          "Built-in commands are shown; editing is paused so valid JSON is not destroyed.",
        ),
      }),
    ),
    visible(Boolean(owner.detectionError), () => detectionErrorBanner(owner)),
    visible(Boolean(owner.freshWarning), () =>
      banner(owner.freshWarning ?? "", {
        border: $theme.blocked,
        bg: "#f59e0b14",
        color: $theme.blocked,
      }),
    ),
    visible(
      Boolean(owner.writeError) && !rows.some((row) => owner.editors.get(row.key)?.conflict),
      () => banner(owner.writeError ?? ""),
    ),
    visible(Boolean(actions), () =>
      banner("programs.json changed on disk while you were editing. Your draft is kept.", {
        actions,
      }),
    ),
  ];
}

function visible(condition: boolean, render: () => NativeElement | null): NativeElement | null {
  return condition ? render() : null;
}

function anchorLayout(
  element: NativeElement,
  anchor: SettingsAnchor | null,
  zoom: number,
  currentLeft: number,
): NativeElement {
  if (!anchor) return element;
  return element
    .w(anchor.width / zoom)
    .relative()
    .left((anchor.left - currentLeft) / zoom);
}

function settingsRoot(
  owner: AgentSettingsViewOwner,
  viewport: SettingsViewport,
  header: NativeElement,
  body: NativeElement,
): NativeElement {
  const { anchor, zoom, currentLeft } = viewport;
  return (
    <v_flex
      id={AGENT_SETTINGS__PAGE_ROOT_ID}
      size_full
      min_h={0}
      overflow_hidden
      bg={$theme.background}
      text_size={12}
      on_key_down={(event, keyCx) => {
        if (owner.permissionOpen && owner.onPermissionKey(String(event.key ?? ""), keyCx))
          keyCx.stop_propagation();
      }}
      on_size_change={(size, sizeCx) => {
        const wasNarrow = (owner.width || 800) < AGENT_SETTINGS__NARROW_WIDTH_PX;
        owner.width = size.width;
        if (!anchor && wasNarrow !== size.width < AGENT_SETTINGS__NARROW_WIDTH_PX) sizeCx.notify();
      }}
    >
      <div
        id={AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID}
        size={0}
        flex_none
        track_focus={owner.handle}
        on_key_down={(event, keyCx) => {
          if (owner.handleKeyDown(event, keyCx)) keyCx.stop_propagation();
        }}
      />
      {anchorLayout(
        <v_flex
          id={AGENT_SETTINGS__SCROLL_AREA_VIEWPORT_ID}
          w_full
          min_w={0}
          min_h={0}
          overflow_y_scrollbar
          flex_1
        >
          {header}
          {body}
        </v_flex>,
        anchor,
        zoom,
        currentLeft,
      )}
    </v_flex>
  );
}

export function settingsPageView(owner: AgentSettingsViewOwner, cx: Context): NativeElement {
  const rows = agentListRows(owner.allRows().all);
  const viewport = settingsViewport(owner);
  const header = settingsHeader(owner, rows, viewport.pad);
  const body = settingsBody({
    owner,
    rows,
    unofficial: owner.unofficialRows(),
    pad: viewport.pad,
    cx,
  });
  return settingsRoot(owner, viewport, header, body);
}

function settingsViewport(owner: AgentSettingsViewOwner): SettingsViewport {
  const anchor = settingsAnchor();
  const zoom = Number(settings()?.zoom) || 1;
  return {
    anchor,
    zoom,
    currentLeft: sidebarLeft(anchor),
    pad: pagePadding(anchor, zoom, owner.width),
  };
}

function settingsAnchor(): SettingsAnchor | null {
  return settingsAnchorState.get();
}

function sidebarLeft(anchor: SettingsAnchor | null): number {
  const sidebar = anchor ? sidebarNode(layout()) : null;
  return sidebar?.hidden ? 0 : (sidebar?.size?.px ?? anchor?.left ?? 0);
}

function pagePadding(anchor: SettingsAnchor | null, zoom: number, ownerWidth: number): number {
  const width = anchor ? anchor.width / zoom : ownerWidth || 800;
  return width < AGENT_SETTINGS__NARROW_WIDTH_PX ? 12 : 24;
}
