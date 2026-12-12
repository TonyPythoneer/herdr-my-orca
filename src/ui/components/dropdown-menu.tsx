import type { ClickEvent, Color, Context, NativeElement } from "gpui-kit";
import { theme } from "herdr";
import type { Style } from "@/ui/runtime/style-properties";
import { applyStyle, resolveStyles } from "@/ui/runtime/styles";
import { menuItemStyles, type MenuItemSlot } from "@/ui/components/dropdown-menu.styles";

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

export type ODropdownMenuProps = {
  id: string;
  label: string;
  items: MenuItem[] | MenuItem[][];
  open: boolean;
  onUpdateOpen: (open: boolean, cx: Context) => void;
  trigger: NativeElement;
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
  return theme() as unknown as Record<string, string>;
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
  else if (!item.useLabelElement) parts.push(<div flex_1>{item.label}</div>);
  if (item.useLabelElement && item.children === undefined) {
    parts.push(<div flex_1>{item.label}</div>);
    if (active) parts.push(<div text_color={token("accent")}>✓</div>);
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
    parts.push(<div flex_1 />);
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
  ui?: ODropdownMenuProps["ui"];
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
  const accessibilityLabel = item.accessibilityName;
  const row = (
    <h_flex
      id={item.id}
      w_full={options.boxWidthFull}
      h={options.boxItemHeightPx ?? (resolved.item.height as number | undefined)}
      mx={options.boxMarginXPx ?? (resolved.item.marginX as number | undefined)}
      px={options.boxPaddingXPx ?? (resolved.item.paddingX as number | undefined)}
      pl={options.boxPaddingLeftPx}
      pr={options.boxPaddingRightPx}
      gap={options.boxGapPx ?? (resolved.item.gap as number | undefined)}
      items_center
      justify_start={options.boxJustifyStart}
      rounded={resolved.item.radius as number}
      text_size={resolved.item.fontSize}
      flex_none={options.boxFlexNone}
      opacity={options.boxOpacity}
      accessibility_label={accessibilityLabel}
      cursor_pointer={!disabled}
      hover={(s) => s.bg(item.color === "error" ? token("blocked") : token("hover"))}
      on_click={onClick}
    >
      {children}
    </h_flex>
  );
  if (options.ui?.item) return applyStyle(row, resolved.item, themeValues());
  return row;
}

export function ODropdownMenu(props: ODropdownMenuProps): NativeElement {
  const separatorHeightPx = props.separatorHeightPx ?? 1;
  const first = props.items[0];
  const groups: MenuItem[][] = Array.isArray(first)
    ? (props.items as MenuItem[][])
    : [props.items as MenuItem[]];
  const visible = groups.filter((group) => group.length > 0);
  const rows: NativeElement[] = [];
  let index = 0;
  visible.forEach((group, groupIndex) => {
    if (groupIndex > 0) rows.push(<div h={separatorHeightPx} bg={token("border")} />);
    group.forEach((item) => {
      rows.push(
        renderMenuItem(item, index, {
          slots: props.slots,
          boxMarginXPx: props.boxMarginXPx,
          boxFlexNone: props.boxFlexNone,
          boxWidthFull: props.boxWidthFull,
          boxPaddingLeftPx: props.boxPaddingLeftPx,
          boxPaddingRightPx: props.boxPaddingRightPx,
          boxPaddingXPx: props.boxPaddingXPx,
          boxGapPx: props.boxGapPx,
          boxJustifyStart: props.boxJustifyStart,
          boxOpacity: props.boxOpacity,
          ui: props.ui,
          onFallbackSelect: (_item, _event, cx) => props.onUpdateOpen(false, cx),
        }),
      );
      index += 1;
    });
  });
  const content =
    visible.length === 0 ? (
      (props.slots?.empty?.() ?? <div />)
    ) : (
      <v_flex id={props.id} accessibility_label={props.label} gap={2}>
        {rows}
      </v_flex>
    );
  return (
    <Popover
      id={props.id}
      open={props.open}
      anchor="bottom_left"
      on_open_change={(next: boolean, cx: Context) => props.onUpdateOpen(next, cx)}
      trigger={props.trigger}
      content={content}
    />
  );
}
