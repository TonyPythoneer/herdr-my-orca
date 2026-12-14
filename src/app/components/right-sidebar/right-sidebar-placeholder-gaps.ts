import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { APP_NAME } from "@/settings/definitions/app";

export const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
export const DEFAULT_TAB = "checks";

export type Gap = { icon: string; title: string; body: string };

export const GAPS: Record<string, Gap> = {
  workspaces: {
    icon: "workflow",
    title: "Attached worktrees",
    body: "Herdr has no folder-workspace model, so there are no attached worktrees to list. Spaces and their checkouts are in the left sidebar.",
  },
  "pr-checks-tab": {
    icon: "list-checks",
    title: "PR Checks",
    body: `PR Checks read ${APP_NAME}'s hosted-review cache. Herdr has no GitHub or GitLab integration.`,
  },
  checks: {
    icon: "list-checks",
    title: "Checks",
    body: `Checks read ${APP_NAME}'s hosted-review data. Herdr has no GitHub or GitLab integration.`,
  },
  ports: {
    icon: "plug",
    title: "Ports",
    body: `Ports need ${APP_NAME}'s port detection and SSH forwarding. Herdr exposes no port API.`,
  },
};

export const ICON_ASSETS: Record<string, string> = {
  workflow: `${ASSET_DIR}workflow--right-sidebar-placeholders.svg`,
  "list-checks": `${ASSET_DIR}list-checks--right-sidebar-placeholders.svg`,
  plug: `${ASSET_DIR}plug--right-sidebar-placeholders.svg`,
};

export function gapFor(tab: unknown): Gap {
  return GAPS[String(tab)] ?? GAPS[DEFAULT_TAB];
}

export function iconAsset(icon: string): string {
  return ICON_ASSETS[icon] ?? `${ASSET_DIR}${icon}.svg`;
}
