import { PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG } from "@/config/definitions/product-assets";
import { AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID } from "@/config/definitions/ui-ids/agent-settings-ids";
import { type Color, type NativeElement } from "gpui-kit";
import { type ColorTokens } from "gpui-base";
import { settings } from "herdr";
import {
  AGENT_SETTINGS__BACK_BUTTON_SIZE_PX,
  AGENT_SETTINGS__BACK_ICON_SIZE_PX,
  AGENT_SETTINGS__BADGE_BORDER_RADIUS_PX,
  AGENT_SETTINGS__BADGE_HEIGHT_PX,
  AGENT_SETTINGS__BADGE_HORIZONTAL_PADDING_PX,
  AGENT_SETTINGS__BADGE_TEXT_SIZE_PX,
  AGENT_SETTINGS__BANNER_BODY_GAP_PX,
  AGENT_SETTINGS__BANNER_BORDER_RADIUS_PX,
  AGENT_SETTINGS__BANNER_GAP_PX,
  AGENT_SETTINGS__BANNER_PADDING_PX,
  AGENT_SETTINGS__BANNER_TEXT_SIZE_PX,
  AGENT_SETTINGS__EMPTY_STATE_BORDER_RADIUS_PX,
  AGENT_SETTINGS__EMPTY_STATE_PADDING_PX,
  AGENT_SETTINGS__EMPTY_STATE_TEXT_SIZE_PX,
  AGENT_SETTINGS__GROUP_BOTTOM_PADDING_PX,
  AGENT_SETTINGS__GROUP_GAP_PX,
  AGENT_SETTINGS__GROUP_NOTE_TEXT_SIZE_PX,
  AGENT_SETTINGS__GROUP_TITLE_TEXT_SIZE_PX,
  AGENT_SETTINGS__GROUP_TOP_PADDING_PX,
  AGENT_SETTINGS__SECTION_GAP_PX,
  AGENT_SETTINGS__SECTION_NOTE_TEXT_SIZE_PX,
  AGENT_SETTINGS__SECTION_TITLE_TEXT_SIZE_PX,
} from "@/config/ui-settings/agent-settings/agent-settings-parts-layout";
import { themeColor } from "@/ui/runtime/theme-color";
import { AGENT_SETTINGS__LIST_HEADER_HEIGHT_PX } from "@/config/ui-settings/agent-settings/agent-settings-page-layout";
import { PERMISSION_SHORT_LABELS, type StoredPermission } from "@/services/agent/permissions";
import { IconButton, type IconButtonProps } from "@/ui/components/icon-button";

export type PartsTheme = Pick<
  ColorTokens,
  "muted" | "border" | "accent" | "foreground" | "background" | "surface" | "input" | "ring"
> & {
  blocked: Color;
  hover: Color;
  raised: Color;
  dim: Color;
  popover: Color;
  done: Color;
  solid: Color;
  solid_foreground: Color;
};

export const monoFont = (): string => String(settings()?.font_family ?? "JetBrains Mono");

export function badge(
  text: string,
  t: PartsTheme,
  options: { color?: Color; bg?: string | null; border?: boolean },
  { heightPx = AGENT_SETTINGS__BADGE_HEIGHT_PX }: { heightPx?: number } = {},
): NativeElement {
  const color = options!.color ?? themeColor(t.muted);
  const bg = options.bg ?? null;
  return (
    <div
      h={heightPx}
      px={AGENT_SETTINGS__BADGE_HORIZONTAL_PADDING_PX}
      flex_none
      flex
      items_center
      rounded={AGENT_SETTINGS__BADGE_BORDER_RADIUS_PX}
      bg={bg === null ? themeColor(t.muted) : themeColor(bg as Color)}
      border_1={options.border === true}
      border_color={options.border === true ? themeColor(t.border) : undefined}
      text_size={AGENT_SETTINGS__BADGE_TEXT_SIZE_PX}
      font_medium
      text_color={color}
    >
      {text}
    </div>
  );
}

export function permissionBadge(choice: string, t: PartsTheme): NativeElement {
  return badge(PERMISSION_SHORT_LABELS[choice as StoredPermission] ?? "Custom", t, {
    color: choice === "full-access" ? themeColor(t.blocked) : themeColor(t.muted),
    border: true,
  });
}

export function section(
  title: string,
  count: number | string,
  t: PartsTheme,
  note?: string | null,
  {
    muted = false,
    headerHeightPx = AGENT_SETTINGS__LIST_HEADER_HEIGHT_PX,
  }: { muted?: boolean; headerHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      w_full
      items_center
      h={headerHeightPx}
      gap={AGENT_SETTINGS__SECTION_GAP_PX}
      pt={0}
      pb={0}
    >
      <div
        text_size={AGENT_SETTINGS__SECTION_TITLE_TEXT_SIZE_PX}
        font_semibold
        text_color={muted ? themeColor(t.muted) : themeColor(t.foreground)}
      >
        {title}
      </div>
      {badge(String(count), t, {
        border: true,
        color: muted ? themeColor(t.muted) : themeColor(t.accent),
      })}
      {note !== undefined && (
        <div text_size={AGENT_SETTINGS__SECTION_NOTE_TEXT_SIZE_PX} text_color={themeColor(t.dim)}>
          {note as string}
        </div>
      )}
      <div flex_1 />
    </h_flex>
  );
}

export function banner(
  text: string,
  t: PartsTheme,
  options?: { border?: Color | null; bg?: string | null; color?: Color | null; actions?: unknown },
): NativeElement {
  const borderColor = options!.border ?? themeColor(t.blocked);
  const bgColor = options!.bg === null ? themeColor(t.muted) : themeColor(options!.bg as Color);
  return (
    <h_flex
      w_full
      gap={AGENT_SETTINGS__BANNER_GAP_PX}
      p={AGENT_SETTINGS__BANNER_PADDING_PX}
      rounded={AGENT_SETTINGS__BANNER_BORDER_RADIUS_PX}
      border_1
      border_color={borderColor}
      bg={bgColor}
      items_start
    >
      <div
        flex_none
        text_size={AGENT_SETTINGS__BANNER_TEXT_SIZE_PX}
        text_color={options!.color ?? themeColor(t.blocked)}
      >
        !
      </div>
      <v_flex flex_1 min_w={0} gap={AGENT_SETTINGS__BANNER_BODY_GAP_PX}>
        <div
          text_size={AGENT_SETTINGS__BANNER_TEXT_SIZE_PX}
          text_color={options!.color ?? themeColor(t.blocked)}
        >
          {text}
        </div>
        {options!.actions !== undefined && (options!.actions as NativeElement)}
      </v_flex>
    </h_flex>
  );
}

export function empty(text: string, t: PartsTheme): NativeElement {
  return (
    <div
      w_full
      p={AGENT_SETTINGS__EMPTY_STATE_PADDING_PX}
      rounded={AGENT_SETTINGS__EMPTY_STATE_BORDER_RADIUS_PX}
      border_1
      border_color={themeColor(t.border)}
      border_dashed
      text_size={AGENT_SETTINGS__EMPTY_STATE_TEXT_SIZE_PX}
      text_color={themeColor(t.muted)}
    >
      {text}
    </div>
  );
}

export function group(title: string, note: string, t: PartsTheme): NativeElement {
  return (
    <v_flex
      w_full
      pt={AGENT_SETTINGS__GROUP_TOP_PADDING_PX}
      pb={AGENT_SETTINGS__GROUP_BOTTOM_PADDING_PX}
      gap={AGENT_SETTINGS__GROUP_GAP_PX}
    >
      <div
        text_size={AGENT_SETTINGS__GROUP_TITLE_TEXT_SIZE_PX}
        font_semibold
        text_color={themeColor(t.foreground)}
      >
        {title}
      </div>
      <div text_size={AGENT_SETTINGS__GROUP_NOTE_TEXT_SIZE_PX} text_color={themeColor(t.dim)}>
        {note}
      </div>
    </v_flex>
  );
}

export function backButton(
  t: PartsTheme,
  onActivate: unknown,
  { iconSizePx = AGENT_SETTINGS__BACK_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return IconButton({
    id: AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID,
    label: "Back to terminals",
    icon: <svg path={PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG} size={iconSizePx} />,
    ...({
      t,
      size: AGENT_SETTINGS__BACK_BUTTON_SIZE_PX,
      tooltip: "Back to terminals",
      onActivate,
    } as unknown as Omit<IconButtonProps, "id" | "label" | "icon">),
  });
}
