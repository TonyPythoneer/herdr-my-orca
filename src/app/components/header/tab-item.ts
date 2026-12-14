import type { ClickEvent, Color, Context } from "gpui-kit";
import type { TabInfo } from "herdr";
import {
  PRODUCT_ASSET__AIDER_SVG,
  PRODUCT_ASSET__CODEX_HEADER_SVG,
  PRODUCT_ASSET__CURSOR_SVG,
  PRODUCT_ASSET__DROID_SVG,
  PRODUCT_ASSET__DSH_SVG,
  PRODUCT_ASSET__FREEBUFF_HEADER_SVG,
  PRODUCT_ASSET__GEMINI_SVG,
  PRODUCT_ASSET__GROK_SVG,
  PRODUCT_ASSET__HERMES_SVG,
  PRODUCT_ASSET__KILO_SVG,
  PRODUCT_ASSET__OMP_SVG,
  PRODUCT_ASSET__QODER_SVG,
} from "@/settings/definitions/product-assets";
import { AGENT } from "@/settings/definitions/agent-catalog";
import type { Tabs } from "@/app/components/header/types";

export function tint(hex: Color, alpha: number): Color {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

export const handleMouseDown = (_e: ClickEvent, cx: Context): void => cx.stop_propagation();

export const TAB_AGENT_LOGO_ICON_PATHS: Record<string, string> = {
  [AGENT.codex]: PRODUCT_ASSET__CODEX_HEADER_SVG,
  [AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
  [AGENT.gemini]: PRODUCT_ASSET__GEMINI_SVG,
  [AGENT.cursor]: PRODUCT_ASSET__CURSOR_SVG,
  [AGENT.grok]: PRODUCT_ASSET__GROK_SVG,
  [AGENT.qoder]: PRODUCT_ASSET__QODER_SVG,
  [AGENT.hermes]: PRODUCT_ASSET__HERMES_SVG,
  [AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_SVG,
  droid: PRODUCT_ASSET__DROID_SVG,
  kilo: PRODUCT_ASSET__KILO_SVG,
  aider: PRODUCT_ASSET__AIDER_SVG,
  freebuff: PRODUCT_ASSET__FREEBUFF_HEADER_SVG,
};

export type TabMode = {
  hidden?: boolean;
  overlay?: { visualLeft: number; width: number };
  sliding?: boolean;
};

export function showsDivider(
  view: Tabs,
  shown: TabInfo[],
  tab: TabInfo,
  index: number,
  mode: TabMode,
): boolean {
  if (tab.active || mode.overlay || index >= shown.length - 1) return false;
  const next = shown[index + 1];
  return !next.active && view.hoveredTabId !== tab.id && view.hoveredTabId !== next.id;
}
