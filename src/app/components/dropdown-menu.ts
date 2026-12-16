import { div, type ClickEvent, type Color, type Context, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme } from "herdr";
import type { Style } from "@/app/runtime/style-properties";
import { applyStyle, resolveStyles } from "@/app/runtime/styles";
import { appendChild, withProp } from "@/app/runtime/elements";
import { menuItemStyles, type MenuItemSlot } from "@/app/components/dropdown-menu.styles";

export type MenuItemChild = NativeElement | string | number | boolean | null;
export type MenuItemChildren = MenuItemChild | readonly MenuItemChild[];

export type MenuSlotContext<T extends MenuItem = MenuItem> = {
  item: T;
  index: number;
  active: boolean;
};
export type MenuSlot<T extends MenuItem = MenuItem> = (ctx: MenuSlotContext<T>) => NativeElement;
export type MenuSlots<T extends MenuItem = MenuItem> = {
  item?: MenuSlot<T>;
  itemLeading?: MenuSlot<T>;
  itemTrailing?: MenuSlot<T>;
  empty?: () => NativeElement;
} & Record<string, MenuSlot<T> | undefined>;

export type MenuItem = {
  id: string;
  label: string;
  icon?: NativeElement | string;
  kbds?: string[];
  description?: string;
  color?: "neutral" | "error";
  disabled?: boolean;
  active?: boolean;
  slot?: string;
  children?: MenuItemChildren;
  useLabelElement?: boolean;
  accessibilityName?: string;
  onSelect?: (event: ClickEvent, cx: Context) => void;
};

export type DropdownMenuProps = {
  id: string;
  label: string;
  items: MenuItem[] | MenuItem[][];
  open: boolean;
  onUpdateOpen: (open: boolean, cx: Context) => void;
  trigger: NativeElement;
  anchor?: string;
  richContent?: NativeElement;
  size?: "sm" | "md";
  slots?: MenuSlots;
  ui?: Partial<Record<MenuItemSlot | "content" | "group" | "separator", Style>>;
  boxMarginXPx?: number;
  boxFlexNone?: boolean;
  boxWidthFull?: boolean;
  boxPaddingLeftPx?: number;
  boxPaddingRightPx?: number;
  boxPaddingXPx?: number;
  boxGapPx?: number;
  boxJustifyStart?: boolean;
  boxOpacity?: number;
  separatorHeightPx?: number;
};

function themeValues(): Readonly<Record<string, string>> {
  return theme();
}

function token(key: string): Color {
  return themeValues()[key] as Color;
}

function slotFor<T extends MenuItem>(
  item: T,
  name: "item" | "itemLeading" | "itemTrailing",
  slots: MenuSlots<T> | undefined,
): MenuSlot<T> | undefined {
  if (!slots) return undefined;
  if (item.slot) {
    const base = item.slot;
    const suffixed = name === "item" ? base : `${base}${name.slice(4)}`;
    const named = slots[suffixed];
    if (named) return named;
    if (name === "item") {
      const leading = slots[`${base}Leading`];
      if (leading) return leading;
      const trailing = slots[`${base}Trailing`];
      if (trailing) return trailing;
    }
  }
  return slots[name];
}

function defaultItemContent<T extends MenuItem>(item: T, active: boolean): MenuItemChildren {
  const parts: MenuItemChild[] = [];
  if (item.children !== undefined) parts.push(item.children as MenuItemChild);
  else if (item.icon !== undefined) parts.push(item.icon as NativeElement);
  else if (!item.useLabelElement) parts.push(appendChild(div().flex_1(), item.label));
  if (item.useLabelElement && item.children === undefined) {
    parts.push(appendChild(div().flex_1(), item.label));
    if (active) parts.push(div().text_color(token("accent")).child("✓"));
  }
  return parts;
}

function itemContent<T extends MenuItem>(
  item: T,
  index: number,
  active: boolean,
  slots: MenuSlots<T> | undefined,
): MenuItemChildren {
  const whole = slotFor(item, "item", slots);
  if (whole) return whole({ item, index, active });
  const parts: MenuItemChild[] = [];
  const leading = slotFor(item, "itemLeading", slots);
  const trailing = slotFor(item, "itemTrailing", slots);
  const leadingEl = leading ? leading({ item, index, active }) : null;
  const trailingEl = trailing ? trailing({ item, index, active }) : null;
  if (leadingEl) parts.push(leadingEl);
  if (item.children === undefined && item.icon === undefined && leadingEl)
    parts.push(div().flex_1());
  else parts.push(...(defaultItemContent(item, active) as MenuItemChild[]));
  if (trailingEl) parts.push(trailingEl);
  return parts;
}

export type RenderMenuItemOptions<T extends MenuItem = MenuItem> = {
  slots?: MenuSlots<T>;
  boxMarginXPx?: number;
  boxFlexNone?: boolean;
  boxWidthFull?: boolean;
  boxPaddingLeftPx?: number;
  boxPaddingRightPx?: number;
  boxPaddingXPx?: number;
  boxGapPx?: number;
  boxJustifyStart?: boolean;
  boxOpacity?: number;
  boxItemHeightPx?: number;
  ui?: DropdownMenuProps["ui"];
  onFallbackSelect?: (item: T, event: ClickEvent, cx: Context) => void;
};

function menuItemClick<T extends MenuItem>(
  item: T,
  options: RenderMenuItemOptions<T>,
  disabled: boolean,
): ((event: ClickEvent, cx: Context) => void) | undefined {
  if (disabled || (!item.onSelect && !options.onFallbackSelect)) return undefined;
  return (event, cx) => {
    if (item.onSelect) item.onSelect(event, cx);
    else if (options.onFallbackSelect) options.onFallbackSelect(item, event, cx);
  };
}

export function renderMenuItem<T extends MenuItem>(
  item: T,
  index: number,
  options: RenderMenuItemOptions<T>,
): NativeElement {
  const active = item.active ?? false;
  const disabled = item.disabled ?? false;
  const resolved = resolveStyles(
    menuItemStyles,
    {},
    options.ui?.item ? { item: options.ui.item } : undefined,
  );
  const children = itemContent(item, index, active, options.slots);
  const onClick = menuItemClick(item, options, disabled);
  const row = menuItemRow({ item, options, resolved, children, onClick, disabled });
  if (options.ui?.item) return applyStyle(row, resolved.item, themeValues());
  return row;
}

function menuItemRow<T extends MenuItem>(input: {
  item: T;
  options: RenderMenuItemOptions<T>;
  resolved: ReturnType<typeof resolveStyles>;
  children: MenuItemChildren;
  onClick: ReturnType<typeof menuItemClick>;
  disabled: boolean;
}): NativeElement {
  const { item, options, resolved, children, onClick, disabled } = input;
  const accessibilityLabel = item.accessibilityName;
  let row = h_flex().id(item.id);
  row = row.when(options.boxWidthFull ?? false, (el) => el.w_full());
  row = withProp(row, "h", options.boxItemHeightPx ?? (resolved.item.height as number | undefined));
  row = withProp(row, "mx", options.boxMarginXPx ?? (resolved.item.marginX as number | undefined));
  row = withProp(
    row,
    "px",
    options.boxPaddingXPx ?? (resolved.item.paddingX as number | undefined),
  );
  row = withProp(row, "pl", options.boxPaddingLeftPx);
  row = withProp(row, "pr", options.boxPaddingRightPx);
  row = withProp(row, "gap", options.boxGapPx ?? (resolved.item.gap as number | undefined));
  row = row.items_center();
  row = row.when(options.boxJustifyStart ?? false, (el) => el.justify_start());
  row = row.rounded(resolved.item.radius as number);
  row = withProp(row, "text_size", resolved.item.fontSize);
  row = row.when(options.boxFlexNone ?? false, (el) => el.flex_none());
  row = withProp(row, "opacity", options.boxOpacity);
  row = withProp(row, "accessibility_label", accessibilityLabel);
  row = row.when(!disabled, (el) => el.cursor_pointer());
  row = row.hover((s) => s.bg(item.color === "error" ? token("blocked") : token("hover")));
  row = withProp(row, "on_click", onClick);
  return appendChild(row, children);
}
