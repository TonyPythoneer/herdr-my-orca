import { MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID } from "../../../config/definitions/mod-ids.js";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "../../../config/definitions/product-assets.js";
import { View, div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { theme, props } from "herdr";
import { RIGHT_SIDEBAR_PLACEHOLDERS__GAP_ID_PREFIX } from "../../../config/definitions/ui-ids/right-sidebar-placeholders-ids.js";
import { rightSidebarFrame } from "./right-sidebar-motion.js";
import { themeColor } from "../../extensions/theme-color.js";
import { RIGHT_SIDEBAR_PLACEHOLDERS__TEXT_SIZE_PX } from "../../../config/ui-settings/right-sidebar-placeholders-layout.js";

const MOD_NAME = MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID;
const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const DEFAULT_TAB = "checks";

type Gap = { icon: string; title: string; body: string };

const GAPS: Record<string, Gap> = {
  workspaces: {
    icon: "workflow",
    title: "Attached worktrees",
    body: "Herdr has no folder-workspace model, so there are no attached worktrees to list. Spaces and their checkouts are in the left sidebar.",
  },
  "pr-checks-tab": {
    icon: "list-checks",
    title: "PR Checks",
    body: "PR Checks read Orca's hosted-review cache. Herdr has no GitHub or GitLab integration.",
  },
  checks: {
    icon: "list-checks",
    title: "Checks",
    body: "Checks read Orca's hosted-review data. Herdr has no GitHub or GitLab integration.",
  },
  ports: {
    icon: "plug",
    title: "Ports",
    body: "Ports need Orca's port detection and SSH forwarding. Herdr exposes no port API.",
  },
};

const ICON_ASSETS: Record<string, string> = {
  workflow: `${ASSET_DIR}workflow--${MOD_NAME}.svg`,
  "list-checks": `${ASSET_DIR}list-checks--${MOD_NAME}.svg`,
  plug: `${ASSET_DIR}plug--${MOD_NAME}.svg`,
};

function gapFor(tab: unknown): Gap {
  return GAPS[String(tab)] ?? GAPS[DEFAULT_TAB];
}

function iconAsset(icon: string): string {
  return ICON_ASSETS[icon] ?? `${ASSET_DIR}${icon}.svg`;
}

export default class RightSidebarPlaceholders extends View {
  render(): ReturnType<typeof div> {
    return rightSidebarFrame(this.renderBody());
  }

  renderBody(): ReturnType<typeof v_flex> {
    const t = theme();
    const tab: unknown = props()?.tab;
    const gap = gapFor(tab);
    return v_flex()
      .id(`${RIGHT_SIDEBAR_PLACEHOLDERS__GAP_ID_PREFIX}${tab ?? DEFAULT_TAB}`)
      .size_full()
      .items_center()
      .justify_center()
      .px(16)
      .text_color(themeColor(t.muted))
      .child(
        div()
          .mb(12)
          .opacity(0.5)
          .child(svg(iconAsset(gap.icon)).size(32)),
      )
      .child(
        div()
          .text_size(RIGHT_SIDEBAR_PLACEHOLDERS__TEXT_SIZE_PX)
          .font_medium()
          .text_color(themeColor(t.foreground))
          .child(gap.title),
      )
      .child(
        div()
          .mt(4)
          .max_w(260)
          .text_size(RIGHT_SIDEBAR_PLACEHOLDERS__TEXT_SIZE_PX)
          .text_center()
          .child(gap.body),
      );
  }
}
