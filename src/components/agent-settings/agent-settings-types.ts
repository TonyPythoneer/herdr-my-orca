import type { Program } from "herdr";
import type { InputState, ScrollHandle, TextareaState } from "gpui-base";
import type { Context, NativeElement } from "gpui-kit";
import type { InstallMethod } from "../../services/agent-settings/install.js";
import type {
  Permissions,
  PermissionChoice,
  StoredPermission,
} from "../../services/agent-settings/permissions.js";
import type { ProviderConfigRecord } from "../../services/model-providers/codex-provider.js";

export type KnownAgent = Program & { run: string[]; installed: boolean };
export type AgentRowInfo = {
  override: string[] | null;
  customized: boolean;
  defaultCmd: string[] | null;
  builtin: boolean;
  homepage: string | null;
  entryError: string | null;
  supports: boolean;
  permission: StoredPermission;
};
export type AgentSettingRow = KnownAgent &
  AgentRowInfo & {
    permissionOverride: boolean;
    enabled: boolean;
  };
export type UnofficialAgentRow = {
  key: "freebuff";
  name: string;
  icon: string;
  run: string[];
  installed: boolean | undefined;
  enabled: boolean;
  supports: false;
  homepage: string;
  permission: StoredPermission;
  permissionOverride: false;
};
export type AgentToggleRow = {
  key: string;
  name: string;
  installed: boolean | undefined;
  enabled: boolean;
};
export type AgentRows = {
  installed: AgentSettingRow[];
  available: AgentSettingRow[];
  all: AgentSettingRow[];
};
export type AgentEditor = {
  command: InputState;
  args: TextareaState;
  originalArgs: string[];
  dirty: boolean;
  error: string | null;
  conflict: boolean;
  force: boolean;
};
export type ProviderRecord = ProviderConfigRecord;
export type ProviderCard = {
  id: string | null;
  retired: boolean;
  open: boolean;
  touched: boolean;
  testing: boolean;
  status: { tone: string; text: string } | null;
  replacing: boolean;
  reveal: boolean;
  autoName: string;
  iconWork: Promise<void>;
  name: InputState;
  host: InputState;
  key: InputState;
  link: InputState;
  fetched: { link?: string; path: string };
};
export type NpmStatus =
  | { method: null; managed: false; path?: null; npm?: undefined; root?: null; real?: null }
  | {
      method: InstallMethod;
      managed: false;
      path?: string | null;
      npm?: string;
      root?: string | null;
      real?: string | null;
    }
  | { method: InstallMethod; managed: true; path: string; npm: string; root: string; real: string };
export type ConfirmUninstallRequest = {
  key: string;
  phase: "confirm";
  message: string;
  status: Extract<NpmStatus, { managed: true }>;
};
export type UninstallRequest =
  | ConfirmUninstallRequest
  | { key: string; phase: "checking" | "running" | "error"; message: string; status?: NpmStatus };
export type AgentAction = {
  key: string;
  kind: "uninstall";
  phase: string;
  message: string;
};
export type PermissionNotice = {
  text: string;
  tone: "blocked" | "muted" | "done";
  retry?: ((cx: import("gpui-kit").Context) => unknown) | null;
};
export type ProviderHealth = {
  state: "unknown" | "checking" | "healthy" | "unhealthy";
  checkedAt?: number | string | Date;
  models?: unknown[];
  error?: string;
};
export type LiteLLMStatus = {
  error?: string;
  enabled?: boolean;
  hasApiKey?: boolean;
  remote?: {
    usable?: boolean;
    healthy?: boolean;
    models: unknown[];
    error?: string;
    configured?: boolean;
  };
  local?: GatewayLocalStatus;
};
export type GatewayQuickstartStatus = {
  usable?: boolean;
  installed?: boolean;
  version?: string;
  cli?: string;
  error?: string;
};
export type GatewayLocalStatus = {
  healthy?: boolean;
  usable?: boolean;
  running?: boolean;
  installed?: boolean;
  cli?: string;
  quickstart?: GatewayQuickstartStatus;
  error?: string;
};
export type ProviderSettings = Record<string, ProviderRecord>;
export type DiskRead = {
  known: KnownAgent[] | null;
  failure: unknown;
  programs: string | null | undefined;
  manager: string | null | undefined;
};
export type ProviderLinkInfo = Extract<
  ReturnType<typeof import("../../services/model-providers/codex-provider.js").linkInfo>,
  { link: string }
>;
export type ProviderInput =
  | { error: string }
  | { host: string; key: string; info: ProviderLinkInfo; name: string };
export type ProviderSaveInput = {
  name: string;
  host: string;
  key: string;
  link: string;
  models: string[];
  modelInfo: Record<string, import("../../services/model-providers/codex-provider.js").ModelInfo>;
};
export type SavedProvider = {
  id: string;
  record: ProviderRecord & { models: unknown[]; verifiedAt: string };
  error: string | null;
};
export type HarnessController = InstanceType<
  ReturnType<typeof import("../agent-launch/agent-config-view.js").createAgentConfigClass>
>;
export type AgentSettingsState = {
  handle: ReturnType<import("gpui-kit").Context["focus_handle"]>;
  width: number;
  agents: KnownAgent[] | null;
  programsText: string | null | undefined;
  managerText: string | null | undefined;
  programsError: string | null;
  managerError: string | null;
  writeError: string | null;
  disabled: Set<string>;
  permissions: Permissions;
  herdrEnv: boolean;
  herdrEnvSaving: boolean;
  permissionOpen: string | null;
  permissionNotice: PermissionNotice | null;
  expanded: Set<string>;
  editors: Map<string, AgentEditor>;
  focusKey: string | null;
  installedScroll: ScrollHandle;
  availableScroll: ScrollHandle;
  railSelection: string;
  harnesses: Map<string, HarnessController | { initError: string }>;
  harnessPending: Set<string>;
  typing: boolean;
  loading: boolean;
  refreshing: boolean;
  detectionError: string | null;
  freshWarning: string | null;
  lastChecked: number | null;
  pendingProgramsText: string | null | undefined;
  externalConflict: boolean;
  savedKey: string | null;
  shell: string | null;
  refreshGen: number;
  action: AgentAction | null;
  uninstall: UninstallRequest | null;
  providers: ProviderSettings;
  providersError: string | null;
  litellmEnabled: boolean;
  litellmMode: "local" | "remote" | "quickstart";
  litellmBusy: boolean;
  litellmError: string | null;
  litellmStatus: LiteLLMStatus | null;
  litellmCheckedAt: number | null;
  litellmHasApiKey: boolean;
  litellmReplaceKey: boolean;
  litellmRemoteDirty: boolean;
  litellmHost: InputState;
  litellmApiKey: InputState;
  litellmLoadingHost: boolean;
  cards: Map<string, ProviderCard>;
  selectedProviderId: string | null;
  selectedProviderBeforeAdd: string | null;
  providerHealth: Map<string, ProviderHealth>;
  providerChecks: Set<string>;
  adding: ProviderCard | null;
  addRequested: boolean;
  providerText: string | null | undefined;
  providerWrittenAt: number;
  providersPage: boolean;
  newProviderCard: ProviderCard | null;
  freebuffInstalled: boolean | undefined;
  fromCache: boolean;
  pendingPermissions: Permissions | null;
  pendingRuns?: Map<string, string[]>;
  permissionActive: number;
  persistFailed: boolean;
  persisting: number;
  writeChain?: Promise<void>;
};

export type AgentSettingsViewOwner = AgentSettingsState & {
  allRows(): AgentRows;
  anyDirty(): boolean;
  button(
    id: string,
    label: string,
    t: import("./parts.js").PartsTheme,
    onClick: (event: unknown, cx: Context) => void,
    options?: {
      disabled?: boolean;
      height?: number;
      px?: number;
      primary?: boolean;
      color?: import("gpui-base").ColorTokens["foreground"];
      size?: number;
    },
  ): NativeElement;
  catalog(
    rows: AgentSettingRow[],
    t: import("./parts.js").PartsTheme,
    listName: "installed" | "available",
  ): NativeElement;
  currentPermissions(rows?: AgentSettingRow[]): Permissions;
  cancelEdit(row: AgentSettingRow, cx: Context): void;
  cancelNewCard(card: ProviderCard, cx: Context): boolean;
  cancelUninstall(cx: Context): void;
  commandLine(
    row: AgentSettingRow,
    t: import("./parts.js").PartsTheme,
    quiet: boolean,
  ): NativeElement;
  confirmUninstall(row: AgentSettingRow, cx: Context): void;
  deleteProvider(card: ProviderCard, cx: Context): Promise<void>;
  editor(
    row: AgentSettingRow,
    editor: AgentEditor,
    t: import("./parts.js").PartsTheme,
  ): NativeElement;
  ensureEditor(row: AgentSettingRow): AgentEditor;
  linkChanged(card: ProviderCard, cx: Context): Promise<void>;
  providerCard(card: ProviderCard, t: import("./parts.js").PartsTheme): NativeElement;
  providerHealthState(id: string): ProviderHealth;
  refreshProviderHealth(id: string, cx?: Context): Promise<void>;
  reloadRow(row: AgentSettingRow, cx: Context): void;
  requestUninstall(row: AgentSettingRow, cx: Context): void;
  reset(row: AgentSettingRow, cx: Context): Promise<void>;
  save(row: AgentSettingRow, cx: Context): Promise<void>;
  saveCard(card: ProviderCard, cx: Context): Promise<void>;
  setAgentPermission(
    row: AgentSettingRow,
    choice: PermissionChoice | "default",
    cx: Context,
  ): Promise<boolean>;
  toggleExpand(row: AgentSettingRow, cx: Context): void;
  uninstallSection(row: AgentSettingRow, t: import("./parts.js").PartsTheme): NativeElement;
  modelProvidersCard(t: import("./parts.js").PartsTheme): NativeElement;
  agentDetail(
    row: AgentSettingRow | UnofficialAgentRow,
    t: import("./parts.js").PartsTheme,
    cx: Context,
  ): NativeElement;
  onKey(event: { key?: string }, cx: Context): boolean;
  onPermissionKey(key: string, cx: Context): boolean;
  permissionsCard(rows: AgentSettingRow[], t: import("./parts.js").PartsTheme): NativeElement;
  refresh(cx: Context): void;
  refreshLiteLLMStatus(cx: Context): Promise<void>;
  reloadAllFromDisk(rows: AgentSettingRow[], cx: Context): void;
  saveRemoteLiteLLM(cx: Context): void;
  setDefaultPermission(choice: PermissionChoice, cx: Context): Promise<boolean>;
  setHerdrEnv(enabled: boolean, cx: Context): void;
  setLiteLLMMode(mode: AgentSettingsState["litellmMode"], cx: Context): void;
  setPermissionMenu(id: string, open: boolean, cx: Context): void;
  showCardStatus(
    card: ProviderCard,
    cx: Context | null | undefined,
    tone: string,
    text: string,
  ): void;
  showTerminals(): void;
  toggleLiteLLM(cx: Context): void;
  toggle(row: AgentToggleRow, t: import("./parts.js").PartsTheme): NativeElement;
  unofficialRow(t: import("./parts.js").PartsTheme, installed: boolean): NativeElement;
  unofficialRows(): UnofficialAgentRow[];
};
