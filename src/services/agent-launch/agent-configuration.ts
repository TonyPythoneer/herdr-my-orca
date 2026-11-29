import { appHome, exec, home, readTextFile, writeTextFile } from "herdr";
import {
  AGENT_CONFIGURATION_FILE,
  MODEL_GATEWAY_FILE,
} from "../../config/definitions/agent-launch-storage.js";
import {
  PROVIDER_FILE,
  parseProviderFile,
  serializeProviderFile,
  validateHost,
  writeProviderFile,
  type Provider,
} from "../model-providers/codex-provider.js";
import { errorMessage } from "./option-json.js";
import type { SettingsFile } from "./model-catalog.js";

export function parseManagerSettings(text: string | null): {
  disabled: Set<string>;
  herdrEnv: boolean;
} {
  try {
    const saved = JSON.parse(text ?? "{}") as { disabled?: string[]; herdrEnv?: boolean };
    return {
      disabled: new Set(
        Array.isArray(saved.disabled)
          ? saved.disabled.filter((key) => typeof key === "string")
          : [],
      ),
      herdrEnv: saved.herdrEnv !== false,
    };
  } catch {
    return { disabled: new Set(), herdrEnv: true };
  }
}

export const gatewayEnabled = (text: string | null): boolean => {
  try {
    return (JSON.parse(text as string) as { enabled?: unknown }).enabled === true;
  } catch {
    return false;
  }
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
  return gatewayEnabled(await readTextFile(gatewayFilePath()).catch(() => null));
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

export async function readProviderRecords(): Promise<Record<string, unknown>> {
  const text = await readTextFile(`${appHome()}/${PROVIDER_FILE}`).catch(() => null);
  return (parseProviderFile(text) as { providers?: Record<string, unknown> }).providers ?? {};
}

export async function rememberSelectedProviderModel(
  providerId: string,
  agentKey: string,
  model: unknown,
): Promise<void> {
  const file = `${appHome()}/${PROVIDER_FILE}`;
  const text = await readTextFile(file).catch(() => null);
  const parsed = parseProviderFile(text) as {
    providers?: Record<string, { selectedModel?: Record<string, unknown> }>;
  };
  const record = parsed.providers?.[providerId];
  if (!record) return;
  record.selectedModel = { ...(record.selectedModel ?? {}), [agentKey]: model };
  try {
    await writeProviderFile(
      { appHome, exec, writeTextFile },
      serializeProviderFile(parsed.providers),
      text,
    );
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

export const providerFilePath = (): string => `${appHome()}/${PROVIDER_FILE}`;

export async function resolveLaunchProvider(
  providerId: string,
): Promise<{ provider: Provider; record: Provider } | null> {
  const file = providerFilePath();
  const providers =
    (
      parseProviderFile(await readTextFile(file).catch(() => null)) as {
        providers?: Record<string, Provider>;
      }
    ).providers ?? {};
  const record = providers[providerId];
  if (!record || "error" in validateHost(record.host)) return null;
  return { provider: { ...record, id: providerId, configPath: file }, record };
}
