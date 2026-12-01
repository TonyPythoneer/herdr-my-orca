import { AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID } from "../../config/definitions/ui-ids/agent-settings-ids.js";
import { div, svg, image, type Color, type NativeElement } from "gpui-kit";
import { h_flex, v_flex, type ColorTokens } from "gpui-base";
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
  AGENT_SETTINGS__ICON_BORDER_RADIUS_PX,
  AGENT_SETTINGS__SECTION_GAP_PX,
  AGENT_SETTINGS__SECTION_NOTE_TEXT_SIZE_PX,
  AGENT_SETTINGS__SECTION_TITLE_TEXT_SIZE_PX,
} from "../../config/ui-settings/agent-settings/agent-settings-parts-layout.js";
import { themeColor } from "../../primitives/theme-color.js";
import { LIST_HEADER_HEIGHT } from "../../services/agent-settings/state.js";
import {
  PERMISSION_SHORT_LABELS,
  type StoredPermission,
} from "../../services/agent-settings/permissions.js";
import { IconButton } from "../../primitives/icon-button.js";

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
): NativeElement {
  const color = options!.color ?? themeColor(t.muted);
  const bg = options.bg ?? null;
  return div()
    .h(AGENT_SETTINGS__BADGE_HEIGHT_PX)
    .px(AGENT_SETTINGS__BADGE_HORIZONTAL_PADDING_PX)
    .flex_none()
    .flex()
    .items_center()
    .rounded(AGENT_SETTINGS__BADGE_BORDER_RADIUS_PX)
    .bg(bg === null ? themeColor(t.muted) : themeColor(bg as Color))
    .when(options.border === true, (el) => el.border_1().border_color(themeColor(t.border)))
    .text_size(AGENT_SETTINGS__BADGE_TEXT_SIZE_PX)
    .font_medium()
    .text_color(color)
    .child(text);
}

export function icon(
  row: { icon?: string | null; tint?: boolean; name?: string },
  size: number,
  t: PartsTheme,
): NativeElement {
  if (row.icon) {
    const iconPath: string = row.icon;
    if (row.tint) return svg(iconPath).size(size).flex_none().text_color(themeColor(t.muted));
    return image(iconPath)
      .w(size)
      .h(size)
      .flex_none()
      .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX);
  }
  return div()
    .size(size)
    .flex_none()
    .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX)
    .bg(themeColor(t.raised))
    .flex()
    .items_center()
    .justify_center()
    .text_size(Math.round(size * 0.55))
    .text_color(themeColor(t.muted))
    .child((row.name ?? "?").slice(0, 1).toUpperCase());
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
  muted = false,
): NativeElement {
  return h_flex()
    .w_full()
    .items_center()
    .h(LIST_HEADER_HEIGHT)
    .gap(AGENT_SETTINGS__SECTION_GAP_PX)
    .pt(0)
    .pb(0)
    .child(
      div()
        .text_size(AGENT_SETTINGS__SECTION_TITLE_TEXT_SIZE_PX)
        .font_semibold()
        .text_color(muted ? themeColor(t.muted) : themeColor(t.foreground))
        .child(title),
    )
    .child(
      badge(String(count), t, {
        border: true,
        color: muted ? themeColor(t.muted) : themeColor(t.accent),
      }),
    )
    .when(note !== undefined, (el) =>
      el.child(
        div()
          .text_size(AGENT_SETTINGS__SECTION_NOTE_TEXT_SIZE_PX)
          .text_color(themeColor(t.dim))
          .child(note as string),
      ),
    )
    .child(div().flex_1());
}

export function banner(
  text: string,
  t: PartsTheme,
  options?: { border?: Color | null; bg?: string | null; color?: Color | null; actions?: unknown },
): NativeElement {
  const borderColor = options!.border ?? themeColor(t.blocked);
  const bgColor = options!.bg === null ? themeColor(t.muted) : themeColor(options!.bg as Color);
  return h_flex()
    .w_full()
    .gap(AGENT_SETTINGS__BANNER_GAP_PX)
    .p(AGENT_SETTINGS__BANNER_PADDING_PX)
    .rounded(AGENT_SETTINGS__BANNER_BORDER_RADIUS_PX)
    .border_1()
    .border_color(borderColor)
    .bg(bgColor)
    .items_start()
    .child(
      div()
        .flex_none()
        .text_size(AGENT_SETTINGS__BANNER_TEXT_SIZE_PX)
        .text_color(options!.color ?? themeColor(t.blocked))
        .child("!"),
    )
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .gap(AGENT_SETTINGS__BANNER_BODY_GAP_PX)
        .child(
          div()
            .text_size(AGENT_SETTINGS__BANNER_TEXT_SIZE_PX)
            .text_color(options!.color ?? themeColor(t.blocked))
            .child(text),
        )
        .when(options!.actions !== undefined, (el) => el.child(options!.actions as NativeElement)),
    );
}

export function empty(text: string, t: PartsTheme): NativeElement {
  return div()
    .w_full()
    .p(AGENT_SETTINGS__EMPTY_STATE_PADDING_PX)
    .rounded(AGENT_SETTINGS__EMPTY_STATE_BORDER_RADIUS_PX)
    .border_1()
    .border_color(themeColor(t.border))
    .border_dashed()
    .text_size(AGENT_SETTINGS__EMPTY_STATE_TEXT_SIZE_PX)
    .text_color(themeColor(t.muted))
    .child(text);
}

export function group(title: string, note: string, t: PartsTheme): NativeElement {
  return v_flex()
    .w_full()
    .pt(AGENT_SETTINGS__GROUP_TOP_PADDING_PX)
    .pb(AGENT_SETTINGS__GROUP_BOTTOM_PADDING_PX)
    .gap(AGENT_SETTINGS__GROUP_GAP_PX)
    .child(
      div()
        .text_size(AGENT_SETTINGS__GROUP_TITLE_TEXT_SIZE_PX)
        .font_semibold()
        .text_color(themeColor(t.foreground))
        .child(title),
    )
    .child(
      div()
        .text_size(AGENT_SETTINGS__GROUP_NOTE_TEXT_SIZE_PX)
        .text_color(themeColor(t.dim))
        .child(note),
    );
}

export function backButton(t: PartsTheme, onActivate: unknown): NativeElement {
  return IconButton(
    AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID,
    "Back to terminals",
    svg("mods/orca-assets/chevron-left--orca-agent-settings.svg").size(
      AGENT_SETTINGS__BACK_ICON_SIZE_PX,
    ),
    {
      t,
      size: AGENT_SETTINGS__BACK_BUTTON_SIZE_PX,
      tooltip: "Back to terminals",
      onActivate,
    } as unknown as Parameters<typeof IconButton>[3],
  );
}
