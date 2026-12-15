import type { Color } from "gpui-kit";
import { layout } from "herdr";
import { leftSidebarOpenPxState } from "@/app/stores/workspace/header-state";
import { readTheme } from "@/app/runtime/theme-color";
import {
  SETTINGS_ROW_KIND,
  type Row,
} from "@/app/components/left-sidebar/workspace-settings-model";

type NavNode = { id?: string; children?: NavNode[]; size?: { px?: number } };

export type SidebarFrame = { open: number; k: number; scrim: Color };

const LEFT_SIDEBAR_ID = "left-sidebar";
const HEX6 = /^#[0-9a-f]{6}$/i;

function find(node: NavNode, id: string): NavNode | null {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function withAlpha(color: Color, alpha: string): Color {
  return `${color}${alpha}`;
}

export function sidebarFrameOf(): SidebarFrame | undefined {
  const open = leftSidebarOpenPxState.get();
  const px = find(layout() as NavNode, LEFT_SIDEBAR_ID)?.size?.px as number;
  if (!(open > 0) || !(px > 0) || px >= open - 0.5) return undefined;
  const k = px / open;
  const surface = readTheme().surface;
  const cover = Math.max(0, Math.min(1, 1 - (k - 0.15) / 0.85));
  const alpha = Math.round(cover * 255)
    .toString(16)
    .padStart(2, "0");
  const scrim = HEX6.test(surface) ? withAlpha(surface, alpha) : surface;
  return { open, k, scrim };
}

export function isStaticRow(row: Row): boolean {
  return (
    row.kind === SETTINGS_ROW_KIND.separator ||
    row.kind === SETTINGS_ROW_KIND.label ||
    row.kind === SETTINGS_ROW_KIND.heading
  );
}
