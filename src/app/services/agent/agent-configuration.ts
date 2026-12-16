import { appHome, home, readTextFile, writeTextFile } from "herdr";
import {
  AGENT_CONFIGURATION_FILE,
  MODEL_GATEWAY_FILE,
} from "@/settings/definitions/agent-launch-storage";
import {
  parseProviderFile,
  serializeProviderFile,
  validateHost,
  type ModelInfo,
  type Provider,
} from "@/app/apis/providers/model-provider";
import {
  PROVIDERS_PATH,
  readProvidersText,
  writeProvidersText,
} from "@/app/storage/disk/agent-settings";
import { parseLiteLLMSettings } from "@/app/apis/providers/litellm";
import { errorMessage } from "@/app/services/agent/option-json";
import {
  catalogEntry,
  currentCatalogModels,
  type CatalogEntry,
  type CatalogModel,
  type SettingsFile,
} from "@/app/stores/provider/model-catalog";

export type SavedAgentState = Record<string, unknown> & {
  model?: string | null;
  effort?: string | null;
  hidden?: string[];
  advancedArgumentsCollapsed?: boolean;
  preset?: Record<string, unknown>;
};
export const parseSavedAgentSettings = (
  snapshot: string | null,
  agentKey: string,
): { all: SettingsFile; saved: SavedAgentState } => {
  const all = JSON.parse(snapshot ?? "{}") as SettingsFile;
  return { all, saved: (all[agentKey] ?? {}) as SavedAgentState };
};
export async function readConfigurationWriteBase(
  file: string,
  snapshot: string | null,
  agentKey: string,
): Promise<{ all: SettingsFile; base: string | null }> {
  const base = await readTextFile(file);
  const all = JSON.parse(base ?? "{}") as SettingsFile;
  if (!all || typeof all !== "object" || Array.isArray(all))
    throw new Error("Invalid agent-config.json");
  const before = JSON.parse(snapshot ?? "{}") as SettingsFile;
  if (JSON.stringify(before[agentKey]) !== JSON.stringify(all[agentKey])) {
    throw new Error("This agent changed on disk. Reopen its settings before saving again.");
  }
  return { all, base };
}

export const settingsFilePath = (): string => `${appHome()}/${AGENT_CONFIGURATION_FILE}`;
export const gatewayFilePath = (): string => `${appHome()}/${MODEL_GATEWAY_FILE}`;

export const readSavedSettingsText = (): Promise<string | null> =>
  readTextFile(settingsFilePath()).catch(() => null);

export async function readGatewayEnabledFlag(): Promise<boolean> {
  const text = await readTextFile(gatewayFilePath()).catch(() => null);
  try {
    return parseLiteLLMSettings(text).enabled;
  } catch {
    return false;
  }
}

export type StoredAgentConfiguration = { snapshot: string | null; litellmEnabled: boolean };
export type LoadedAgentConfiguration = {
  snapshot: string | null;
  all: SettingsFile;
  saved: SavedAgentState;
  cached: CatalogEntry | undefined;
  cachedModels: CatalogModel[] | null | undefined;
};

export async function readStoredAgentConfiguration(): Promise<StoredAgentConfiguration> {
  const [snapshot, litellmEnabled] = await Promise.all([
    readSavedSettingsText(),
    readGatewayEnabledFlag(),
  ]);
  return { snapshot, litellmEnabled };
}

export function parseLoadedAgentConfiguration(
  snapshot: string | null,
  agentKey: string,
): LoadedAgentConfiguration {
  const { all, saved } = parseSavedAgentSettings(snapshot, agentKey);
  const cached = catalogEntry(all, agentKey);
  return { snapshot, all, saved, cached, cachedModels: currentCatalogModels(cached) };
}

export type SettingsSaveOutcome =
  | { saved: true; text: string }
  | { saved: false; error: string | null };

export async function saveSettingsMutation(input: {
  scoped: boolean;
  snapshot: string | null;
  agentKey: string;
  mutate: (all: SettingsFile) => void;
}): Promise<SettingsSaveOutcome> {
  let all: SettingsFile = {};
  let base = input.snapshot;
  if (input.scoped) {
    try {
      ({ all, base } = await readConfigurationWriteBase(
        settingsFilePath(),
        input.snapshot,
        input.agentKey,
      ));
    } catch (error) {
      return { saved: false, error: errorMessage(error) };
    }
  } else {
    try {
      all = JSON.parse(base ?? "{}") as SettingsFile;
    } catch {}
  }
  input.mutate(all);
  const text = `${JSON.stringify(all, null, 2)}\n`;
  try {
    await writeTextFile(settingsFilePath(), text, base);
    return { saved: true, text };
  } catch (error) {
    return { saved: false, error: input.scoped ? errorMessage(error) : null };
  }
}

export function mergeAgentFields(
  all: SettingsFile,
  agentKey: string,
  fields: Record<string, unknown>,
): void {
  all[agentKey] = { ...(all[agentKey] as SavedAgentState), ...fields };
}

export function mergeLaunchPreset(
  all: SettingsFile,
  agentKey: string,
  preset: Record<string, unknown>,
): void {
  const current = all[agentKey] as SavedAgentState | undefined;
  all[agentKey] = { ...current, preset: { ...current?.preset, ...preset } };
}

export function setCatalogEntry(
  all: SettingsFile,
  agentKey: string,
  entry: CatalogEntry | null,
): void {
  if (entry === null) {
    if (all.catalog) delete all.catalog[agentKey];
    return;
  }
  all.catalog = { ...all.catalog, [agentKey]: entry };
}

export async function readProviderRecords(): Promise<Record<string, unknown>> {
  const text = await readProvidersText();
  const parsed = parseProviderFile(text);
  return "providers" in parsed ? parsed.providers : {};
}

export async function rememberSelectedProviderModel(
  providerId: string,
  agentKey: string,
  model: unknown,
): Promise<void> {
  const text = await readProvidersText();
  const parsed = parseProviderFile(text);
  if (!("providers" in parsed)) return;
  const record = parsed.providers[providerId];
  if (!record) return;
  record.selectedModel = { ...(record.selectedModel ?? {}), [agentKey]: model };
  try {
    await writeProvidersText(serializeProviderFile(parsed.providers), text);
  } catch {}
}

export async function rememberModelVariant(
  model: string,
  effort: string | null | undefined,
): Promise<void> {
  const file = `${home()}/.local/state/opencode/model.json`;
  try {
    const current = await readTextFile(file).catch(() => null);
    const all = (current ? JSON.parse(current) : {}) as { variant?: Record<string, string> };
    const variant = all.variant && typeof all.variant === "object" ? all.variant : {};
    if (effort) variant[model] = effort;
    else delete variant[model];
    all.variant = variant;
    await writeTextFile(file, `${JSON.stringify(all, null, 2)}\n`, current);
  } catch {}
}

export const providerFilePath = (): string => PROVIDERS_PATH;

const isModelInfo = (value: unknown): value is ModelInfo =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export async function resolveLaunchProvider(
  providerId: string,
): Promise<{ provider: Provider; record: Provider } | null> {
  const file = providerFilePath();
  const parsed = parseProviderFile(await readProvidersText());
  if (!("providers" in parsed)) return null;
  const record = parsed.providers[providerId];
  if (!record) return null;
  const checked = validateHost(record.host);
  if ("error" in checked) return null;
  const provider: Provider = {
    configPath: file,
    host: checked.host,
    id: providerId,
    ...(typeof record.name === "string" ? { name: record.name } : {}),
    ...(Array.isArray(record.models)
      ? { models: record.models.filter((model): model is string => typeof model === "string") }
      : {}),
    ...(record.modelInfo && typeof record.modelInfo === "object"
      ? {
          modelInfo: Object.fromEntries(
            Object.entries(record.modelInfo).flatMap(([id, info]): [string, ModelInfo][] =>
              isModelInfo(info) ? [[id, info]] : [],
            ),
          ),
        }
      : {}),
  };
  return { provider, record: provider };
}

export type SettingsWriteOwner = {
  key: string;
  settingsContext: unknown;
  snapshot: string | null;
  saving: Promise<void> | null;
  settingsSaveError: string | null;
};

function applySettingsSaveOutcome(
  owner: Pick<SettingsWriteOwner, "snapshot" | "settingsSaveError">,
  outcome: SettingsSaveOutcome,
): void {
  if (outcome.saved) {
    owner.snapshot = outcome.text;
    owner.settingsSaveError = null;
  } else if (outcome.error !== null) {
    owner.settingsSaveError = outcome.error;
  }
}

export function enqueueSettingsWrite(
  owner: SettingsWriteOwner,
  mutate: (all: SettingsFile) => void,
): void {
  owner.saving = (owner.saving ?? Promise.resolve()).then(async () => {
    applySettingsSaveOutcome(
      owner,
      await saveSettingsMutation({
        scoped: Boolean(owner.settingsContext),
        snapshot: owner.snapshot,
        agentKey: owner.key,
        mutate,
      }),
    );
  });
}
