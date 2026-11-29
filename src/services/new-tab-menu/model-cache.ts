import { NEW_TAB_MENU__MODEL_CACHE_TTL_MS } from "../../config/system-settings/new-tab-menu.js";

export type ModelRow = { id: string; label: string };

type ModelCacheEntry = { at: number; models: ModelRow[] };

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

const probesInFlight = new Map<string, Promise<ModelRow[] | undefined>>();

export function probeModels(
  key: string,
  probe: () => Promise<ModelRow[] | undefined>,
): Promise<ModelRow[] | undefined> {
  const running = probesInFlight.get(key);
  if (running) return running;
  const started = probe()
    .then((models) => {
      if (models) rememberModels(key, models);
      return models;
    })
    .finally(() => probesInFlight.delete(key));
  probesInFlight.set(key, started);
  return started;
}
