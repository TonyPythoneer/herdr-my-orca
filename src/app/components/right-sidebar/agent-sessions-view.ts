import type { Color } from "gpui-kit";
import type { AgentInfo } from "herdr";
import {
  PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  PRODUCT_ASSET__ARCHIVE_RESTORE_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "@/settings/definitions/product-assets";

export const ROLE = { user: "user", assistant: "assistant" } as const;
export const TRANSPARENT: Color = "#00000000";
export const SEPARATOR = "·";
export const AGENT_LABEL = "Agent";
export const OMP_LABEL = "OMP";
export const UNKNOWN_FOLDER = "unknown folder";
export const PREVIEW_EMPTY = "No conversation preview available";
export const ICON = {
  spinner: PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  blocked: PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  done: PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  search: PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  clear: PRODUCT_ASSET__X_FILES_SVG,
  empty: PRODUCT_ASSET__ARCHIVE_RESTORE_SVG,
} as const;

export function fade(color: Color | string | null | undefined, factor: number): Color {
  if (!color || typeof color !== "string") return TRANSPARENT;
  const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
  return (color.slice(0, 7) +
    Math.round(alpha * factor)
      .toString(16)
      .padStart(2, "0")) as Color;
}

export function title(a: Pick<AgentInfo, "title" | "app" | "program">): string {
  return a.title?.trim() || a.app || a.program?.name || AGENT_LABEL;
}

export function ago(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "Unknown time";
  const diff = Date.now() - ms;
  if (diff < 60000) return "Just now";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function countLabel(shown: number, loaded: number): string {
  if (shown !== loaded) return `${shown} of ${loaded} sessions`;
  return `${shown} session${shown === 1 ? "" : "s"}`;
}
