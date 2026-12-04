import { shortcutMatchesAction } from "../../../config/definitions/core-mod-command.js";
// Derived from Herdr App's defaults/mods/new-menu/main.js (Apache-2.0, Copyright Herdr App authors).
// Modified for herdr-orca; see LICENSE and NOTICE.
// A hover label as T3's (its ui/tooltip.tsx): small and dark, the label with its key, and under it a dim hint if there is one.
// `.tooltip()` takes only a string, in the shell's own style, hence a HoverCard. scripts/sync.sh copies this to the mods that use it.
import { div, type Color, type Element, type NativeElement } from "gpui-kit";
import { v_flex, HoverCard } from "gpui-base";
import { keys, window } from "herdr";
import { SIDEBAR_PROJECTS__TIP_ID_PREFIX } from "../../../config/definitions/ui-ids/sidebar-projects-ids.js";
import { SIDEBAR_PROJECTS__TIP_OPEN_DELAY_MS } from "../../../config/ui-settings/left-sidebar-tip.js";

// An action's key as the new menu writes it: ⇧⌘O. Read from the bindings, so a rebound key says so.
function keyOf(action: string): string {
  const k = keys().find((b) => shortcutMatchesAction(b.action, action));
  if (!k?.keys.trim()) return "";
  const mac = window()?.platform === "macos";
  const names = mac
    ? { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", fn: "fn" }
    : { ctrl: "Ctrl", alt: "Alt", shift: "Shift", cmd: "Super", fn: "Fn" };
  const alias: Record<string, string> = {
    secondary: mac ? "cmd" : "ctrl",
    super: "cmd",
    win: "cmd",
  };
  return k.keys
    .trim()
    .split(/\s+/)
    .map((stroke) => {
      const parts = stroke.split("-");
      let key = parts.pop() ?? "";
      if (key === "") {
        key = "-";
        parts.pop();
      }
      const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
      if (/^[A-Z]$/.test(key)) held.add("shift");
      const label =
        key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
      return [
        ...Object.entries(names)
          .filter(([modifier]) => held.has(modifier))
          .map(([, name]) => name),
        label,
      ].join(mac ? "" : "+");
    })
    .join(" ");
}

// Above, as T3's. `below` for what has no room up there: a HoverCard doesn't flip as T3's does, it is pushed back over its trigger and closes.
type TipTheme = { border: Color; chrome: Color; foreground: Color; muted: Color };
type TipOptions = {
  hoveredTipId: string | null;
  t: TipTheme;
  id: string;
  label: string;
  trigger: Element;
  action?: string | null;
  hint?: string;
  below?: boolean;
  delay?: number;
};

export function tip({
  hoveredTipId,
  t,
  id,
  label,
  trigger,
  action,
  hint,
  below,
  delay = SIDEBAR_PROJECTS__TIP_OPEN_DELAY_MS,
}: TipOptions): NativeElement {
  const key = action ? keyOf(action) : "";
  return (
    HoverCard.new(`${SIDEBAR_PROJECTS__TIP_ID_PREFIX}${id}`)
      .anchor(below ? "top_center" : "bottom_center")
      .open_delay(delay)
      .close_delay(0)
      .trigger(trigger)
      // Only while lit: a dialog opened from the button hides the pointer's leaving, and the card would stay up over it.
      .content(
        hoveredTipId !== id
          ? div()
          : v_flex()
              .when(below, (el) => el.mt(4))
              .when(!below, (el) => el.mb(4))
              .px(8)
              .py(4)
              .rounded(6)
              .border(1)
              .border_color(t.border)
              .bg(t.chrome)
              .shadow_md()
              .text_size(12)
              .text_color(t.foreground)
              .child(div().child(key ? `${label} (${key})` : label))
              .when(Boolean(hint), (el) =>
                el.child(
                  div()
                    .text_color(t.muted)
                    .child(hint ?? ""),
                ),
              ),
      )
  );
}

// An icon with no words of its own (a status, a machine) says what it is on hover too, lit only to show its label.
export function tipIcon(
  view: { hoveredTipId: string | null },
  t: TipTheme,
  {
    id,
    triggerId = id,
    label,
    statusIcon,
    ...options
  }: {
    id: string;
    triggerId?: string;
    label?: string;
    statusIcon: Element;
    action?: string | null;
    hint?: string;
    below?: boolean;
    delay?: number;
  },
): NativeElement | Element {
  if (!label) return statusIcon;
  const lit = div()
    .id(triggerId)
    .flex_none()
    .on_hover((on, cx) => {
      if (on) view.hoveredTipId = id;
      else if (view.hoveredTipId === id) view.hoveredTipId = null;
      cx.notify();
    })
    .child(statusIcon);
  return tip({
    hoveredTipId: view.hoveredTipId,
    t,
    id,
    label,
    trigger: lit,
    action: options.action,
    hint: options.hint,
    below: options.below,
    delay: options.delay,
  });
}
