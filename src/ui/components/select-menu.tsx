import type { ClickEvent, Color, Context, Element, NativeElement } from "gpui-kit";
import { Scrollbar } from "gpui-base";
import { theme } from "herdr";
import {
  LIST_ITEM,
  VISIBLE_ITEM_COUNT,
  scrolls,
  viewportHeight,
} from "@/ui/components/list-viewport";
import type { Style } from "@/ui/runtime/style-properties";
import { applyStyle, resolveStyles } from "@/ui/runtime/styles";
import { selectTriggerStyles, type MenuTriggerSlot } from "@/ui/components/dropdown-menu.styles";
import { renderMenuItem, type MenuItem, type MenuSlots } from "@/ui/components/dropdown-menu";

export type SelectMenuTriggerProps = {
  id: string;
  label: string;
  value: string;
  open: boolean;
  onToggle: (cx: Context) => void;
  valueEl?: Element | null;
  borderColor?: Color | null;
  disabled?: boolean;
  triggerHeightPx?: number;
  ui?: Partial<Record<MenuTriggerSlot, Style>>;
};

export type SelectMenuItem<T = string> = MenuItem & { value: T };

export type OSelectMenuProps<T = string> = {
  id: string;
  label: string;
  items: SelectMenuItem<T>[];
  value: T;
  onUpdateValue: (value: T, cx: Context) => void;
  size?: "sm" | "md";
  listId?: string;
  triggerId?: string;
  open?: boolean;
  onToggle?: (cx: Context) => void;
  valueEl?: Element | null;
  borderColor?: Color | null;
  disabled?: boolean;
  triggerHeightPx?: number;
  fixedHeight?: boolean;
  slots?: MenuSlots<SelectMenuItem<T>>;
  ui?: Partial<Record<MenuTriggerSlot, Style>>;
};

function themeValues(): Readonly<Record<string, string>> {
  return theme() as unknown as Record<string, string>;
}

function token(key: string): Color {
  return themeValues()[key] as Color;
}

export function OSelectMenuTrigger(props: SelectMenuTriggerProps): NativeElement {
  const disabled = props.disabled ?? false;
  const resolved = resolveStyles(
    selectTriggerStyles,
    {},
    props.ui?.trigger ? { trigger: props.ui.trigger } : undefined,
  );
  let borderValue: Color;
  if (props.borderColor != null) borderValue = props.borderColor;
  else borderValue = token(props.open ? "ring" : "input");
  const row = (
    <h_flex
      id={props.id}
      flex_1
      min_w={0}
      h={props.triggerHeightPx ?? (resolved.trigger.height as number | undefined)}
      px={resolved.trigger.paddingX}
      gap={resolved.trigger.gap}
      items_center
      justify_between
      rounded={resolved.trigger.radius as number}
      border_1
      border_color={borderValue}
      bg={token("raised")}
      cursor_pointer={!disabled}
      on_click={disabled ? undefined : (_e, cx) => props.onToggle(cx)}
    >
      <v_flex min_w={0}>
        <div text_size={resolved.triggerLabel.fontSize} text_color={token("dim")}>
          {props.label}
        </div>
        {props.valueEl ?? (
          <div text_size={resolved.triggerValue.fontSize} text_color={token("foreground")} truncate>
            {props.value}
          </div>
        )}
      </v_flex>
      <div flex_none text_size={resolved.triggerIcon.fontSize} text_color={token("muted")}>
        ▾
      </div>
    </h_flex>
  );
  if (props.ui?.trigger) return applyStyle(row, resolved.trigger, themeValues());
  return row;
}

export function selectionScrollArea(id: string, rows: Element[], fixedHeight = false): Element {
  const { height, gap } = LIST_ITEM;
  const overflow = scrolls(rows.length);
  if (!overflow && !fixedHeight)
    return (
      <v_flex w_full gap={gap}>
        {rows}
      </v_flex>
    );
  const viewportHeightPx = viewportHeight(
    fixedHeight ? VISIBLE_ITEM_COUNT : rows.length,
    height,
    gap,
  );
  if (!overflow)
    return (
      <div w_full flex_none relative overflow_hidden h={viewportHeightPx}>
        <v_flex w_full gap={gap}>
          {rows}
        </v_flex>
      </div>
    );
  return (
    <div
      w_full
      flex_none
      relative
      overflow_hidden
      h={viewportHeightPx}
      on_scroll_wheel={(_e, cx) => cx.stop_propagation()}
    >
      <v_flex id={id} w_full absolute inset_0 overflow_y_scroll gap={gap}>
        {rows}
      </v_flex>
      {Scrollbar.vertical(id).absolute().inset_0()}
    </div>
  );
}

function renderSelectOptions<T>(
  items: SelectMenuItem<T>[],
  value: T,
  slots: MenuSlots<SelectMenuItem<T>> | undefined,
  onPick: (item: SelectMenuItem<T>, event: ClickEvent, cx: Context) => void,
): NativeElement[] {
  return items.map((item, index) => {
    const active = item.value === value;
    return renderMenuItem(
      {
        ...item,
        active,
        useLabelElement: true,
        onSelect: (event, cx) => onPick(item, event, cx),
      },
      index,
      { slots },
    ) as NativeElement;
  });
}

export function OSelectMenu<T>(props: OSelectMenuProps<T>): NativeElement {
  const listId = props.listId ?? props.id;
  const rows = renderSelectOptions(props.items, props.value, props.slots, (item, event, cx) => {
    if (item.onSelect) item.onSelect(event, cx);
    else props.onUpdateValue(item.value, cx);
  });
  const list = selectionScrollArea(listId, rows as Element[], props.fixedHeight ?? false);
  if (props.triggerId === undefined && props.open === undefined && !props.onToggle)
    return list as NativeElement;
  const trigger = OSelectMenuTrigger({
    id: props.triggerId ?? props.id,
    label: props.label,
    value: String(props.value ?? ""),
    open: props.open ?? false,
    onToggle: props.onToggle ?? (() => undefined),
    valueEl: props.valueEl,
    borderColor: props.borderColor,
    disabled: props.disabled,
    triggerHeightPx: props.triggerHeightPx,
    ui: props.ui,
  });
  return (
    <v_flex gap={2}>
      {trigger}
      {list}
    </v_flex>
  );
}

export function OSelectMenuList<T = string>(props: {
  listId: string;
  options: SelectMenuItem<T>[];
  current: T;
  onPick: (value: T, cx: Context) => void;
  fixedHeight?: boolean;
  slots?: MenuSlots<SelectMenuItem<T>>;
}): NativeElement {
  return OSelectMenu({
    id: props.listId,
    label: "",
    items: props.options,
    value: props.current,
    onUpdateValue: (value, cx) => props.onPick(value, cx),
    listId: props.listId,
    fixedHeight: props.fixedHeight,
    slots: props.slots,
  });
}
