import type { Context, MouseButtonEvent } from "gpui-kit";
import type { VirtualListScrollHandle } from "gpui-base";
import { LIST_ITEM, viewportHeight } from "@/app/components/list-viewport";
import {
  AGENT_LAUNCH_OPTIONS__MODEL_FAVORITE_TOGGLE_HIT_WIDTH_PX,
  AGENT_LAUNCH_OPTIONS__MODEL_VISIBILITY_TOGGLE_HIT_WIDTH_PX,
} from "@/settings/ui-settings/agent-launch-options";
import type { Model } from "@/app/runtime/model";
import type { CatalogModel } from "@/app/stores/provider/model-catalog";

export type ModelListOptions = {
  models: CatalogModel[];
  selectedModel: string | null;
  hidden: Set<string>;
  favorites: Set<string>;
  showHidden: boolean;
  hotTip: string | null;
  refreshing: boolean;
  isSettingsSurface: boolean;
  searchInput: Model;
  searchId: string;
  scroll: VirtualListScrollHandle;
  onClearSearch: (cx: Context) => void;
  onHoverTip: (optionId: string, hovered: boolean, cx: Context) => void;
  onRefresh: (cx: Context) => void;
  onListPress: (event: MouseButtonEvent, cx: Context) => void;
  onItemClick: (key: string, cx: Context) => void;
};

export type ModelListRow = { kind: "model"; model: CatalogModel } | { kind: "hiddenHeader" };

export type ModelClassification = {
  hasFree: boolean;
  free: CatalogModel[];
  paid: CatalogModel[];
  byGroup: Record<string, CatalogModel[]>;
};

export function modelHasFreeToken(model: CatalogModel): boolean {
  const tokens = `${model.id} ${model.label}`.toLowerCase().split(/[^a-z0-9]+/);
  return tokens.some((token) => token === "free");
}

export function modelIsFree(model: CatalogModel): boolean {
  if (model.group) return model.group === "free";
  if (model.free !== undefined) return model.free;
  return modelHasFreeToken(model);
}

export function resolvedModelGroup(model: CatalogModel): string {
  if (model.group) return model.group;
  if (model.free !== undefined) return model.free ? "free" : "paid";
  return modelHasFreeToken(model) ? "free" : "paid";
}

export function classifyCatalogModels(
  models: readonly CatalogModel[] | null | undefined,
): ModelClassification {
  const byGroup: Record<string, CatalogModel[]> = {};
  for (const model of models ?? []) {
    const group = resolvedModelGroup(model);
    const bucket = byGroup[group] ?? [];
    bucket.push(model);
    byGroup[group] = bucket;
  }
  const free = byGroup["free"] ?? [];
  return {
    hasFree: free.length > 0,
    free,
    paid: byGroup["paid"] ?? [],
    byGroup,
  };
}

export function filterModelsBySearch(
  models: readonly CatalogModel[],
  query: string | null | undefined,
): CatalogModel[] {
  const needle = query?.trim().toLowerCase() ?? "";
  if (!needle) return [...models];
  return models.filter(
    (model) =>
      model.label.toLowerCase().includes(needle) || model.id.toLowerCase().includes(needle),
  );
}

export function modelListRows(
  models: readonly CatalogModel[],
  hidden: ReadonlySet<string>,
  showHidden: boolean,
  favorites: ReadonlySet<string> = new Set(),
): ModelListRow[] {
  const seen = new Set<string>();
  const unique = models.filter((model) => !seen.has(model.id) && seen.add(model.id));
  const favoritesFirst = [
    ...unique.filter((model) => favorites.has(model.id)),
    ...unique.filter((model) => !favorites.has(model.id)),
  ];
  const visible = favoritesFirst.filter((model) => !hidden.has(model.id));
  const hiddenModels = favoritesFirst.filter((model) => hidden.has(model.id));
  return [
    ...visible.map((model): ModelListRow => ({ kind: "model", model })),
    ...(hiddenModels.length ? [{ kind: "hiddenHeader" } as ModelListRow] : []),
    ...(showHidden ? hiddenModels.map((model): ModelListRow => ({ kind: "model", model })) : []),
  ];
}

export const MODEL_LIST_SEPARATOR_HEIGHT_PX = 1;

export function modelListFrameHeightPx(rowCount: number): number {
  return (
    LIST_ITEM.height +
    LIST_ITEM.gap +
    MODEL_LIST_SEPARATOR_HEIGHT_PX +
    LIST_ITEM.gap +
    viewportHeight(rowCount, LIST_ITEM.height, LIST_ITEM.gap)
  );
}

export function modelListRowKey(row: ModelListRow | undefined, index: number): string {
  if (!row) return String(index);
  return row.kind === "hiddenHeader" ? "hidden" : `model-${row.model.id}`;
}

export type ModelListClick =
  | { kind: "select"; model: CatalogModel }
  | { kind: "toggleVisibility"; model: CatalogModel }
  | { kind: "toggleFavorite"; model: CatalogModel }
  | { kind: "toggleHidden" };

export function modelListClick(
  rows: readonly ModelListRow[],
  key: string,
  onVisibilityToggle: boolean,
  onFavoriteToggle = false,
): ModelListClick | null {
  const row = rows.find((candidate, index) => modelListRowKey(candidate, index) === key);
  if (!row) return null;
  if (row.kind === "hiddenHeader") return { kind: "toggleHidden" };
  if (onFavoriteToggle) return { kind: "toggleFavorite", model: row.model };
  return { kind: onVisibilityToggle ? "toggleVisibility" : "select", model: row.model };
}

function pressFromRightPx(event: MouseButtonEvent): number | null {
  if (!event.local_position || !event.bounds) return null;
  return event.bounds.width - event.local_position.x;
}

export function pressOnFavoriteToggle(event: MouseButtonEvent, zoom: number): boolean {
  const fromRightPx = pressFromRightPx(event);
  return (
    fromRightPx !== null &&
    fromRightPx <= AGENT_LAUNCH_OPTIONS__MODEL_FAVORITE_TOGGLE_HIT_WIDTH_PX * zoom
  );
}

export function pressOnVisibilityToggle(event: MouseButtonEvent, zoom: number): boolean {
  const fromRightPx = pressFromRightPx(event);
  if (fromRightPx === null) return false;
  const favoritePx = AGENT_LAUNCH_OPTIONS__MODEL_FAVORITE_TOGGLE_HIT_WIDTH_PX * zoom;
  return (
    fromRightPx > favoritePx &&
    fromRightPx <= favoritePx + AGENT_LAUNCH_OPTIONS__MODEL_VISIBILITY_TOGGLE_HIT_WIDTH_PX * zoom
  );
}
