import type { Context } from "gpui-kit";
import type {
  LoadedAgentConfiguration,
  SavedAgentState,
  StoredAgentConfiguration,
} from "../../services/agent-launch/agent-configuration.js";
import { isFresh, type CatalogModel } from "../../services/agent-launch/model-catalog.js";

export type ConfigurationLoadSteps = {
  read(): Promise<StoredAgentConfiguration>;
  store(stored: StoredAgentConfiguration): void;
  parse(snapshot: string | null): LoadedAgentConfiguration;
  applySaved(saved: SavedAgentState, cx: Context): Promise<void>;
  markLoaded(): void;
  applyCachedModels(models: CatalogModel[], saved: SavedAgentState, cx: Context): void;
  checkCatalog(cx: Context, loaded: LoadedAgentConfiguration): Promise<void>;
  reportError(error: unknown): void;
};

export async function loadAgentConfiguration(
  steps: ConfigurationLoadSteps,
  cx: Context,
): Promise<void> {
  try {
    const stored = await steps.read();
    steps.store(stored);
    cx.notify();
    const loaded = steps.parse(stored.snapshot);
    await steps.applySaved(loaded.saved, cx);
    steps.markLoaded();
    if (loaded.cachedModels?.length) steps.applyCachedModels(loaded.cachedModels, loaded.saved, cx);
    if (isFresh(loaded.cached, loaded.cachedModels)) return;
    await steps.checkCatalog(cx, loaded);
  } catch (error) {
    steps.reportError(error);
    cx.notify();
  }
}
