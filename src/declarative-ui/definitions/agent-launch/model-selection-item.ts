import {
  PRODUCT_ASSET__EYE_OFF_SVG,
  PRODUCT_ASSET__EYE_ORCA_AGENT_FLYOUT_SVG,
} from "../../../config/definitions/product-assets.js";
import { div, svg, type Color, type Context, type Element } from "gpui-kit";
import { SelectionListItem } from "../../native/select.js";
import { selectionMark } from "../../extensions/selection-ui.js";
import type { CatalogModel } from "../../../services/agent-launch/model-catalog.js";

type ModelSelectionItemProps = {
  model: CatalogModel;
  isSelected: boolean;
  isHidden: boolean;
  theme: Record<string, Color> & { accent: Color; surface: Color; hover: Color };
  onSelect: (cx: Context) => void;
  onToggleVisibility: (cx: Context) => void;
  itemIdPrefix: string;
  visibilityIdPrefix: string;
};

export function ModelSelectionItem({
  model,
  isSelected,
  isHidden,
  theme,
  onSelect,
  onToggleVisibility,
  itemIdPrefix,
  visibilityIdPrefix,
}: ModelSelectionItemProps): Element {
  return SelectionListItem(`${itemIdPrefix}${model.id}`, theme, 2)
    .px(6)
    .flex_none()
    .on_click((_e, cx) => onSelect(cx))
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_color(isHidden ? theme.muted : theme.foreground)
        .child(model.label),
    )
    .child(selectionMark(isSelected, theme))
    .child(
      div()
        .id(`${visibilityIdPrefix}${model.id}`)
        .flex_none()
        .p(2)
        .rounded(4)
        .hover((style) => style.bg(theme.hover))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          onToggleVisibility(cx);
        })
        .child(
          svg(isHidden ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_ORCA_AGENT_FLYOUT_SVG)
            .size(14)
            .text_color(theme.muted),
        ),
    );
}
