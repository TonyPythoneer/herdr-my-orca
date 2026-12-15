import { exec } from "herdr";
import { errorMessage } from "@/app/services/agent/option-json";
import { parseModels, type AgentSpec, type ModelEntry } from "@/app/services/agent/agent-launch";
import {
  AGENT_CLI__TIMEOUT_MS,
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

export async function fetchAgentCLIModels(spec: AgentSpec): Promise<CatalogModel[]> {
  const first = defaultCatalogModels(spec) ?? [];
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
