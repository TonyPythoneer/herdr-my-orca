import { Button, h_flex, TextView } from "gpui-base";
import { div, type Color, type Context, type NativeElement } from "gpui-kit";
import { readTheme } from "@/app/runtime/theme-color";
import { DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX } from "@/settings/definitions/ui-ids/devtools-ids";
import type {
  DevtoolsDetails,
  DevtoolsRow,
  DevtoolsSelection,
  DevtoolsViewProps,
} from "@/devtools/ui/devtools-view.types";

export type Palette = Readonly<{
  background: Color;
  surface: Color;
  foreground: Color;
  muted: Color;
  border: Color;
  selection: Color;
  primary: Color;
  warning: Color;
  error: Color;
}>;
export const SYNTAX = Object.freeze({
  tag: "#61afef" as Color,
  key: "#c792ea" as Color,
  string: "#ff8a66" as Color,
  number: "#7aa2ff" as Color,
  other: "#997fff" as Color,
  changed: "#e5c07b" as Color,
  typeLabel: "#809fae" as Color,
  colon: "#bdc6cf" as Color,
});
export const NUXT = Object.freeze({
  background: "#151515" as Color,
  panel: "#121212" as Color,
  surface: "#1c1c1c" as Color,
  hover: "#232323" as Color,
  border: "#2e2e2e" as Color,
  foreground: "#dfe0e2" as Color,
  muted: "#8a8a8a" as Color,
  primary: "#60a5fa" as Color,
  brand: "#3b82f6" as Color,
  activeTab: "#60a5fa" as Color,
  selectedStore: "#2563eb" as Color,
  pickedRow: "#1d4ed8" as Color,
  pickedPulse: "#60a5fa" as Color,
  focusBorder: "#33507e" as Color,
  white: "#ffffff" as Color,
});
export const MONO_FONT = "JetBrains Mono";
export const TREE_INDENT_PX = 15;
export const ROW_HEIGHT_PX = 22;
export const TOOLBAR_HEIGHT_PX = 32;
export function palette(): Palette {
  const tokens = readTheme();
  const pick = (key: string, fallback: Color): Color => (tokens[key] ?? fallback) as Color;
  return {
    background: pick("background", "#1e1e1e"),
    surface: pick("surface", "#252526"),
    foreground: pick("foreground", "#d4d4d4"),
    muted: pick("muted_foreground", "#8a8a8a"),
    border: pick("border", "#3c3c3c"),
    selection: pick("selection", "#264f78"),
    primary: pick("primary", "#61afef"),
    warning: pick("accent", "#e5c07b"),
    error: pick("destructive", "#e06c75"),
  };
}
export function rowButtonId(selection: DevtoolsSelection): string {
  switch (selection.kind) {
    case "jsx":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}${selection.runtimeInstanceId}-${selection.renderId}-${selection.instanceId}`;
    case "builder":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}${selection.runtimeInstanceId}-${selection.renderId}-${selection.nodeId}`;
    case "layout":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}layout-${selection.layoutId}`;
  }
}
export function escapeHtml(text: string): string {
  const htmlEscapes: Readonly<Record<string, string>> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  };
  return text.replace(/[&<>"]/g, (character) => htmlEscapes[character] ?? character);
}
export function codeBlock(id: string, text: string, language = "json"): NativeElement {
  const fence = text.includes("```") ? "````" : "```";
  return TextView.markdown(id, `${fence}${language}\n${text}\n${fence}`).selectable(true);
}
export function selectableText(id: string, text: string): NativeElement {
  return TextView.html(id, `<span>${escapeHtml(text)}</span>`).selectable(true);
}
export function label(text: string, color: Color, size = 12): NativeElement {
  return div().text_size(size).text_color(color).whitespace_nowrap().child(text);
}
export function clickable(
  id: string,
  accessibleLabel: string,
  onClick: (cx: Context) => void,
): NativeElement {
  return div()
    .id(id)
    .role("button")
    .accessibility_label(accessibleLabel)
    .cursor_pointer()
    .on_click((_event, cx) => onClick(cx));
}
export function TabButton({
  id,
  title,
  active,
  colors,
  onClick,
}: {
  id: string;
  title: string;
  active: boolean;
  colors: Palette;
  onClick: (cx: Context) => void;
}): NativeElement {
  return clickable(id, `Show ${title}`, onClick)
    .h_full()
    .px(16)
    .flex()
    .items_center()
    .border_b_2()
    .border_color(active ? NUXT.activeTab : NUXT.panel)
    .hover((style) => style.bg(NUXT.hover))
    .child(label(title, active ? NUXT.activeTab : colors.foreground, 15));
}
export function searchBox(input: NativeElement): NativeElement {
  return h_flex()
    .h(36)
    .flex_1()
    .min_w(0)
    .px(12)
    .items_center()
    .rounded(6)
    .border_1()
    .border_color(NUXT.focusBorder)
    .bg(NUXT.panel)
    .child(input);
}
export function disclosure(
  row: DevtoolsRow,
  colors: Palette,
  onToggleExpanded: DevtoolsViewProps["onToggleExpanded"],
  colorOverride?: Color,
): NativeElement {
  const treeKey = row.treeKey;
  if (!row.expandable || treeKey === undefined) return div().w(16);
  return Button.new(`${row.id}-toggle`)
    .accessibility_label(
      `${row.expanded ? "Collapse" : "Expand"} ${row.label}, ${row.childCount ?? 0} children`,
    )
    .cursor_pointer()
    .on_click((_event, cx) => {
      onToggleExpanded(treeKey, cx);
      cx.stop_propagation();
    })
    .w(16)
    .h_full()
    .flex_shrink_0()
    .child(label(row.expanded ? "▾" : "▸", colorOverride ?? colors.primary, 13));
}
export function valueColor(value: string): Color {
  if (value.startsWith('"')) return SYNTAX.string;
  if (/^-?\d/.test(value)) return SYNTAX.number;
  return SYNTAX.other;
}
export function valueRow({ line }: { line: string }): NativeElement {
  const changed = line.startsWith("* ");
  const text = changed ? line.slice(2) : line;
  const separator = text.indexOf(" = ");
  const key = separator < 0 ? text : text.slice(0, separator);
  const value = separator < 0 ? "" : text.slice(separator + 3);
  return h_flex()
    .gap(4)
    .pl(12)
    .font_family(MONO_FONT)
    .child(label(changed ? "●" : " ", SYNTAX.changed, 10))
    .child(label(`${key}:`, SYNTAX.key))
    .child(div().min_w_0().truncate().text_size(12).text_color(valueColor(value)).child(value));
}
export function sectionChildren(
  children: NativeElement | NativeElement[] | undefined,
): NativeElement[] {
  if (Array.isArray(children)) return children;
  return children ? [children] : [];
}
export function boundsText(bounds: DevtoolsDetails["bounds"]): string | undefined {
  if (!bounds) return;
  return `${bounds.x}, ${bounds.y} · ${bounds.width} × ${bounds.height}`;
}
export function eventColor(title: string, colors: Palette): Color {
  if (title.includes("render")) return SYNTAX.tag;
  if (title.startsWith("invalidation")) return SYNTAX.changed;
  if (title.startsWith("store") || title.startsWith("user")) return SYNTAX.key;
  if (title.startsWith("api") || title.startsWith("storage")) return SYNTAX.other;
  return colors.muted;
}
export function listRow(id: string, columns: readonly string[], colors: Palette): NativeElement {
  return h_flex()
    .id(id)
    .px(8)
    .py(3)
    .gap(8)
    .border_b_1()
    .border_color(colors.border)
    .children(
      columns.map((text, index) =>
        div()
          .flex_1()
          .min_w_0()
          .text_size(12)
          .text_color(index === 0 ? colors.foreground : colors.muted)
          .child(selectableText(`${id}-${index}`, text)),
      ),
    );
}
export function styleLines(style: string | undefined): string[] | undefined {
  if (!style) return;
  return style
    .split(/(?=\.[a-z_][\w]*\()/)
    .filter(Boolean)
    .map((step) => {
      const open = step.indexOf("(");
      const name = step.slice(1, open);
      const value = step.slice(open + 1, -1);
      return `${name} = ${value || "true"}`;
    });
}

export type ListHeaderColumn = Readonly<{
  title: string;
  widthPx?: number;
  alignRight?: boolean;
}>;
export function listHeader({
  id,
  columns,
  gapPx = 8,
  padPx = 8,
}: {
  id: string;
  columns: readonly ListHeaderColumn[];
  gapPx?: number;
  padPx?: number;
}): NativeElement {
  return h_flex()
    .id(id)
    .accessibility_label(`Columns: ${columns.map((column) => column.title).join(", ")}`)
    .flex_shrink_0()
    .px(padPx)
    .py(4)
    .gap(gapPx)
    .items_center()
    .border_b_1()
    .border_color(NUXT.border)
    .bg(NUXT.surface)
    .children(
      columns.map((column) => {
        const cell = div().min_w_0();
        const sized =
          column.widthPx === undefined ? cell.flex_1() : cell.w(column.widthPx).flex_shrink_0();
        const aligned = column.alignRight ? sized.flex().justify_end() : sized;
        return aligned.child(label(column.title, NUXT.activeTab, 11));
      }),
    );
}
