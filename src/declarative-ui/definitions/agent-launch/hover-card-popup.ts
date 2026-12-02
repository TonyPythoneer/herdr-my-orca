import { PRODUCT_ASSET__TIP_ARROW_ORCA_TAB_DROPDOWN_SVG } from "../../../config/definitions/product-assets.js";
import {
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
} from "../../../config/definitions/ui-ids/agent-launch-options-ids.js";
import {
  AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
} from "../../../config/definitions/ui-ids/agent-settings-ids.js";
import { div, svg, type Element } from "gpui-kit";
import { h_flex } from "gpui-base";

export type HoverCardIds = { trigger: string; popup: string };

export function hoverCardIds(
  kind: "model" | "source" | "control",
  identity: string,
  isSettingsSurface: boolean,
): HoverCardIds {
  switch (kind) {
    case "model":
      return {
        trigger: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
        popup: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
      };
    case "source":
      return {
        trigger: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
        popup: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
      };
    case "control":
      return {
        trigger: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
        popup: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
      };
  }
}

export function hoverCardPopup(label: string): Element {
  return div()
    .relative()
    .mt(4)
    .pt(7)
    .child(
      h_flex()
        .min_h(30)
        .px(10)
        .py(4)
        .items_center()
        .rounded(8)
        .border_1()
        .border_color("#e4e4e7")
        .bg("#f4f4f5")
        .shadow_md()
        .child(div().max_w(260).text_size(12).font_medium().text_color("#18181b").child(label)),
    )
    .child(
      div()
        .absolute()
        .top(0)
        .left(0)
        .right(0)
        .flex()
        .justify_center()
        .child(svg(PRODUCT_ASSET__TIP_ARROW_ORCA_TAB_DROPDOWN_SVG).w(14).h(8).flex_none()),
    );
}
