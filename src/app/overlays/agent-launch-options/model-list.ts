import type { Context, Element } from "gpui-kit";
import type { CatalogModel } from "@/app/stores/provider/model-catalog";

export type ModelListOptions = {
  models: CatalogModel[];
  selectedModel: string | null;
  effort: string | null | undefined;
  hidden: Set<string>;
  showHidden: boolean;
  hotTip: string | null;
  refreshing: boolean;
  isSettingsSurface: boolean;
  groupFilter?: readonly (Element | null)[] | null;
  scrollArea: (id: string, rows: Element[], fixedHeight?: boolean, rowCount?: number) => Element;
  onHoverTip: (optionId: string, hovered: boolean, cx: Context) => void;
  onSelect: (model: CatalogModel, effort: string | null | undefined, cx: Context) => void;
  onToggleVisibility: (id: string, cx: Context) => void;
  onToggleHidden: (cx: Context) => void;
  onRefresh: (cx: Context) => void;
  truncatedModelCount: number;
  onShowMoreModels: (cx: Context) => void;
};
