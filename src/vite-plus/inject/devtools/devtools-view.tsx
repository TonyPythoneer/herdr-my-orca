import { Button, h_flex, TextView, v_flex } from "gpui-base";
import { div, type Color, type Context, type NativeElement } from "gpui-kit";

import { readTheme } from "@/app/runtime/theme-color";
import {
  DEVTOOLS__BUILDERS_TAB_BUTTON_ID,
  DEVTOOLS__CLOSE_BUTTON_ID,
  DEVTOOLS__COMPONENTS_TAB_BUTTON_ID,
  DEVTOOLS__CONSOLE_TAB_BUTTON_ID,
  DEVTOOLS__COPY_SOURCE_BUTTON_ID,
  DEVTOOLS__OPEN_EDITOR_BUTTON_ID,
  DEVTOOLS__REGISTRY_TAB_BUTTON_ID,
  DEVTOOLS__STATE_TAB_BUTTON_ID,
  DEVTOOLS__EDIT_APPLY_BUTTON_ID,
  DEVTOOLS__EDIT_CLEAR_BUTTON_ID,
  DEVTOOLS__EVENTS_TAB_BUTTON_ID,
  DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX,
  DEVTOOLS__PICK_BUTTON_ID,
  DEVTOOLS__PICK_CANDIDATE_ROW_ID_PREFIX,
  DEVTOOLS__ROOT_ID,
  DEVTOOLS__TREE_NEXT_ID,
  DEVTOOLS__TREE_PAGE_ID_PREFIX,
  DEVTOOLS__TREE_PREVIOUS_ID,
} from "@/settings/definitions/ui-ids/devtools-ids";
import { ComponentTreeNodeReference } from "@/vite-plus/inject/observability/component-tree";

export type DevtoolsMode = "components" | "builders" | "events" | "console" | "state" | "registry";

export type DevtoolsEditTarget = Readonly<{ kind: "jsx" | "builder"; sourceId: string }>;

export type DevtoolsConsoleRow = Readonly<{ sequence: number; level: string; text: string }>;

type ObservedTarget = ComponentTreeNodeReference & {
  builderSourceId?: string;
  semanticId?: string;
};

export type DevtoolsSelection =
  | (ObservedTarget & { kind: "jsx"; instanceId: number; jsxSourceId?: string })
  | (ObservedTarget & { kind: "builder" })
  | (ComponentTreeNodeReference & { kind: "layout"; layoutId: string });

export type DevtoolsRow = Readonly<{
  id: string;
  selection: DevtoolsSelection;
  group: string;
  label: string;
  description: string;
  depth: number;
  coverage: string;
  sourceId?: string;
  semanticId?: string;
  nodeId: number;
  treeKey?: string;
  expandable?: boolean;
  expanded?: boolean;
  toggleOnly?: boolean;
  revealsNativeTerminal?: boolean;
  viewIds?: readonly number[];
}>;

export type DevtoolsDetails = Readonly<{
  title: string;
  sourceId?: string;
  builderSourceId?: string;
  semanticId?: string;
  nodeId: number;
  coverage: string;
  bounds?: Readonly<{ x: number; y: number; width: number; height: number }>;
  childIds: readonly number[];
  linkedRows: readonly DevtoolsRow[];
  builder?: DevtoolsRow;
  style?: string;
  props?: readonly string[];
  state?: readonly string[];
  styles?: readonly string[];
  items?: readonly string[];
  slots?: readonly string[];
  form?: readonly string[];
  editTarget?: DevtoolsEditTarget;
}>;

export type DevtoolsStateRow = Readonly<{ key: string; value: string; parsed: boolean }>;

export type DevtoolsRegistryRow = Readonly<{
  name: string;
  file: string;
  uses: number;
  variants: string;
}>;

export type DevtoolsEventRow = Readonly<{
  sequence: number;
  title: string;
  detail: string;
  durationMs: number;
  outcome: string;
}>;

export type DevtoolsCandidate = Readonly<{
  reference: ComponentTreeNodeReference;
  pinned: boolean;
  label: string;
  sourceId?: string;
  bounds?: Readonly<{ x: number; y: number; width: number; height: number }>;
}>;

export type DevtoolsViewModel = Readonly<{
  mode: DevtoolsMode;
  query: string;
  collecting?: boolean;
  rows: readonly DevtoolsRow[];
  selectedRow?: DevtoolsRow;
  details?: DevtoolsDetails;
  events: readonly DevtoolsEventRow[];
  picker: Readonly<{ enabled: boolean; candidates: readonly DevtoolsCandidate[] }>;
  console: readonly DevtoolsConsoleRow[];
  stateRows: readonly DevtoolsStateRow[];
  registry: readonly DevtoolsRegistryRow[];
  dropped: Readonly<{
    views: number;
    nodes: number;
    attachments: number;
    jsxCallsites: number;
    pickCandidates: number;
    events: number;
  }>;
}>;

type DevtoolsViewProps = {
  model: DevtoolsViewModel;
  pagination: TreePagination;
  searchInput: NativeElement;
  editInput: NativeElement;
  onApplyEdit(cx: Context): void;
  onClearEdits(cx: Context): void;
  onModeChange(mode: DevtoolsMode, cx: Context): void;
  onSelect(selection: DevtoolsSelection, cx: Context): void;
  onToggleExpanded(treeKey: string, cx: Context): void;
  onPickToggle(cx: Context): void;
  onConfirmPick(reference: ComponentTreeNodeReference, cx: Context): void;
  onCopySource(sourceId: string, cx: Context): void;
  onOpenInEditor(sourceId: string, cx: Context): void;
  onClose(cx: Context): void;
};

type Palette = Readonly<{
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

const SYNTAX = Object.freeze({
  tag: "#61afef" as Color,
  key: "#c678dd" as Color,
  string: "#98c379" as Color,
  number: "#d19a66" as Color,
  other: "#56b6c2" as Color,
  changed: "#e5c07b" as Color,
});
const MONO_FONT = "JetBrains Mono";
const TREE_INDENT_PX = 12;
const ROW_HEIGHT_PX = 22;
const TOOLBAR_HEIGHT_PX = 32;
export const TREE_ROWS_PER_PAGE = 100;

function palette(): Palette {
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

function rowButtonId(selection: DevtoolsSelection): string {
  switch (selection.kind) {
    case "jsx":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}${selection.runtimeInstanceId}-${selection.renderId}-${selection.instanceId}`;
    case "builder":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}${selection.runtimeInstanceId}-${selection.renderId}-${selection.nodeId}`;
    case "layout":
      return `${DEVTOOLS__LINKED_COMPONENT_ROW_ID_PREFIX}layout-${selection.layoutId}`;
  }
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (character) => HTML_ESCAPES[character] ?? character);
}

function selectableText(id: string, text: string): NativeElement {
  return TextView.html(id, `<span>${escapeHtml(text)}</span>`).selectable(true);
}

function label(text: string, color: Color, size = 12): NativeElement {
  return div().text_size(size).text_color(color).whitespace_nowrap().child(text);
}

function clickable(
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

function TabButton({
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
  onClick(cx: Context): void;
}): NativeElement {
  return clickable(id, `Show ${title}`, onClick)
    .h_full()
    .px(12)
    .flex()
    .items_center()
    .border_b_2()
    .border_color(active ? colors.primary : colors.surface)
    .child(label(title, active ? colors.foreground : colors.muted));
}

function TabBar({
  model,
  colors,
  onModeChange,
  onClose,
}: Pick<DevtoolsViewProps, "model" | "onModeChange" | "onClose"> & {
  colors: Palette;
}): NativeElement {
  const tabs: [string, string, DevtoolsMode][] = [
    [DEVTOOLS__COMPONENTS_TAB_BUTTON_ID, "Components", "components"],
    [DEVTOOLS__BUILDERS_TAB_BUTTON_ID, "Builders", "builders"],
    [DEVTOOLS__EVENTS_TAB_BUTTON_ID, "Profiler", "events"],
    [DEVTOOLS__CONSOLE_TAB_BUTTON_ID, "Console", "console"],
    [DEVTOOLS__STATE_TAB_BUTTON_ID, "State", "state"],
    [DEVTOOLS__REGISTRY_TAB_BUTTON_ID, "Registry", "registry"],
  ];
  return h_flex()
    .h(TOOLBAR_HEIGHT_PX)
    .flex_shrink_0()
    .bg(colors.surface)
    .border_b_1()
    .border_color(colors.border)
    .child(
      h_flex()
        .h_full()
        .flex_1()
        .children(
          tabs.map(([id, title, mode]) => (
            <TabButton
              id={id}
              title={title}
              active={model.mode === mode}
              colors={colors}
              onClick={(cx) => onModeChange(mode, cx)}
            />
          )),
        ),
    )
    .child(
      clickable(DEVTOOLS__CLOSE_BUTTON_ID, "Close Orca DevTools", (cx) => onClose(cx))
        .px(12)
        .h_full()
        .flex()
        .items_center()
        .child(label("✕", colors.muted)),
    );
}

function TreeToolbar({
  model,
  colors,
  searchInput,
  onPickToggle,
}: Pick<DevtoolsViewProps, "model" | "searchInput" | "onPickToggle"> & {
  colors: Palette;
}): NativeElement {
  const picking = model.picker.enabled;
  return h_flex()
    .h(TOOLBAR_HEIGHT_PX)
    .flex_shrink_0()
    .px(6)
    .gap(6)
    .items_center()
    .border_b_1()
    .border_color(colors.border)
    .child(
      clickable(
        DEVTOOLS__PICK_BUTTON_ID,
        picking ? "Stop picking UI elements" : "Pick a UI element",
        (cx) => onPickToggle(cx),
      )
        .w(26)
        .h(22)
        .rounded_sm()
        .flex()
        .items_center()
        .justify_center()
        .bg(picking ? colors.primary : colors.surface)
        .child(label("⌖", picking ? colors.background : colors.foreground, 14)),
    )
    .child(searchInput)
    .child(label(`${model.rows.length} items`, colors.muted, 11));
}

function disclosure(
  row: DevtoolsRow,
  colors: Palette,
  onToggleExpanded: DevtoolsViewProps["onToggleExpanded"],
): NativeElement {
  const treeKey = row.treeKey;
  if (!row.expandable || treeKey === undefined) return div().w(12);
  return Button.new(`${row.id}-toggle`)
    .accessibility_label(`${row.expanded ? "Collapse" : "Expand"} ${row.label}`)
    .cursor_pointer()
    .on_click((_event, cx) => {
      onToggleExpanded(treeKey, cx);
      cx.stop_propagation();
    })
    .w(12)
    .h_full()
    .flex_shrink_0()
    .child(label(row.expanded ? "▾" : "▸", colors.muted));
}

function treeRow({
  row,
  selected,
  colors,
  onSelect,
  onToggleExpanded,
}: {
  row: DevtoolsRow;
  selected: boolean;
  colors: Palette;
  onSelect(selection: DevtoolsSelection, cx: Context): void;
  onToggleExpanded: DevtoolsViewProps["onToggleExpanded"];
}): NativeElement {
  const treeKey = row.treeKey;
  const tag = Button.new(row.id)
    .accessibility_label(`${row.group}: ${row.label}, ${row.description}`)
    .cursor_pointer()
    .on_click((_event, cx) =>
      row.toggleOnly && treeKey !== undefined
        ? onToggleExpanded(treeKey, cx)
        : onSelect(row.selection, cx),
    )
    .h_full()
    .flex_1()
    .min_w_0()
    .flex()
    .items_center()
    .justify_start()
    .gap(6)
    .pr(8)
    .child(label(`<${row.label}>`, SYNTAX.tag))
    .when(row.semanticId !== undefined, (el) =>
      el.child(label(`id="${row.semanticId ?? ""}"`, colors.muted, 11)),
    );
  return h_flex()
    .h(ROW_HEIGHT_PX)
    .flex_shrink_0()
    .items_center()
    .gap(6)
    .pl(8 + row.depth * TREE_INDENT_PX)
    .bg(selected ? colors.selection : colors.background)
    .font_family(MONO_FONT)
    .child(disclosure(row, colors, onToggleExpanded))
    .child(tag);
}

type TreePagination = Readonly<{ page: number; selectPage(page: number, cx: Context): void }>;

function treePageRows(
  rows: readonly DevtoolsRow[],
  render: (row: DevtoolsRow) => NativeElement,
  colors: Palette,
): NativeElement[] {
  const items: NativeElement[] = [];
  let group = "";
  for (const row of rows) {
    if (row.group && row.group !== group)
      items.push(
        div()
          .h(ROW_HEIGHT_PX)
          .px(8)
          .pt(6)
          .pb(2)
          .child(label(row.group, colors.muted, 11)),
      );
    group = row.group;
    items.push(render(row));
  }
  return items;
}

function treePageControls(
  page: number,
  pageCount: number,
  selectPage: TreePagination["selectPage"],
  colors: Palette,
): NativeElement {
  return h_flex()
    .gap(8)
    .px(8)
    .py(4)
    .child(
      Button.new(DEVTOOLS__TREE_PREVIOUS_ID)
        .disabled(page === 0)
        .accessibility_label("Previous tree page")
        .child("Previous")
        .on_click((_event, cx) => selectPage(page - 1, cx)),
    )
    .child(label(`${page + 1} / ${pageCount}`, colors.muted))
    .child(
      Button.new(DEVTOOLS__TREE_NEXT_ID)
        .disabled(page + 1 === pageCount)
        .accessibility_label("Next tree page")
        .child("Next")
        .on_click((_event, cx) => selectPage(page + 1, cx)),
    );
}

function TreePane({
  model,
  pagination,
  colors,
  onSelect,
  onToggleExpanded,
}: Pick<DevtoolsViewProps, "model" | "pagination" | "onSelect" | "onToggleExpanded"> & {
  colors: Palette;
}): NativeElement {
  const selectedId = model.selectedRow?.id;
  const pageCount = Math.max(1, Math.ceil(model.rows.length / TREE_ROWS_PER_PAGE));
  const page = Math.min(pagination.page, pageCount - 1);
  const start = page * TREE_ROWS_PER_PAGE;
  const items = treePageRows(
    model.rows.slice(start, start + TREE_ROWS_PER_PAGE),
    (row) => treeRow({ row, selected: row.id === selectedId, colors, onSelect, onToggleExpanded }),
    colors,
  );
  return v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-tree`)
    .w_1_2()
    .min_w_0()
    .h_full()
    .border_r_1()
    .border_color(colors.border)
    .when(model.collecting, (el) =>
      el.child(div().px(8).py(6).child(label("Collecting rendered components…", colors.muted))),
    )
    .when(pageCount > 1, (el) =>
      el.child(treePageControls(page, pageCount, pagination.selectPage, colors)),
    )
    .when(items.length > 0, (el) =>
      el.child(
        v_flex()
          .id(`${DEVTOOLS__TREE_PAGE_ID_PREFIX}${page}`)
          .flex_1()
          .min_h_0()
          .overflow_y_scroll()
          .children(items),
      ),
    )
    .when(!model.collecting && items.length === 0, (el) =>
      el.child(div().p(12).child(label("No observed items match this search.", colors.muted))),
    );
}

function valueColor(value: string): Color {
  if (value.startsWith('"')) return SYNTAX.string;
  if (/^-?\d/.test(value)) return SYNTAX.number;
  return SYNTAX.other;
}

function valueRow({ line }: { line: string }): NativeElement {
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

function sectionChildren(children: NativeElement | NativeElement[] | undefined): NativeElement[] {
  if (Array.isArray(children)) return children;
  return children ? [children] : [];
}

function Section({
  title,
  colors,
  children,
}: {
  title: string;
  colors: Palette;
  children?: NativeElement | NativeElement[];
}): NativeElement {
  return v_flex()
    .gap(3)
    .pb(8)
    .border_b_1()
    .border_color(colors.border)
    .child(label(title, colors.muted, 11))
    .children(sectionChildren(children));
}

function EditControls({
  colors,
  editInput,
  onApplyEdit,
  onClearEdits,
}: Pick<DevtoolsViewProps, "editInput" | "onApplyEdit" | "onClearEdits"> & {
  colors: Palette;
}): NativeElement {
  const action = (id: string, title: string, description: string, run: (cx: Context) => void) =>
    clickable(id, description, run)
      .px(8)
      .h(22)
      .rounded_sm()
      .flex()
      .items_center()
      .bg(colors.surface)
      .child(label(title, colors.foreground));
  return h_flex()
    .gap(6)
    .items_center()
    .child(editInput)
    .child(
      action(
        DEVTOOLS__EDIT_APPLY_BUTTON_ID,
        "Apply",
        "Apply the override to the selected item",
        onApplyEdit,
      ),
    )
    .child(
      action(DEVTOOLS__EDIT_CLEAR_BUTTON_ID, "Clear", "Clear all DevTools overrides", onClearEdits),
    );
}

function boundsText(bounds: DevtoolsDetails["bounds"]): string | undefined {
  if (!bounds) return;
  return `${bounds.x}, ${bounds.y} · ${bounds.width} × ${bounds.height}`;
}

function SourceSection({
  details,
  colors,
  onCopySource,
  onOpenInEditor,
}: Pick<DevtoolsViewProps, "onCopySource" | "onOpenInEditor"> & {
  details: DevtoolsDetails;
  colors: Palette;
}): NativeElement {
  const copySourceId = details.sourceId ?? details.builderSourceId;
  const bounds = boundsText(details.bounds);
  return (
    <Section title="source" colors={colors}>
      {[
        ...(details.sourceId ? [label(`JSX ${details.sourceId}`, colors.foreground)] : []),
        ...(details.builderSourceId
          ? [label(`Builder ${details.builderSourceId}`, colors.foreground)]
          : []),
        ...(copySourceId
          ? [
              clickable(
                DEVTOOLS__COPY_SOURCE_BUTTON_ID,
                "Copy the repo-relative source location",
                (cx) => onCopySource(copySourceId, cx),
              ).child(label("Copy source location", colors.primary, 11)),
              clickable(
                DEVTOOLS__OPEN_EDITOR_BUTTON_ID,
                "Open the source location in the editor",
                (cx) => onOpenInEditor(copySourceId, cx),
              ).child(label("Open in editor", colors.primary, 11)),
            ]
          : []),
        label(
          `#${details.nodeId} · ${details.coverage}${bounds ? ` · ${bounds}` : ""}${details.semanticId ? ` · id ${details.semanticId}` : ""}`,
          colors.muted,
          11,
        ),
      ]}
    </Section>
  );
}

function valueSection(title: string, lines: readonly string[] | undefined, colors: Palette) {
  if (!lines || lines.length === 0) return [];
  return [
    <Section title={title} colors={colors}>
      {lines.map((line) => valueRow({ line }))}
    </Section>,
  ];
}

function valueSections(details: DevtoolsDetails, colors: Palette): NativeElement[] {
  return [
    valueSection("props", details.props, colors),
    valueSection("styles", details.styles, colors),
    valueSection("items", details.items, colors),
    valueSection("slots", details.slots, colors),
    valueSection("form", details.form, colors),
    valueSection("state", details.state, colors),
    valueSection("style", styleLines(details.style), colors),
  ].flat();
}

function styleLines(style: string | undefined): string[] | undefined {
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

function builderSection(
  details: DevtoolsDetails,
  colors: Palette,
  onSelect: DevtoolsViewProps["onSelect"],
): NativeElement[] {
  const row = details.builder;
  if (!row) return [];
  return [
    <Section title="builder" colors={colors}>
      {clickable(`${rowButtonId(row.selection)}-builder`, `Show builder ${row.label}`, (cx) =>
        onSelect(row.selection, cx),
      )
        .pl(12)
        .font_family(MONO_FONT)
        .child(label(`<${row.label}> ${row.description}`, SYNTAX.tag))}
    </Section>,
  ];
}

function renderedBySection(
  details: DevtoolsDetails,
  colors: Palette,
  onSelect: DevtoolsViewProps["onSelect"],
): NativeElement[] {
  if (details.linkedRows.length === 0) return [];
  return [
    <Section title="rendered by" colors={colors}>
      {details.linkedRows.map((row) =>
        clickable(rowButtonId(row.selection), `${row.group}: ${row.label}`, (cx) =>
          onSelect(row.selection, cx),
        )
          .pl(12)
          .font_family(MONO_FONT)
          .child(label(`<${row.label}> ${row.description}`, SYNTAX.tag)),
      )}
    </Section>,
  ];
}

function emptyDetails(
  pane: NativeElement,
  selected: DevtoolsRow | undefined,
  colors: Palette,
): NativeElement {
  if (selected?.selection.kind === "layout")
    return pane
      .child(label(`<${selected.label}>`, SYNTAX.tag, 14).font_family(MONO_FONT))
      .child(label(selected.description, colors.muted, 11));
  return pane.child(
    label("Select an element in the tree, or use ⌖ to pick one in the app.", colors.muted),
  );
}

function DetailsPane({
  model,
  colors,
  editInput,
  onApplyEdit,
  onClearEdits,
  onSelect,
  onCopySource,
  onOpenInEditor,
}: Pick<
  DevtoolsViewProps,
  | "model"
  | "editInput"
  | "onApplyEdit"
  | "onClearEdits"
  | "onSelect"
  | "onCopySource"
  | "onOpenInEditor"
> & { colors: Palette }): NativeElement {
  const details = model.details;
  const pane = v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-details`)
    .flex_1()
    .min_w_0()
    .h_full()
    .overflow_y_scroll()
    .p(10)
    .gap(10)
    .accessibility_label("Selection details");
  if (!details) return emptyDetails(pane, model.selectedRow, colors);
  return pane
    .child(
      h_flex()
        .gap(6)
        .items_center()
        .font_family(MONO_FONT)
        .child(label(`<${details.title}>`, SYNTAX.tag, 14)),
    )
    .when(details.editTarget !== undefined, (el) =>
      el.child(
        <EditControls
          colors={colors}
          editInput={editInput}
          onApplyEdit={onApplyEdit}
          onClearEdits={onClearEdits}
        />,
      ),
    )
    .children(valueSections(details, colors))
    .children(builderSection(details, colors, onSelect))
    .children(renderedBySection(details, colors, onSelect))
    .child(
      <SourceSection
        details={details}
        colors={colors}
        onCopySource={onCopySource}
        onOpenInEditor={onOpenInEditor}
      />,
    );
}

function PickCandidates({
  model,
  colors,
  onConfirmPick,
}: Pick<DevtoolsViewProps, "model" | "onConfirmPick"> & { colors: Palette }): NativeElement {
  if (!model.picker.enabled) return div();
  return v_flex()
    .px(8)
    .py(4)
    .gap(2)
    .border_t_1()
    .border_color(colors.border)
    .child(
      label(
        model.picker.candidates.length
          ? "Click the highlighted element to select it"
          : "Move the pointer over the app; the element under it is outlined",
        colors.primary,
        11,
      ),
    )
    .children(
      model.picker.candidates.map((candidate) =>
        clickable(
          `${DEVTOOLS__PICK_CANDIDATE_ROW_ID_PREFIX}${candidate.reference.runtimeInstanceId}-${candidate.reference.renderId}-${candidate.reference.nodeId}`,
          `${candidate.pinned ? "Select pinned" : "Unpinned"} candidate ${candidate.label}`,
          (cx) => onConfirmPick(candidate.reference, cx),
        )
          .font_family(MONO_FONT)
          .child(
            label(
              `${candidate.pinned ? "●" : "○"} <${candidate.label}> ${candidate.sourceId ?? ""}`,
              colors.foreground,
              11,
            ),
          ),
      ),
    );
}

function eventColor(title: string, colors: Palette): Color {
  if (title.includes("render")) return SYNTAX.tag;
  if (title.startsWith("invalidation")) return SYNTAX.changed;
  if (title.startsWith("store") || title.startsWith("user")) return SYNTAX.key;
  if (title.startsWith("api") || title.startsWith("storage")) return SYNTAX.other;
  return colors.muted;
}

function profilerRow({
  event,
  colors,
}: {
  event: DevtoolsEventRow;
  colors: Palette;
}): NativeElement {
  return h_flex()
    .h(ROW_HEIGHT_PX)
    .flex_shrink_0()
    .px(8)
    .gap(10)
    .items_center()
    .border_b_1()
    .border_color(colors.border)
    .child(
      div()
        .w(56)
        .child(label(`#${event.sequence}`, colors.muted, 11)),
    )
    .child(
      div()
        .w(150)
        .text_size(11)
        .text_color(eventColor(event.title, colors))
        .child(
          selectableText(`${DEVTOOLS__ROOT_ID}-profiler-${event.sequence}-title`, event.title),
        ),
    )
    .child(
      div()
        .w(60)
        .flex()
        .justify_end()
        .child(
          label(
            `${event.durationMs} ms`,
            event.outcome === "success" ? colors.foreground : colors.error,
            11,
          ),
        ),
    )
    .child(
      div()
        .flex_1()
        .min_w_0()
        .truncate()
        .text_size(11)
        .text_color(colors.muted)
        .child(
          selectableText(`${DEVTOOLS__ROOT_ID}-profiler-${event.sequence}-detail`, event.detail),
        ),
    );
}

function ProfilerPane({
  model,
  colors,
}: {
  model: DevtoolsViewModel;
  colors: Palette;
}): NativeElement {
  return v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-profiler`)
    .flex_1()
    .min_h(0)
    .overflow_y_scroll()
    .font_family(MONO_FONT)
    .accessibility_label("Recent recorder events")
    .children([...model.events].reverse().map((event) => profilerRow({ event, colors })))
    .when(model.events.length === 0, (el) =>
      el.child(div().p(12).child(label("No matching recorder events.", colors.muted))),
    );
}

function ConsolePane({
  model,
  colors,
}: {
  model: DevtoolsViewModel;
  colors: Palette;
}): NativeElement {
  const levelColor = (level: string): Color => {
    if (level === "error") return colors.error;
    if (level === "warn") return colors.warning;
    return colors.foreground;
  };
  return v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-console`)
    .flex_1()
    .min_h(0)
    .overflow_y_scroll()
    .font_family(MONO_FONT)
    .accessibility_label("Captured console output")
    .children(
      model.console.map((entry) =>
        h_flex()
          .px(8)
          .py(3)
          .gap(8)
          .border_b_1()
          .border_color(colors.border)
          .child(
            div()
              .w(48)
              .flex_shrink_0()
              .child(label(`#${entry.sequence}`, colors.muted, 11)),
          )
          .child(
            div()
              .flex_1()
              .min_w_0()
              .text_size(12)
              .text_color(levelColor(entry.level))
              .child(selectableText(`${DEVTOOLS__ROOT_ID}-console-${entry.sequence}`, entry.text)),
          ),
      ),
    )
    .when(model.console.length === 0, (el) =>
      el.child(div().p(12).child(label("No console output captured yet.", colors.muted))),
    );
}

function StatusBar({
  model,
  colors,
}: {
  model: DevtoolsViewModel;
  colors: Palette;
}): NativeElement {
  const { dropped } = model;
  return h_flex()
    .h(22)
    .flex_shrink_0()
    .px(8)
    .items_center()
    .bg(colors.surface)
    .border_t_1()
    .border_color(colors.border)
    .child(
      label(
        `Dropped · views ${dropped.views} · builders ${dropped.nodes} · attachments ${dropped.attachments} · JSX ${dropped.jsxCallsites} · picks ${dropped.pickCandidates} · events ${dropped.events}`,
        colors.muted,
        10,
      ),
    );
}

function TreeBody({
  model,
  pagination,
  colors,
  editInput,
  onApplyEdit,
  onClearEdits,
  onSelect,
  onToggleExpanded,
  onCopySource,
  onOpenInEditor,
}: Pick<
  DevtoolsViewProps,
  | "model"
  | "pagination"
  | "editInput"
  | "onApplyEdit"
  | "onClearEdits"
  | "onSelect"
  | "onToggleExpanded"
  | "onCopySource"
  | "onOpenInEditor"
> & { colors: Palette }): NativeElement {
  return h_flex()
    .flex_1()
    .min_h(0)
    .child(
      <TreePane
        model={model}
        pagination={pagination}
        colors={colors}
        onSelect={onSelect}
        onToggleExpanded={onToggleExpanded}
      />,
    )
    .child(
      <DetailsPane
        model={model}
        colors={colors}
        editInput={editInput}
        onApplyEdit={onApplyEdit}
        onClearEdits={onClearEdits}
        onSelect={onSelect}
        onCopySource={onCopySource}
        onOpenInEditor={onOpenInEditor}
      />,
    );
}

function listRow(id: string, columns: readonly string[], colors: Palette): NativeElement {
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

function StatePane({
  model,
  colors,
  editInput,
  onApplyEdit,
}: Pick<DevtoolsViewProps, "model" | "editInput" | "onApplyEdit"> & {
  colors: Palette;
}): NativeElement {
  return v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-state`)
    .flex_1()
    .min_h(0)
    .overflow_y_scroll()
    .font_family(MONO_FONT)
    .accessibility_label("Shared state")
    .child(
      h_flex()
        .p(6)
        .gap(6)
        .child(editInput)
        .child(
          clickable(DEVTOOLS__EDIT_APPLY_BUTTON_ID, "Write the shared state value", (cx) =>
            onApplyEdit(cx),
          ).child(label("Set key = json", colors.primary, 11)),
        ),
    )
    .children(
      model.stateRows.map((row) =>
        listRow(
          `${DEVTOOLS__ROOT_ID}-state-${row.key}`,
          [row.key, row.value, row.parsed ? "parsed" : "not parsed, init used"],
          colors,
        ),
      ),
    )
    .when(model.stateRows.length === 0, (el) =>
      el.child(div().p(12).child(label("No shared state registered.", colors.muted))),
    );
}

function RegistryPane({
  model,
  colors,
}: {
  model: DevtoolsViewModel;
  colors: Palette;
}): NativeElement {
  return v_flex()
    .id(`${DEVTOOLS__ROOT_ID}-registry`)
    .flex_1()
    .min_h(0)
    .overflow_y_scroll()
    .font_family(MONO_FONT)
    .accessibility_label("Component registry")
    .children(
      model.registry.map((row) =>
        listRow(
          `${DEVTOOLS__ROOT_ID}-registry-${row.name}`,
          [row.name, row.file, `${row.uses} used`, row.variants],
          colors,
        ),
      ),
    )
    .when(model.registry.length === 0, (el) =>
      el.child(div().p(12).child(label("No components observed.", colors.muted))),
    );
}

function sidePane(
  model: DevtoolsViewModel,
  colors: Palette,
  editInput: NativeElement,
  onApplyEdit: DevtoolsViewProps["onApplyEdit"],
): NativeElement {
  if (model.mode === "events") return <ProfilerPane model={model} colors={colors} />;
  if (model.mode === "registry") return <RegistryPane model={model} colors={colors} />;
  if (model.mode === "state")
    return (
      <StatePane model={model} colors={colors} editInput={editInput} onApplyEdit={onApplyEdit} />
    );
  return <ConsolePane model={model} colors={colors} />;
}

export function devtoolsView({
  model,
  pagination,
  searchInput,
  editInput,
  onApplyEdit,
  onClearEdits,
  onModeChange,
  onSelect,
  onToggleExpanded,
  onPickToggle,
  onConfirmPick,
  onCopySource,
  onOpenInEditor,
  onClose,
}: DevtoolsViewProps): NativeElement {
  const colors = palette();
  const tree = model.mode === "components" || model.mode === "builders";
  const root = v_flex()
    .id(DEVTOOLS__ROOT_ID)
    .accessibility_label("Orca DevTools inspector")
    .size_full()
    .bg(colors.background)
    .text_color(colors.foreground)
    .child(<TabBar model={model} colors={colors} onModeChange={onModeChange} onClose={onClose} />);
  if (!tree)
    return root
      .child(sidePane(model, colors, editInput, onApplyEdit))
      .child(<StatusBar model={model} colors={colors} />);
  return root
    .child(
      <TreeToolbar
        model={model}
        colors={colors}
        searchInput={searchInput}
        onPickToggle={onPickToggle}
      />,
    )
    .child(
      <TreeBody
        model={model}
        pagination={pagination}
        colors={colors}
        editInput={editInput}
        onApplyEdit={onApplyEdit}
        onClearEdits={onClearEdits}
        onSelect={onSelect}
        onToggleExpanded={onToggleExpanded}
        onCopySource={onCopySource}
        onOpenInEditor={onOpenInEditor}
      />,
    )
    .child(<PickCandidates model={model} colors={colors} onConfirmPick={onConfirmPick} />)
    .child(<StatusBar model={model} colors={colors} />);
}
