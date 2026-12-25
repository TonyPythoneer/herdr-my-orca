import { exec } from "herdr";
import { errorMessage } from "@/app/services/agent/option-json";
import { parseModels, type AgentSpec, type ModelEntry } from "@/app/services/agent/agent-launch";
import {
  AGENT_CLI__TIMEOUT_MS,
  MODEL_CATALOG__EMPTY_MAX_RETRIES,
  MODEL_CATALOG__EMPTY_RETRY_BASE_MS,
  MODEL_CATALOG__TTL_MS,
} from "@/settings/system-settings/agent-launch-policy";
import { MODEL_CATALOG__SCHEMA_VERSION } from "@/settings/definitions/agent-launch-storage";

export type CatalogModel = ModelEntry;
export type CatalogEntry = {
  schema?: number;
  version?: string | null;
  checkedAt?: number;
  models?: CatalogModel[];
};
export type SettingsFile = { catalog?: Record<string, CatalogEntry> } & Record<string, unknown>;
export const catalogEntry = (all: SettingsFile, key: string): CatalogEntry | undefined =>
  all.catalog?.[key];
export const currentCatalogModels = (
  cached: CatalogEntry | undefined,
): CatalogModel[] | null | undefined =>
  cached?.schema === MODEL_CATALOG__SCHEMA_VERSION ? cached.models : null;
export const isFresh = (
  cached: CatalogEntry | undefined,
  cachedModels: CatalogModel[] | null | undefined,
): boolean =>
  Boolean(cachedModels) &&
  typeof cached?.checkedAt === "number" &&
  Date.now() - cached.checkedAt < MODEL_CATALOG__TTL_MS;

export const modelListErrorMessage = (error: unknown): string =>
  `Could not list models: ${errorMessage(error)}`;

export function catalogModelsEqual(
  current: readonly CatalogModel[] | null | undefined,
  next: readonly CatalogModel[] | null | undefined,
): boolean {
  if (current == null || next == null) return current == null && next == null;
  if (current.length !== next.length) return false;
  return current.every((model, index) => {
    const other = next[index];
    return (
      model.id === other.id &&
      model.label === other.label &&
      (model.fallbackEffort ?? "") === (other.fallbackEffort ?? "") &&
      model.efforts.length === other.efforts.length &&
      model.efforts.every((effort, effortIndex) => effort === other.efforts[effortIndex]) &&
      Boolean(model.fast) === Boolean(other.fast) &&
      model.group === other.group &&
      Boolean(model.free) === Boolean(other.free)
    );
  });
}

export async function fetchAgentCLIVersion(command: string): Promise<string> {
  const { stdout } = await exec("zsh", ["-lic", `${command} --version`], {
    timeout: AGENT_CLI__TIMEOUT_MS,
  });
  return (stdout.trim().split("\n").pop() as string).trim();
}

export const defaultCatalogModels = (spec: AgentSpec): CatalogModel[] | null =>
  spec.models.default
    ? [{ id: "", label: spec.models.default, efforts: [], fallbackEffort: "" }]
    : null;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchAgentCLIModels(
  spec: AgentSpec,
  sleep: (ms: number) => Promise<void> = wait,
): Promise<CatalogModel[]> {
  const first = defaultCatalogModels(spec) ?? [];
  for (let attempt = 0; ; attempt += 1) {
    try {
      const { stdout } = await exec("zsh", ["-lic", spec.models.shell], {
        timeout: AGENT_CLI__TIMEOUT_MS,
      });
      const models = [...first, ...parseModels(spec.models.parser, stdout)];
      if (models.length || attempt >= MODEL_CATALOG__EMPTY_MAX_RETRIES) return models;
    } catch (error) {
      if (first.length && !spec.models.required) return first;
      throw error;
    }
    await sleep(MODEL_CATALOG__EMPTY_RETRY_BASE_MS * 2 ** attempt);
  }
}

export async function discoverModelCatalog(
  spec: AgentSpec,
  defaultVersion: string | null,
  listModels: () => Promise<CatalogModel[]>,
): Promise<{ version: string | null; models: CatalogModel[] }> {
  const [version, models] = await Promise.all([
    fetchAgentCLIVersion(spec.command).catch(() => defaultVersion),
    listModels(),
  ]);
  if (!models.length) throw new Error("no models available");
  return { version, models };
}
