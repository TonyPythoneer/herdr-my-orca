import { PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG } from "@/settings/definitions/product-assets";
import {
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import { type Element } from "gpui-kit";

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

type PopupSizes = {
  minHeightPx?: number;
  maxWidthPx?: number;
  arrowWidthPx?: number;
  arrowHeightPx?: number;
};

export function hoverCardPopup(
  label: string,
  { minHeightPx = 30, maxWidthPx = 260, arrowWidthPx = 14, arrowHeightPx = 8 }: PopupSizes = {},
): Element {
  return (
    <div relative mt={4} pt={7}>
      <h_flex
        min_h={minHeightPx}
        px={10}
        py={4}
        items_center
        rounded={8}
        border_1
        border_color="#e4e4e7"
        bg="#f4f4f5"
        shadow_md
      >
        <div max_w={maxWidthPx} text_size={12} font_medium text_color="#18181b">
          {label}
        </div>
      </h_flex>
      <div absolute top={0} left={0} right={0} flex justify_center>
        <svg
          path={PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG}
          w={arrowWidthPx}
          h={arrowHeightPx}
          flex_none
        />
      </div>
    </div>
  );
}
