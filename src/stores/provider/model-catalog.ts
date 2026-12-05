import { exec } from "herdr";
import { errorMessage } from "../../services/agent/option-json.js";
import { parseModels, type AgentSpec, type ModelEntry } from "../../services/agent/agent-launch.js";
import {
  AGENT_CLI__TIMEOUT_MS,
  MODEL_CATALOG__TTL_MS,
} from "../../config/system-settings/agent-launch-policy.js";
import { MODEL_CATALOG__SCHEMA_VERSION } from "../../config/definitions/agent-launch-storage.js";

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

export async function fetchAgentCLIVersion(command: string): Promise<string> {
  const { stdout } = await exec("zsh", ["-lic", `${command} --version`], {
    timeout: AGENT_CLI__TIMEOUT_MS,
  });
  return (stdout.trim().split("\n").pop() as string).trim();
}

export async function fetchAgentCLIModels(spec: AgentSpec): Promise<CatalogModel[]> {
  const first: CatalogModel[] = spec.models.default
    ? [{ id: "", label: spec.models.default, efforts: [], fallbackEffort: "" }]
    : [];
  try {
    const { stdout } = await exec("zsh", ["-lic", spec.models.shell], {
      timeout: AGENT_CLI__TIMEOUT_MS,
    });
    return [...first, ...parseModels(spec.models.parser, stdout)];
  } catch (error) {
    if (first.length) return first;
    throw error;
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
