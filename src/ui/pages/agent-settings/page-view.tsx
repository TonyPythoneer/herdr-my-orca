import { OInput } from "@/ui/components/input";
import { PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG } from "@/config/definitions/product-assets";
import { type Color, type Context, type NativeElement } from "gpui-kit";
import { OSwitch } from "@/ui/components/switch";
import type { Model } from "@/ui/runtime/model";
import { layout, settings, shared } from "herdr";
import { PERMISSION_LABELS, type Permissions } from "@/services/agent/permissions";
import {
  defaultPermissionItems,
  permissionSelect,
} from "@/ui/pages/agent-settings/permission-menu";
import type { LiteLLMStatus } from "@/apis/providers/litellm";
import { permissionSummary } from "@/services/agent/permission-plan";
import { timeLabel } from "@/models/agent-settings";
import { badge, banner, empty, group, type PartsTheme } from "@/ui/pages/agent-settings/parts";
import { agentListRows } from "@/ui/pages/agent-settings/agent-settings-sidebar";
import {
  AgentSettingRow,
  AgentSettingsViewOwner,
  UnofficialAgentRow,
} from "@/ui/pages/agent-settings/agent-settings-types";
import { AGENT_SETTINGS__PAGE_ROOT_ID } from "@/config/definitions/ui-ids/agent-settings-ids";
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
} from "@/config/definitions/ui-ids/agent-settings-page-ids";
import {
  AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT,
  AGENT_SETTINGS__NARROW_WIDTH_PX,
} from "@/config/ui-settings/agent-settings/agent-settings-page-layout";
import {
  AGENT_SETTINGS__DISABLED_OPACITY,
  AGENT_SETTINGS__SPINNER_FRAME_MS,
  AGENT_SETTINGS__SPINNER_FRAMES,
} from "@/config/ui-settings/agent-settings/agent-settings-parts-layout";

const spinner = (t: PartsTheme, size: number): NativeElement => (
  <div
    flex_none
    text_size={size}
    text_color={t.muted}
    frames={[AGENT_SETTINGS__SPINNER_FRAMES, AGENT_SETTINGS__SPINNER_FRAME_MS]}
  />
);

function environmentDescription(t: PartsTheme): NativeElement {
  return (
    <v_flex flex_1 min_w={0} gap={3}>
      <div text_size={13} font_semibold text_color={t.foreground}>
        Agent environment
      </div>
      <div text_size={11} line_height="16px" text_color={t.muted}>
        Adds HERDR_ENV=1 to new agent commands, so tools can tell they are running inside Herdr.
      </div>
    </v_flex>
  );
}

function environmentSwitch(
  owner: AgentSettingsViewOwner,
  t: PartsTheme,
  on: boolean,
): NativeElement {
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
  t: PartsTheme,
  compact = false,
) {
  const permissions = owner.currentPermissions(rows);
  const managed = rows.filter((row) => row.supports);
  const summary = permissionSummary(managed, permissions);
  return (
    <v_flex w_full p={12} gap={10} rounded={10} border_1 border_color={t.border} bg={t.surface}>
      {permissionTitleRow(owner, managed, permissions, t, { compact })}
      {(Boolean(summary.exceptionLine) || summary.custom > 0) &&
        permissionSummaryRow(owner, summary, permissions, t)}
      {Boolean(summary.noChoiceLine) && (
        <div text_size={11} text_color={t.dim}>
          {summary.noChoiceLine ?? ""}
        </div>
      )}
      {Boolean(owner.permissionNotice) && permissionNoticeRow(owner, t)}
    </v_flex>
  );
}

export function environmentCardView(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  const on = owner.herdrEnv;
  return (
    <v_flex
      id={AGENT_SETTINGS__HERDR_ENVIRONMENT_CARD_ID}
      w_full
      p={12}
      gap={10}
      rounded={10}
      border_1
      border_color={t.border}
      bg={t.surface}
    >
      <h_flex w_full items_center gap={16}>
        {environmentDescription(t)}
        {environmentSwitch(owner, t, on)}
      </h_flex>
    </v_flex>
  );
}

function gatewayField(
  t: PartsTheme,
  id: string,
  label: string,
  state: Model,
  { inputHeightPx = 32 }: { inputHeightPx?: number } = {},
): NativeElement {
  return (
    <v_flex w_full gap={4}>
      <div text_size={10} font_semibold text_color={t.dim}>
        {label}
      </div>
      <h_flex
        w_full
        h={inputHeightPx}
        px={8}
        rounded={6}
        border_1
        border_color={t.input}
        bg={t.background}
      >
        <OInput
          model={state}
          boxFlex1
          boxMinWidthPx={0}
          boxTextSizePx={12}
          boxTextColor={t.foreground}
          boxBackground={"#00000000" as never}
        />
      </h_flex>
    </v_flex>
  );
}

function gatewayKeyField(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  if (!owner.litellmHasApiKey || owner.litellmReplaceKey)
    return gatewayField(
      t,
      AGENT_SETTINGS__LITELLM_API_KEY_FIELD_ID,
      "API KEY",
      owner.litellmApiKey,
    );
  return (
    <h_flex w_full items_center gap={8}>
      <div flex_1 text_size={11} text_color={t.muted}>
        API key saved securely
      </div>
      {owner.button(
        AGENT_SETTINGS__LITELLM_REPLACE_API_KEY_BUTTON_ID,
        "Replace",
        t,
        (_event, cx) => {
          owner.litellmReplaceKey = true;
          cx.notify();
        },
        { height: 24, px: 8, color: t.muted },
      )}
    </h_flex>
  );
}

function gatewayHealth(owner: AgentSettingsViewOwner, t: PartsTheme) {
  const remote = owner.litellmStatus?.remote;
  if (remote?.healthy)
    return remote.models.length
      ? { text: `Reachable · ${remote.models.length} models available`, color: t.done }
      : { text: "Reachable · no models advertised", color: t.done };
  return {
    text:
      remote?.error ??
      (owner.litellmMode === "quickstart"
        ? "Quickstart has not been checked"
        : "Existing connection has not been checked"),
    color: remote ? t.blocked : t.muted,
  };
}

type ToggleSizes = { trackWidthPx?: number; trackHeightPx?: number; knobSizePx?: number };

function gatewayToggle(
  owner: AgentSettingsViewOwner,
  t: PartsTheme,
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
      bg={on ? t.foreground : t.input}
      opacity={owner.litellmBusy ? AGENT_SETTINGS__DISABLED_OPACITY : undefined}
      cursor_pointer={!owner.litellmBusy}
      role="switch"
      checked={on}
      accessibility_label="Enable LiteLLM for Model Provider launches"
      tooltip={owner.litellmBusy ? "Saving…" : "Applies to new Model Provider launches"}
      on_click={owner.litellmBusy ? undefined : (_event, cx) => owner.toggleLiteLLM(cx)}
    >
      <div size={knobSizePx} rounded_full bg={on ? t.background : t.muted} />
    </div>
  );
}

function gatewayDescription(
  t: PartsTheme,
  { faviconSizePx = 16 }: { faviconSizePx?: number } = {},
): NativeElement {
  return (
    <v_flex flex_1 min_w={0} gap={3}>
      <h_flex items_center gap={6}>
        <img
          path={PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG}
          w={faviconSizePx}
          h={faviconSizePx}
          rounded_full
        />
        <div text_size={13} font_semibold text_color={t.foreground}>
          LiteLLM
        </div>
      </h_flex>
      <div text_size={11} line_height="16px" text_color={t.muted}>
        Managed records usage; existing checks health. Running sessions keep their current route.
      </div>
    </v_flex>
  );
}

function gatewayHeader(owner: AgentSettingsViewOwner, t: PartsTheme, on: boolean): NativeElement {
  return (
    <h_flex w_full items_center gap={16}>
      {gatewayDescription(t)}
      {gatewayToggle(owner, t, on)}
    </h_flex>
  );
}

function gatewayModeButtons(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  return (
    <h_flex gap={6}>
      {owner.button(
        AGENT_SETTINGS__LITELLM_QUICKSTART_MODE_BUTTON_ID,
        "Quickstart",
        t,
        (_event, cx) => owner.setLiteLLMMode("quickstart", cx),
        {
          primary: owner.litellmMode === "quickstart",
          disabled: owner.litellmBusy || owner.litellmEnabled,
        },
      )}
      {owner.button(
        AGENT_SETTINGS__LITELLM_EXISTING_MODE_BUTTON_ID,
        "Existing",
        t,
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
  t: PartsTheme,
  remote: NonNullable<LiteLLMStatus["remote"]>,
  health: { text: string; color: Color },
  on: boolean,
): NativeElement {
  return (
    <v_flex w_full gap={8}>
      <div text_size={10} line_height="15px" text_color={t.dim}>
        Uses the LiteLLM quickstart running on this Mac. Its address and key are read from its
        folder each time and are never saved here.
      </div>
      <div text_size={11} text_color={health.color}>
        {health.text}
      </div>
      {remote?.healthy && remote.models.length === 0 && (
        <div text_size={11} line_height="16px" text_color={t.blocked}>
          {on
            ? "The quickstart is running but advertises no models. New Model Provider launches will fail until it returns one."
            : "The quickstart is running but advertises no models. Add one in its Admin UI before enabling LiteLLM."}
        </div>
      )}
      {Boolean(remote?.models?.length) && (
        <div text_size={10} line_height="15px" text_color={t.dim}>
          {`Models: ${remote.models.slice(0, AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT).join(", ")}${remote.models.length > AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT ? ", …" : ""}`}
        </div>
      )}
      <h_flex items_center gap={8}>
        {owner.button(
          AGENT_SETTINGS__LITELLM_QUICKSTART_REFRESH_STATUS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Check quickstart",
          t,
          (_event, cx) => owner.refreshLiteLLMStatus(cx),
          { height: 24, px: 8, color: t.muted, disabled: owner.litellmBusy },
        )}
        <div text_size={10} text_color={t.dim}>
          {timeLabel(owner.litellmCheckedAt)}
        </div>
      </h_flex>
    </v_flex>
  );
}

function gatewayRemoteSection(
  owner: AgentSettingsViewOwner,
  t: PartsTheme,
  remote: NonNullable<LiteLLMStatus["remote"]>,
  health: { text: string; color: Color },
  on: boolean,
): NativeElement {
  return (
    <v_flex w_full gap={8}>
      {gatewayField(t, AGENT_SETTINGS__LITELLM_API_HOST_FIELD_ID, "API HOST", owner.litellmHost)}
      {gatewayKeyField(owner, t)}
      <div text_size={10} text_color={t.dim}>
        Use an inference-only LiteLLM API key where available.
      </div>
      <div text_size={11} text_color={health.color}>
        {health.text}
      </div>
      {remote?.healthy && remote.models.length === 0 && (
        <div text_size={11} line_height="16px" text_color={t.blocked}>
          {on
            ? "The server is reachable, but advertises no models. New Model Provider launches will fail until it returns one."
            : "The server is reachable, but advertises no models. Add one before enabling LiteLLM."}
        </div>
      )}
      {Boolean(remote?.models?.length) && (
        <div text_size={10} line_height="15px" text_color={t.dim}>
          {`Models: ${remote.models.slice(0, AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT).join(", ")}${remote.models.length > AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT ? ", …" : ""}`}
        </div>
      )}
      {owner.litellmRemoteDirty && (
        <div text_size={10} text_color={t.dim}>
          Connection status is for the saved settings.
        </div>
      )}
      <h_flex items_center gap={8}>
        {owner.button(
          AGENT_SETTINGS__LITELLM_SAVE_REMOTE_SETTINGS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Save & check",
          t,
          (_event, cx) => owner.saveRemoteLiteLLM(cx),
          { height: 24, px: 8, primary: true, disabled: owner.litellmBusy },
        )}
        {owner.button(
          AGENT_SETTINGS__LITELLM_EXISTING_REFRESH_STATUS_BUTTON_ID,
          owner.litellmBusy ? "Checking…" : "Check server",
          t,
          (_event, cx) => owner.refreshLiteLLMStatus(cx),
          { height: 24, px: 8, color: t.muted, disabled: owner.litellmBusy },
        )}
        <div text_size={10} text_color={t.dim}>
          {timeLabel(owner.litellmCheckedAt)}
        </div>
      </h_flex>
    </v_flex>
  );
}

export function gatewayCardView(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  const on = owner.litellmEnabled;
  const remote = owner.litellmStatus?.remote;
  const health = gatewayHealth(owner, t);
  return (
    <v_flex
      id={AGENT_SETTINGS__LITELLM_CARD_ID}
      w_full
      p={12}
      gap={10}
      rounded={10}
      border_1
      border_color={t.border}
      bg={t.surface}
    >
      {gatewayHeader(owner, t, on)}
      {gatewayModeButtons(owner, t)}
      {on && (
        <div text_size={11} text_color={t.muted}>
          Turn off LiteLLM to change mode.
        </div>
      )}
      {owner.litellmMode === "quickstart" &&
        remote &&
        gatewayQuickstartSection(owner, t, remote, health, on)}
      {owner.litellmMode === "remote" &&
        remote &&
        gatewayRemoteSection(owner, t, remote, health, on)}
      {Boolean(owner.litellmError) && (
        <div text_size={11} text_color={t.blocked}>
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
  t: PartsTheme,
  { compact, compactMaxWidthPx = 300 }: { compact: boolean; compactMaxWidthPx?: number },
): NativeElement {
  const title = (
    <v_flex min_w={0} gap={3} w_full={compact} flex_1={!compact}>
      <div text_size={13} font_semibold text_color={t.foreground}>
        Permissions
      </div>
      <div text_size={11} line_height="16px" text_color={t.muted}>
        How much every agent may do without asking. Each agent can keep its own.
      </div>
    </v_flex>
  );
  const select = (
    <div w_full={compact} max_w={compact ? compactMaxWidthPx : undefined}>
      {permissionSelect(
        {
          id: "default",
          open: owner.permissionOpen === "default",
          active: owner.permissionActive,
          choice: permissions.default,
          label: PERMISSION_LABELS[permissions.default],
          warn: permissions.default === "full-access",
          width: compact ? compactMaxWidthPx : 340,
          items: defaultPermissionItems(owner, managed),
          onOpenChange: (open, cx) => owner.setPermissionMenu("default", open, cx),
        },
        t,
      )}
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
  t: PartsTheme,
  { summaryMinWidthPx = 180 }: { summaryMinWidthPx?: number } = {},
): NativeElement {
  return (
    <h_flex w_full gap={10} items_center flex_wrap>
      <v_flex flex_1 min_w={summaryMinWidthPx} gap={2}>
        {Boolean(summary.exceptionLine) && (
          <div text_size={11} text_color={t.muted}>
            {summary.exceptionLine ?? ""}
          </div>
        )}
        {summary.custom > 0 && (
          <div text_size={11} text_color={t.dim}>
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
          t,
          (_event, cx) => owner.setDefaultPermission(permissions.default, cx),
          { height: 24, px: 8 },
        )}
    </h_flex>
  );
}

function permissionNoticeRow(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  const notice = owner.permissionNotice;
  if (!notice) return <div />;
  return (
    <h_flex w_full gap={10} items_center>
      <div
        flex_1
        min_w={0}
        text_size={11}
        text_color={notice.tone === "blocked" ? t.blocked : t.muted}
      >
        {notice.text}
      </div>
      {Boolean(notice.retry) &&
        owner.button(
          AGENT_SETTINGS__PERMISSION_RETRY_BUTTON_ID,
          "Retry",
          t,
          (_event, cx) => {
            const retry = owner.permissionNotice?.retry;
            owner.permissionNotice = null;
            retry?.(cx);
          },
          { height: 24, px: 8, color: t.blocked },
        )}
    </h_flex>
  );
}

function conflictActions(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  t: PartsTheme,
): NativeElement | null {
  if (!owner.externalConflict || !owner.anyDirty()) return null;
  return (
    <h_flex gap={8}>
      {owner.button(
        AGENT_SETTINGS__RELOAD_AGENT_SETTINGS_BUTTON_ID,
        "Reload from disk",
        t,
        (_event, cx) => owner.reloadAllFromDisk(rows, cx),
        { height: 24, px: 8 },
      )}
      {owner.button(
        AGENT_SETTINGS__DISMISS_EXTERNAL_CONFLICT_BUTTON_ID,
        "Dismiss",
        t,
        (_event, cx) => {
          owner.externalConflict = false;
          cx.notify();
        },
        { height: 24, px: 8, color: t.muted },
      )}
    </h_flex>
  );
}

const bannerNote = (text: string, t: PartsTheme): NativeElement => (
  <div text_size={11} text_color={t.blocked}>
    {text}
  </div>
);

function detectionErrorBanner(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement {
  return banner(owner.detectionError ?? "", t, {
    actions: (
      <h_flex gap={8}>
        {owner.button(
          AGENT_SETTINGS__RETRY_AGENT_DETECTION_BUTTON_ID,
          "Retry",
          t,
          (_event, cx) => owner.refresh(cx),
          {
            height: 24,
            px: 8,
            color: t.blocked,
          },
        )}
      </h_flex>
    ),
  });
}

function loadingRow(t: PartsTheme): NativeElement {
  return (
    <h_flex
      w_full
      gap={8}
      p={16}
      rounded={8}
      border_1
      border_color={t.border}
      border_dashed
      items_center
    >
      {spinner(t, 12)}
      <div text_size={12} text_color={t.muted}>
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
type SettingsAnchor = { left: number; width: number };

function isSidebarNode(value: unknown): value is SidebarNodeData {
  return Boolean(
    value && typeof value === "object" && !("id" in value && typeof value.id !== "string"),
  );
}

function isSettingsAnchor(value: unknown): value is SettingsAnchor {
  return Boolean(
    value &&
    typeof value === "object" &&
    "left" in value &&
    typeof value.left === "number" &&
    "width" in value &&
    typeof value.width === "number",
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

function globalSettingsBody(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  t: PartsTheme,
): NativeElement {
  return (
    <div>
      <div text_size={18} font_semibold text_color={t.foreground}>
        Global Agent Settings
      </div>
      <div mt={4} text_size={12} line_height="18px" text_color={t.muted}>
        Defaults for every agent on this computer. Changes apply to new launches.
      </div>
      {group(
        "Agent launch arguments",
        "Defaults Herdr applies when it launches an agent command.",
        t,
      )}
      <v_flex w_full gap={8}>
        {rows.some((row) => row.supports) && permissionsCardView(owner, rows, t, true)}
        {environmentCardView(owner, t)}
      </v_flex>
      {group(
        "Global model providers",
        "Routing for new Model Provider launches. Official and unofficial agents are unaffected.",
        t,
      )}
      {gatewayCardView(owner, t)}
    </div>
  );
}

type SettingsPageParts = {
  owner: AgentSettingsViewOwner;
  rows: AgentSettingRow[];
  unofficial: UnofficialAgentRow[];
  pad: number;
  t: PartsTheme;
  cx: Context;
};
type SettingsViewport = {
  anchor: SettingsAnchor | null;
  zoom: number;
  currentLeft: number;
  pad: number;
};

function providersSection(owner: AgentSettingsViewOwner, t: PartsTheme): NativeElement[] {
  return [
    <div text_size={18} font_semibold text_color={t.foreground}>
      Model providers
    </div>,
    <div mt={4} text_size={12} line_height="18px" text_color={t.muted}>
      Configure the model sources shared by supported agents.
    </div>,
    owner.modelProvidersCard(t),
  ];
}

function agentSection({ owner, rows, unofficial, t, cx }: SettingsPageParts): NativeElement {
  const selected = [...rows, ...unofficial].find(
    (row): row is AgentSettingRow | UnofficialAgentRow => row.key === owner.sidebarSelection,
  );
  return selected
    ? owner.agentDetail(selected, t, cx)
    : empty("Agent unavailable on this computer. Refresh or select another agent.", t);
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
  const { owner, rows, pad, t } = parts;
  const { providersSelected, loading, globalSelected, showAgent, showProviders } =
    visibleSections(owner);
  return (
    <v_flex w_full max_w={contentMaxWidthPx} mx_auto px={pad} pb={20} gap={2}>
      {loading && loadingRow(t)}
      {showProviders && providersSection(owner, t)}
      {!loading && globalSelected && globalSettingsBody(owner, rows, t)}
      {showAgent && agentSection(parts)}
      {!providersSelected && (
        <div pt={12} text_size={11} text_color={t.dim}>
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
  t: PartsTheme,
  { contentMaxWidthPx = 760 }: { contentMaxWidthPx?: number } = {},
): NativeElement {
  return (
    <v_flex w_full max_w={contentMaxWidthPx} mx_auto px={pad} pt={20} gap={2}>
      <h_flex w_full items_center gap={8}>
        <div flex_1 />
        {badge("This computer", t, { border: true })}
      </h_flex>
      {settingsBanners(owner, rows, t)}
    </v_flex>
  );
}

function settingsBanners(
  owner: AgentSettingsViewOwner,
  rows: AgentSettingRow[],
  t: PartsTheme,
): (NativeElement | null)[] {
  const actions = conflictActions(owner, rows, t);
  return [
    visible(Boolean(owner.managerError), () =>
      banner(`agent-manager.json is invalid: ${owner.managerError}`, t, {
        actions: bannerNote("Agent settings switches are paused until the file is fixed.", t),
      }),
    ),
    visible(Boolean(owner.programsError), () =>
      banner(owner.programsError ?? "", t, {
        actions: bannerNote(
          "Built-in commands are shown; editing is paused so valid JSON is not destroyed.",
          t,
        ),
      }),
    ),
    visible(Boolean(owner.detectionError), () => detectionErrorBanner(owner, t)),
    visible(Boolean(owner.freshWarning), () =>
      banner(owner.freshWarning ?? "", t, {
        border: t.blocked,
        bg: "#f59e0b14",
        color: t.blocked,
      }),
    ),
    visible(
      Boolean(owner.writeError) && !rows.some((row) => owner.editors.get(row.key)?.conflict),
      () => banner(owner.writeError ?? "", t),
    ),
    visible(Boolean(actions), () =>
      banner("programs.json changed on disk while you were editing. Your draft is kept.", t, {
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
  t: PartsTheme,
): NativeElement {
  const { anchor, zoom, currentLeft } = viewport;
  return (
    <v_flex
      id={AGENT_SETTINGS__PAGE_ROOT_ID}
      size_full
      min_h={0}
      overflow_hidden
      bg={t.background}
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

export function settingsPageView(
  owner: AgentSettingsViewOwner,
  t: PartsTheme,
  cx: Context,
): NativeElement {
  const rows = agentListRows(owner.allRows().all);
  const viewport = settingsViewport(owner);
  const header = settingsHeader(owner, rows, viewport.pad, t);
  const body = settingsBody({
    owner,
    rows,
    unofficial: owner.unofficialRows(),
    pad: viewport.pad,
    t,
    cx,
  });
  return settingsRoot(owner, viewport, header, body, t);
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
  const sharedAnchor: unknown = shared("left-sidebar.settingsAnchor");
  return isSettingsAnchor(sharedAnchor) ? sharedAnchor : null;
}

function sidebarLeft(anchor: SettingsAnchor | null): number {
  const sidebar = anchor ? sidebarNode(layout()) : null;
  return sidebar?.hidden ? 0 : (sidebar?.size?.px ?? anchor?.left ?? 0);
}

function pagePadding(anchor: SettingsAnchor | null, zoom: number, ownerWidth: number): number {
  const width = anchor ? anchor.width / zoom : ownerWidth || 800;
  return width < AGENT_SETTINGS__NARROW_WIDTH_PX ? 12 : 24;
}
