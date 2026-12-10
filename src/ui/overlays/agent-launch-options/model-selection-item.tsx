import {
  PRODUCT_ASSET__EYE_OFF_SVG,
  PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG,
} from "@/config/definitions/product-assets";
import { type Color, type Context, type Element } from "gpui-kit";
import { renderMenuItem } from "@/ui/components/dropdown-menu";
import { selectionMark } from "@/ui/components/selection-ui";
import type { CatalogModel } from "@/stores/provider/model-catalog";

type ModelSelectionItemProps = {
  model: CatalogModel;
  isSelected: boolean;
  isHidden: boolean;
  theme: Record<string, Color> & { accent: Color; surface: Color; hover: Color };
  onSelect: (cx: Context) => void;
  onToggleVisibility: (cx: Context) => void;
  itemIdPrefix: string;
  visibilityIdPrefix: string;
  visibilityIconSizePx?: number;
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
  visibilityIconSizePx = 14,
}: ModelSelectionItemProps): Element {
  return renderMenuItem(
    {
      id: `${itemIdPrefix}${model.id}`,
      label: model.label,
      accessibilityName: undefined,
      onSelect: (_e, cx) => onSelect(cx),
      children: (
        <>
          <div flex_1 min_w={0} truncate text_color={isHidden ? theme.muted : theme.foreground}>
            {model.label}
          </div>
          {selectionMark(isSelected, theme)}
          <div
            id={`${visibilityIdPrefix}${model.id}`}
            flex_none
            p={2}
            rounded={4}
            hover={(style) => style.bg(theme.hover)}
            on_click={(_e, cx) => {
              cx.stop_propagation();
              onToggleVisibility(cx);
            }}
          >
            <svg
              path={isHidden ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG}
              size={visibilityIconSizePx}
              text_color={theme.muted}
            />
          </div>
        </>
      ),
    },
    0,
    { boxMarginXPx: 2, boxPaddingXPx: 6, boxFlexNone: true },
  ) as Element;
}
