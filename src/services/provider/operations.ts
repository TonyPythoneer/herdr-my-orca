import { appHome, exec, writeTextFile } from "herdr";
import {
  AGENT_SETTINGS__CURL_MAX_SECONDS,
  AGENT_SETTINGS__CURL_TIMEOUT_MS,
} from "../../config/system-settings/agent-settings-timeouts.js";
import {
  judgeModels,
  parseProviderFile,
  serializeProviderFile,
  slugId,
  type ModelInfo,
  type ProviderConfigRecord,
} from "../../apis/agents/codex-provider.js";
import {
  ownedProviderIcon,
  readProvidersText,
  removeSettingsFile,
  writeProvidersText,
} from "../../storage/disk/agent-settings.js";

export type ProviderSaveInput = {
  name: string;
  host: string;
  key: string;
  link: string;
  models: string[];
  modelInfo: Record<string, ModelInfo>;
};

type StoredProvider = ProviderConfigRecord & { models: unknown[]; verifiedAt: string };

export type SavedProvider = {
  id: string;
  record: StoredProvider;
  error: string | null;
};

type ProviderMap = Record<string, ProviderConfigRecord>;
type ProviderFile = { text: string | null; providers: ProviderMap };
type ProviderFailure = { ok: false; error: string };
export type ProviderMutation =
  | { ok: true; id: string; record: ProviderConfigRecord; providers: ProviderMap; text: string }
  | ProviderFailure;
type ProviderUpsert =
  | { ok: true; id: string; record: StoredProvider; providers: ProviderMap; text: string }
  | ProviderFailure;

async function readProviderFile(): Promise<ProviderFile | ProviderFailure> {
  const text = await readProvidersText();
  const parsed = parseProviderFile(text);
  if ("error" in parsed) return { ok: false, error: parsed.error };
  return { text: text ?? null, providers: parsed.providers };
}

async function commitProviders(
  file: ProviderFile,
  providers: ProviderMap,
): Promise<{ text: string } | ProviderFailure> {
  const text = serializeProviderFile(providers);
  try {
    await writeProvidersText(text, file.text);
  } catch {
    return { ok: false, error: "Could not write model-providers.json." };
  }
  return { text };
}

async function upsertProvider(
  file: ProviderFile,
  id: string,
  input: ProviderSaveInput,
  iconPath: string,
): Promise<ProviderUpsert> {
  const previous = Object.hasOwn(file.providers, id) ? file.providers[id] : null;
  const record = {
    name: input.name,
    host: input.host,
    apiKey: input.key,
    link: input.link,
    iconPath,
    verifiedAt: new Date().toISOString(),
    models: input.models,
    modelInfo: input.modelInfo,
    selectedModel: previous?.selectedModel ?? {},
  };
  const providers = { ...file.providers, [id]: record };
  const committed = await commitProviders(file, providers);
  if ("error" in committed) return committed;
  const stale = ownedProviderIcon(previous?.iconPath);
  if (stale && stale !== iconPath) await removeSettingsFile(stale);
  return { ok: true, id, record, providers, text: committed.text };
}

export async function addProviderRecord(
  input: ProviderSaveInput,
  iconPath: string,
): Promise<ProviderUpsert> {
  const file = await readProviderFile();
  if ("error" in file) return file;
  return upsertProvider(file, slugId(input.name, Object.keys(file.providers)), input, iconPath);
}

export async function updateProviderRecord(
  id: string,
  input: ProviderSaveInput,
  iconPath: string,
): Promise<ProviderUpsert> {
  const file = await readProviderFile();
  if ("error" in file) return file;
  return upsertProvider(file, id, input, iconPath);
}

export async function deleteProviderRecord(
  id: string,
  fetchedIconPath: string,
): Promise<ProviderMutation> {
  const file = await readProviderFile();
  if ("error" in file) return file;
  if (!Object.hasOwn(file.providers, id)) return { ok: false, error: "No provider is saved." };
  const record = file.providers[id];
  const providers = { ...file.providers };
  delete providers[id];
  const committed = await commitProviders(file, providers);
  if ("error" in committed) return committed;
  for (const path of new Set([record.iconPath, fetchedIconPath])) {
    const stale = ownedProviderIcon(path);
    if (stale) await removeSettingsFile(stale);
  }
  return { ok: true, id, record, providers, text: committed.text };
}

export async function testProviderModels(
  host: string | undefined,
  key: string | undefined,
): Promise<ReturnType<typeof judgeModels>> {
  if (/[\r\n]/.test(String(key))) return judgeModels(0, "");
  const made = await exec("mktemp", ["-d", `${appHome()}/.provider-test.XXXXXX`], {
    timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS,
  }).catch(() => null);
  const dir = String(made?.stdout ?? "").trim();
  if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.provider-test.`))
    return judgeModels(0, "");
  const headers = `${dir}/headers`;
  try {
    await writeTextFile(headers, `Authorization: Bearer ${key}\n`, null);
    const privateFile = await exec("chmod", ["600", headers], {
      timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS,
    });
    if (privateFile.code !== 0) return judgeModels(0, "");
    const result = await exec(
      "curl",
      [
        "-q",
        "-sS",
        "--max-time",
        String(AGENT_SETTINGS__CURL_MAX_SECONDS),
        "-w",
        "\n%{http_code}",
        "-H",
        `@${headers}`,
        `${host}/models`,
      ],
      { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS },
    );
    const text = result.stdout ?? "";
    const cut = text.lastIndexOf("\n");
    const status = Number(text.slice(cut + 1).trim());
    return judgeModels(Number.isFinite(status) ? status : 0, text.slice(0, cut));
  } catch {
    return judgeModels(0, "");
  } finally {
    await exec("rm", ["-rf", dir]).catch(() => {});
  }
}
