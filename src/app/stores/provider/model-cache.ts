import { exec, home, readTextFile } from "herdr";
import { parseModels } from "@/app/services/agent/agent-launch";
import { DEEPAI_CODE__MODELS_FILE } from "@/settings/definitions/deepai-code";
import { AGENT_CLI__TIMEOUT_MS } from "@/settings/system-settings/agent-launch-policy";
import {
  NEW_TAB_MENU__MODEL_SPECS,
  type NewTabModelRow,
} from "@/settings/definitions/new-tab-models";
import { NEW_TAB_MENU__MODEL_CACHE_TTL_MS } from "@/settings/system-settings/new-tab-menu-policy";

export type ModelRow = NewTabModelRow;

type ModelCacheEntry = { at: number; models: ModelRow[] };
type RawModel = { selector?: string; provider?: string; id?: string; name?: string };

const INSTALL_DIRS = [
  ".bun/bin",
  ".local/bin",
  ".volta/bin",
  ".asdf/shims",
  ".local/share/mise/shims",
  ".local/share/pnpm",
  ".yarn/bin",
  "Library/pnpm",
];

const MODEL_CACHE_STORAGE_KEY = "new-menu.models.v1";

export function cachedModels(key: string): ModelRow[] | null {
  try {
    const hit = (
      JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}") as Record<
        string,
        ModelCacheEntry
      >
    )[key];
    return hit && Date.now() - hit.at < NEW_TAB_MENU__MODEL_CACHE_TTL_MS ? hit.models : null;
  } catch {
    return null;
  }
}

export function rememberModels(key: string, models: ModelRow[]): void {
  try {
    const all = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}") as Record<
      string,
      ModelCacheEntry
    >;
    all[key] = { at: Date.now(), models };
    localStorage.setItem(MODEL_CACHE_STORAGE_KEY, JSON.stringify(all));
  } catch {}
}

const checksInFlight = new Map<string, Promise<ModelRow[] | undefined>>();

async function agentExec(command: string, args: string[]): Promise<{ stdout: string }> {
  let first: unknown;
  for (const program of [command, ...INSTALL_DIRS.map((dir) => `${home()}/${dir}/${command}`)]) {
    try {
      return await exec(program, args, { timeout: AGENT_CLI__TIMEOUT_MS });
    } catch (error) {
      first ??= error;
    }
  }
  throw first;
}

async function checkOmpModels(): Promise<ModelRow[]> {
  const { stdout } = await agentExec("omp", ["models", "--json"]);
  const start = stdout.indexOf("{");
  const end = stdout.lastIndexOf("}");
  if (start === -1 || end <= start) return [];
  const rows = (JSON.parse(stdout.slice(start, end + 1)) as { models?: RawModel[] }).models;
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((model) => {
    const id =
      model?.selector || (model?.provider && model.id ? `${model.provider}/${model.id}` : "");
    return !id || id === "default" ? [] : [{ id, label: model.name || model.id || id }];
  });
}

async function checkAgyModels(): Promise<ModelRow[]> {
  const { stdout } = await agentExec("agy", ["models"]);
  return stdout.split("\n").flatMap((line) => {
    const [id, label] = line.split("\t");
    return id && label?.trim() ? [{ id: id.trim(), label: label.trim() }] : [];
  });
}

async function checkDeepaiModels(): Promise<ModelRow[]> {
  const text = await readTextFile(`${home()}/${DEEPAI_CODE__MODELS_FILE}`);
  if (text === null) throw new Error("no deepai-code models file");
  return parseModels("deepaiCatalog", text).map(({ id, label }) => ({ id, label }));
}

const MODEL_CHECKS = { agy: checkAgyModels, deepai: checkDeepaiModels, omp: checkOmpModels };

async function readModels(key: string): Promise<ModelRow[] | undefined> {
  const check = NEW_TAB_MENU__MODEL_SPECS[key]?.check;
  return check ? MODEL_CHECKS[check]() : undefined;
}

export function checkModels(key: string): Promise<ModelRow[] | undefined> {
  const running = checksInFlight.get(key);
  if (running) return running;
  const started = readModels(key)
    .then((models) => {
      if (models) rememberModels(key, models);
      return models;
    })
    .finally(() => checksInFlight.delete(key));
  checksInFlight.set(key, started);
  return started;
}
