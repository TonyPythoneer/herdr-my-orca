import {
  PRODUCT_ASSET__CREDIT_CARD_SVG,
  PRODUCT_ASSET__GIFT_SVG,
  PRODUCT_ASSET__STACK_SVG,
} from "@/settings/definitions/product-assets";
import {
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_GAP_PX,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_PADDING_PX,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_WIDTH_PX,
} from "@/settings/ui-settings/agent-launch-options";
import type { ModelClassification } from "@/app/overlays/agent-launch-options/model-list";

export type ModelGroupTabData = {
  id: string;
  tooltip: string;
  iconPath: string;
  selected: boolean;
  leftPx: number;
};

const TAB_DEFS = [
  { id: "all", tooltip: "All models", iconPath: PRODUCT_ASSET__STACK_SVG },
  { id: "free", tooltip: "Free only", iconPath: PRODUCT_ASSET__GIFT_SVG },
  { id: "paid", tooltip: "Paid only", iconPath: PRODUCT_ASSET__CREDIT_CARD_SVG },
] as const;

export function modelGroupTabs(
  groups: readonly { id: string }[],
  classification: ModelClassification | null | undefined,
  selectedGroup: string | null | undefined,
): ModelGroupTabData[] | null {
  if (!classification?.hasFree) return null;
  const defs = TAB_DEFS.filter((def) => groups.some((group) => group.id === def.id));
  const stride =
    AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_WIDTH_PX + AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_GAP_PX;
  return defs.map((def, index) => ({
    id: def.id,
    tooltip: def.tooltip,
    iconPath: def.iconPath,
    selected: selectedGroup === def.id,
    leftPx: AGENT_LAUNCH_OPTIONS__MODEL_GROUP_TAB_PADDING_PX + index * stride,
  }));
}
