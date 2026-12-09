import {
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_FLOATING_WORKSPACE_ID,
  MOD__BOTTOM_KEEP_AWAKE_ID,
  MOD__BOTTOM_NAVIGATION_ID,
  MOD__BOTTOM_RESOURCE_MANAGER_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
  MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
  MOD__STATUS_PORTS_ID,
} from "@/config/definitions/mod-ids";
import {
  BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__HELP_TOOLTIP_ID,
  BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__STATS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID,
} from "@/config/definitions/ui-ids/bottom-navigation-ids";
import type { ValuePreview } from "@/vite-plus/inject/observability/value-preview";

type ViewNames = Readonly<{
  entry: string;
  overlays: Readonly<Record<string, string>>;
  parts?: Readonly<Record<string, string>>;
}>;

const UNROUTED_OVERLAY = "unrouted";

const VIEW_NAMES: ReadonlyMap<string, ViewNames> = new Map<string, ViewNames>([
  [
    MOD__BOTTOM_KEEP_AWAKE_ID,
    {
      entry: "KeepComputerAwakeButton",
      overlays: { "keep-awake-menu": "KeepComputerAwakeDropdownMenu" },
    },
  ],
  [
    MOD__STATUS_PORTS_ID,
    {
      entry: "PortsButton",
      overlays: { [UNROUTED_OVERLAY]: "PortsDropdownMenu" },
    },
  ],
  [
    MOD__BOTTOM_ATTENTION_ID,
    {
      entry: "AgentsAndUpdatesButton",
      overlays: {
        "attention-list": "AgentsAndUpdatesDropdownMenu",
        "cli-update-failure": "AgentsAndUpdatesUpdateFailedDialog",
      },
    },
  ],
  [
    MOD__BOTTOM_RESOURCE_MANAGER_ID,
    {
      entry: "ResourceManagerButton",
      overlays: {
        "resource-manager": "ResourceManagerDropdownMenu",
        "actions-menu": "ResourceManagerActionsDropdownMenu",
        "end-terminals-confirm": "ResourceManagerEndTerminalsDialog",
        "action-confirm": "ResourceManagerActionConfirmDialog",
        "space-manager": "ResourceManagerWorkspacesDialog",
      },
    },
  ],
  [
    MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
    {
      entry: "WorkspaceCleanupButton",
      overlays: { "cleanup-progress": "WorkspaceCleanupDropdownMenu" },
    },
  ],
  [
    MOD__BOTTOM_FLOATING_WORKSPACE_ID,
    {
      entry: "FloatingWorkspaceButton",
      overlays: { "floating-workspace-menu": "FloatingWorkspaceToggleDropdownMenu" },
    },
  ],
  [
    MOD__BOTTOM_NAVIGATION_ID,
    {
      entry: "Navigation",
      overlays: { "usage-stats": "StatsDialog" },
      parts: {
        [BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID]: "AgentsSettingsButton",
        [BOTTOM_NAVIGATION__STATS_TOOLTIP_ID]: "StatsButton",
        [BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID]: "TasksButton",
        [BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID]: "SettingsButton",
        [BOTTOM_NAVIGATION__HELP_TOOLTIP_ID]: "HelpButton",
        divider: "Divider",
      },
    },
  ],
  [
    MOD__BOTTOM_STATUS_BAR_ID,
    {
      entry: "StatusBarButton",
      overlays: {
        "provider-detail": "StatusBarProviderUsageDropdownMenu",
        "visibility-menu": "StatusBarVisibilityDropdownMenu",
        "codex-reset-confirm": "StatusBarCodexResetDialog",
      },
    },
  ],
]);

function previewText(value: string | undefined): string | undefined {
  return value?.startsWith('"') ? (JSON.parse(value) as string) : undefined;
}

export function displayName(roleId: string, props: ValuePreview = {}): string | undefined {
  const names = VIEW_NAMES.get(roleId);
  if (!names) return undefined;
  if (!isOverlayView(props)) return names.entry;
  return names.overlays[previewText(props.route) ?? UNROUTED_OVERLAY];
}

export function isOverlayView(props: ValuePreview = {}): boolean {
  return props.overlay !== undefined;
}

export function showsParts(roleId: string): boolean {
  return VIEW_NAMES.get(roleId)?.parts !== undefined;
}

export function partName(
  roleId: string,
  row: Readonly<{ label: string; semanticId?: string }>,
): string | undefined {
  const parts = VIEW_NAMES.get(roleId)?.parts;
  return parts?.[row.semanticId ?? row.label];
}
