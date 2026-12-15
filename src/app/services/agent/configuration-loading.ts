import type { Context } from "gpui-kit";
import type {
  LoadedAgentConfiguration,
  SavedAgentState,
  StoredAgentConfiguration,
} from "@/app/services/agent/agent-configuration";
import { isFresh, type CatalogModel } from "@/app/stores/provider/model-catalog";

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
    if (loaded.cachedModels?.length) steps.applyCachedModels(loaded.cachedModels, loaded.saved, cx);
    const catalogCheck = isFresh(loaded.cached, loaded.cachedModels)
      ? undefined
      : steps.checkCatalog(cx, loaded);
    catalogCheck?.catch(() => {});
    await steps.applySaved(loaded.saved, cx);
    steps.markLoaded();
    await catalogCheck;
  } catch (error) {
    steps.reportError(error);
    cx.notify();
  }
}
