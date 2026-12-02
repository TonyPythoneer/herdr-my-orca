import {
  PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
  PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_ORCA_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__PLUS_ORCA_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__SEARCH_ORCA_RIGHT_SIDEBAR_AGENTS_SVG,
  PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
} from "../../../config/definitions/product-assets.js";
import { MOD__ORCA_WORKSPACE_SETTINGS_ID, MOD__ORCA_SIDEBAR_PROJECTS_ID } from "../../../config/definitions/mod-ids.js";
import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import {
  WORKSPACE_OPTIONS__OPTION_ID_PREFIX,
  WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
  WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX,
  WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID,
} from "../../../config/definitions/ui-ids/workspace-settings-ids.js";
import { LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID } from "../../../config/definitions/ui-ids/left-sidebar-ids.js";
import {
  WORKSPACE_SETTINGS__BADGE_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__BADGE_LINE_HEIGHT_PX,
  WORKSPACE_SETTINGS__BADGE_MAX_COUNT,
  WORKSPACE_SETTINGS__BADGE_RIGHT_PX,
  WORKSPACE_SETTINGS__BADGE_SIZE_PX,
  WORKSPACE_SETTINGS__BADGE_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__BADGE_TOP_PX,
  WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_BOTTOM_MARGIN_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_HEIGHT_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HEIGHT_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__GROUP_TOGGLE_TOP_MARGIN_PX,
  WORKSPACE_SETTINGS__HEADING_BOTTOM_PADDING_PX,
  WORKSPACE_SETTINGS__HEADING_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__HEADING_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__HEADING_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_HEIGHT_PX,
  WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX,
  WORKSPACE_SETTINGS__LABEL_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__LABEL_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__LABEL_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY,
  WORKSPACE_SETTINGS__OPTION_MARK_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTION_VALUE_MAX_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTION_VALUE_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__OPTIONS_POPUP_HEIGHT_PX,
  WORKSPACE_SETTINGS__OPTIONS_POPUP_WIDTH_PX,
  WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX,
  WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__ROOT_BOTTOM_PADDING_PX,
  WORKSPACE_SETTINGS__ROOT_GAP_PX,
  WORKSPACE_SETTINGS__ROOT_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__ROOT_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_BORDER_RADIUS_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_GAP_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__SEARCH_TRIGGER_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__SEPARATOR_HEIGHT_PX,
  WORKSPACE_SETTINGS__SEPARATOR_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SETTINGS__SEPARATOR_VERTICAL_MARGIN_PX,
  WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX,
} from "../../../config/ui-settings/workspace-settings-layout.js";
import {
  View,
  div,
  svg,
  type Color,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type NativeElement,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  theme,
  run,
  openOverlay,
  closeOverlay,
  shared,
  window as appWindow,
  layout,
  props,
} from "herdr";
import { IconButton } from "../../extensions/icon-button.js";
import { themeColor } from "../../extensions/theme-color.js";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "../../../config/ui-settings/sidebar-animation.js";
import {
  SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY as PROJECTS_ALL_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_COUNT_KEY as PROJECTS_COUNT_KEY,
  activeFilterCount,
  migrateLegacyProjectsShared,
  pickAndOpenWorkspaceForProjectFolder,
  readOptions,
  readProjectChoices,
  toggledVisibleHosts,
  workspaceHostChoices,
  workspaceMachineCount,
  writeOptions,
  type OptionKey,
  type Options,
} from "../../../services/workspace-settings/workspace-options.js";

type NavTheme = {
  surface: Color;
  background: Color;
  dim: Color;
  border: Color;
  foreground: Color;
  muted: Color;
  popover: Color;
  selected: Color;
  hover: Color;
  accent: Color;
  accent_foreground: Color;
};
type NavNode = { id?: string; children?: NavNode[]; size?: { px?: number } };
const SETTINGS_ROW_KIND = {
  label: "label",
  heading: "heading",
  separator: "separator",
  gap: "gap",
  groupby: "groupby",
  action: "action",
  page: "page",
  back: "back",
  toggle: "toggle",
  radio: "radio",
  host: "host",
  hostAll: "hostAll",
  project: "project",
  projectClear: "projectClear",
} as const;
type RowKind = (typeof SETTINGS_ROW_KIND)[keyof typeof SETTINGS_ROW_KIND];
type Row = {
  kind: RowKind;
  text?: string;
  command?: string;
  label?: string;
  value?: string;
  key?: OptionKey;
  page?: string;
  host?: string | null;
  project?: string;
  checked?: boolean;
  disabled?: boolean;
  note?: string;
};
type Choice = readonly [string, string];

const PAGE = {
  hosts: "hosts",
  projects: "projects",
  sort: "sort",
  projectOrder: "projectOrder",
} as const;
const WORKSPACE_OPTIONS_MENU = "workspace-options";
const SELF_MOD = MOD__ORCA_WORKSPACE_SETTINGS_ID;
const PICKER_MOD = "picker";
const LEFT_SIDEBAR_ID = "left-sidebar";
const LEFT_SIDEBAR_OPEN_PX_KEY = "left-sidebar.openPx";
const WORKSPACE_OPTIONS_LABEL = "Workspace options";
const ALL_PROJECTS_LABEL = "All projects";
const PROJECTS_LABEL = "Projects";
const BACK_LABEL = "Back";
const UNAVAILABLE_LABEL = "Unavailable";
const BADGE_OVERFLOW_TEXT = "9+";
const CHECK_MARK = "✓";
const RADIO_MARK = "●";
const HEX6 = /^#[0-9a-f]{6}$/i;

const ICON = {
  search: PRODUCT_ASSET__SEARCH_ORCA_RIGHT_SIDEBAR_AGENTS_SVG,
  chevronsUpDown: PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
  chevronsDownUp: PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
  slidersHorizontal: PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
  folderPlus: PRODUCT_ASSET__FOLDER_PLUS_ORCA_SIDEBAR_TOP_SVG,
  plus: PRODUCT_ASSET__PLUS_ORCA_SIDEBAR_TOP_SVG,
} as const;

const COLOR = {
  searchBg: "#f0f0f00d",
  searchHoverBg: "#f0f0f014",
  searchText: "#f0f0f099",
  searchIcon: "#f0f0f04d",
  groupSelectedBg: "#f0f0f01a",
  projectsTitle: "#8a8a8a",
} as const;

const SORT_CHOICES: Choice[] = [
  ["name", "Name"],
  ["smart", "Agent Activity"],
  ["recent", "Recent"],
  ["repo", "Project"],
  ["manual", "Manual"],
];
const PROJECT_ORDER_CHOICES: Choice[] = [
  ["manual", "Manual"],
  ["name", "Name"],
  ["recent", "Recent"],
];
const GROUP_BY_CHOICES: Choice[] = [
  ["none", "None"],
  ["workspace-status", "Status"],
  ["repo", "Project"],
];

const NON_NAV_KINDS: ReadonlySet<RowKind> = new Set<RowKind>([
  SETTINGS_ROW_KIND.separator,
  SETTINGS_ROW_KIND.label,
  SETTINGS_ROW_KIND.heading,
  SETTINGS_ROW_KIND.gap,
  SETTINGS_ROW_KIND.groupby,
]);
const CHECK_KINDS: ReadonlySet<RowKind> = new Set<RowKind>([
  SETTINGS_ROW_KIND.radio,
  SETTINGS_ROW_KIND.host,
  SETTINGS_ROW_KIND.hostAll,
  SETTINGS_ROW_KIND.project,
  SETTINGS_ROW_KIND.toggle,
]);

function readTheme(): NavTheme {
  const raw = theme();
  return {
    surface: themeColor(raw.surface),
    background: themeColor(raw.background),
    dim: themeColor(raw.dim),
    border: themeColor(raw.border),
    foreground: themeColor(raw.foreground),
    muted: themeColor(raw.muted),
    popover: themeColor(raw.popover),
    selected: themeColor(raw.selected),
    hover: themeColor(raw.hover),
    accent: themeColor(raw.accent),
    accent_foreground: themeColor(raw.accent_foreground),
  };
}

function find(node: NavNode, id: string): NavNode | null {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function labelOf(choices: Choice[], value: string): string {
  return choices.find(([id]) => id === value)?.[1] ?? choices[0][1];
}

function filterCount(count: number): string {
  return `${count} filter${count === 1 ? "" : "s"}`;
}

function withAlpha(color: Color, alpha: string): Color {
  return `${color}${alpha}`;
}

function sidebarFrame(inner: NativeElement): NativeElement {
  const open = shared(LEFT_SIDEBAR_OPEN_PX_KEY) as number;
  const px = find(layout() as NavNode, LEFT_SIDEBAR_ID)?.size?.px as number;
  if (!(open > 0) || !(px > 0) || px >= open - 0.5) return inner;
  const k = px / open;
  const surface = themeColor(theme().surface);
  const cover = Math.max(0, Math.min(1, 1 - (k - 0.15) / 0.85));
  const alpha = Math.round(cover * 255)
    .toString(16)
    .padStart(2, "0");
  return div()
    .size_full()
    .overflow_hidden()
    .relative()
    .child(
      div()
        .w(open)
        .h_full()
        .relative()
        .left(-(1 - k) * SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX)
        .child(inner),
    )
    .child(
      div()
        .absolute()
        .top(0)
        .left(0)
        .right(0)
        .bottom(0)
        .bg(HEX6.test(surface) ? withAlpha(surface, alpha) : surface),
    );
}

function SearchWorktreesTrigger(): NativeElement {
  return h_flex()
    .id(LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID)
    .w_full()
    .h(WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX)
    .px(WORKSPACE_SETTINGS__SEARCH_TRIGGER_HORIZONTAL_PADDING_PX)
    .gap(WORKSPACE_SETTINGS__SEARCH_TRIGGER_GAP_PX)
    .items_center()
    .rounded(WORKSPACE_SETTINGS__SEARCH_TRIGGER_BORDER_RADIUS_PX)
    .bg(COLOR.searchBg)
    .text_size(WORKSPACE_SETTINGS__SEARCH_TRIGGER_TEXT_SIZE_PX)
    .font_medium()
    .text_color(COLOR.searchText)
    .cursor_pointer()
    .role("button")
    .accessibility_label("Search worktrees")
    .hover((s) => s.bg(COLOR.searchHoverBg))
    .on_click(() => run("mod.open", { name: PICKER_MOD }))
    .child(
      svg(ICON.search)
        .size(WORKSPACE_SETTINGS__SEARCH_TRIGGER_ICON_SIZE_PX)
        .flex_none()
        .text_color(COLOR.searchIcon),
    )
    .child(div().flex_1().child("Search"));
}

function collapseAllButton(t: NavTheme, allCollapsed: boolean): NativeElement {
  return IconButton(
    WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID,
    allCollapsed ? "Expand all projects" : "Collapse all projects",
    svg(allCollapsed ? ICON.chevronsUpDown : ICON.chevronsDownUp).size(
      WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
    ),
    {
      t,
      onActivate: () =>
        run(
          allCollapsed ? `${MOD__ORCA_SIDEBAR_PROJECTS_ID}.expand-all` : `${MOD__ORCA_SIDEBAR_PROJECTS_ID}.collapse-all`,
        ),
    },
  );
}

function badge(t: NavTheme, filters: number): NativeElement {
  return div()
    .absolute()
    .top(WORKSPACE_SETTINGS__BADGE_TOP_PX)
    .right(WORKSPACE_SETTINGS__BADGE_RIGHT_PX)
    .h(WORKSPACE_SETTINGS__BADGE_SIZE_PX)
    .min_w(WORKSPACE_SETTINGS__BADGE_SIZE_PX)
    .px(WORKSPACE_SETTINGS__BADGE_HORIZONTAL_PADDING_PX)
    .rounded_full()
    .bg(t.accent)
    .flex()
    .items_center()
    .justify_center()
    .text_size(WORKSPACE_SETTINGS__BADGE_TEXT_SIZE_PX)
    .line_height(`${WORKSPACE_SETTINGS__BADGE_LINE_HEIGHT_PX}px`)
    .text_color(t.accent_foreground)
    .child(filters > WORKSPACE_SETTINGS__BADGE_MAX_COUNT ? BADGE_OVERFLOW_TEXT : String(filters));
}

function optionsButton(t: NavTheme): NativeElement {
  const filters = activeFilterCount(readOptions());
  const summary = filters
    ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)})`
    : WORKSPACE_OPTIONS_LABEL;
  return IconButton(
    WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID,
    filters
      ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)} active)`
      : WORKSPACE_OPTIONS_LABEL,
    svg(ICON.slidersHorizontal).size(WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX).flex_none(),
    {
      t,
      tooltip: summary,
      onActivate: () =>
        openOverlay({
          mod: SELF_MOD,
          kind: "popup",
          width: WORKSPACE_SETTINGS__OPTIONS_POPUP_WIDTH_PX,
          height: WORKSPACE_SETTINGS__OPTIONS_POPUP_HEIGHT_PX,
          props: { navMenu: WORKSPACE_OPTIONS_MENU },
        }),
    },
  )
    .relative()
    .when(filters > 0, (el) => el.child(badge(t, filters)));
}

function addProjectButton(t: NavTheme): NativeElement {
  return IconButton(
    WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
    "Add project",
    svg(ICON.folderPlus).size(WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX),
    {
      t,
      onActivate: () => void pickAndOpenWorkspaceForProjectFolder(),
    },
  );
}

function hostPatch(row: Row, o: Options): Partial<Options> | null {
  return toggledVisibleHosts(
    row.host as string | null,
    workspaceHostChoices().map((h) => h.id),
    o.visibleWorkspaceHostIds,
  );
}

const OPTION_PATCH: Partial<Record<RowKind, (row: Row, o: Options) => Partial<Options> | null>> = {
  [SETTINGS_ROW_KIND.toggle]: (row, o) => {
    const key = row.key as OptionKey;
    return { [key]: !o[key] };
  },
  [SETTINGS_ROW_KIND.radio]: (row) => {
    const key = row.key as OptionKey;
    return { [key]: row.value };
  },
  [SETTINGS_ROW_KIND.groupby]: (row) => ({ groupBy: row.value as string }),
  [SETTINGS_ROW_KIND.hostAll]: () => ({ visibleWorkspaceHostIds: null }),
  [SETTINGS_ROW_KIND.host]: hostPatch,
  [SETTINGS_ROW_KIND.projectClear]: () => ({ filterRepoIds: [] }),
  [SETTINGS_ROW_KIND.project]: (row, o) => {
    const project = row.project as string;
    return {
      filterRepoIds: o.filterRepoIds.includes(project)
        ? o.filterRepoIds.filter((id) => id !== project)
        : [...o.filterRepoIds, project],
    };
  },
};

function staticRow(row: Row, t: NavTheme): NativeElement | null {
  if (row.kind === SETTINGS_ROW_KIND.separator)
    return div()
      .mx(WORKSPACE_SETTINGS__SEPARATOR_HORIZONTAL_MARGIN_PX)
      .my(WORKSPACE_SETTINGS__SEPARATOR_VERTICAL_MARGIN_PX)
      .h(WORKSPACE_SETTINGS__SEPARATOR_HEIGHT_PX)
      .bg(t.border);
  if (row.kind === SETTINGS_ROW_KIND.label)
    return div()
      .px(WORKSPACE_SETTINGS__LABEL_HORIZONTAL_PADDING_PX)
      .pt(WORKSPACE_SETTINGS__LABEL_TOP_PADDING_PX)
      .text_size(WORKSPACE_SETTINGS__LABEL_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .child(row.text as string);
  if (row.kind === SETTINGS_ROW_KIND.heading)
    return div()
      .px(WORKSPACE_SETTINGS__HEADING_HORIZONTAL_PADDING_PX)
      .pt(WORKSPACE_SETTINGS__HEADING_TOP_PADDING_PX)
      .pb(WORKSPACE_SETTINGS__HEADING_BOTTOM_PADDING_PX)
      .text_size(WORKSPACE_SETTINGS__HEADING_TEXT_SIZE_PX)
      .font_semibold()
      .text_color(t.muted)
      .child(row.text as string);
  return null;
}

function checkMark(row: Row): string {
  if (!row.checked) return "";
  return row.kind === SETTINGS_ROW_KIND.radio ? RADIO_MARK : CHECK_MARK;
}

function optionIdentity(row: Row): string {
  const parts: [string, string][] = [];
  const push = (name: string, value: string | undefined | null) => {
    if (value !== undefined && value !== null) parts.push([name, value]);
  };
  push("kind", row.kind);
  push("key", row.key);
  push("value", row.value);
  push("host", row.host);
  push("project", row.project);
  push("command", row.command);
  push("page", row.page);
  return encodeURIComponent(JSON.stringify(parts));
}

const VALUE_TEXT: Partial<Record<RowKind, (row: Row) => string>> = {
  [SETTINGS_ROW_KIND.page]: (row) => `${row.value} ›`,
  [SETTINGS_ROW_KIND.action]: (row) => row.value as string,
  [SETTINGS_ROW_KIND.gap]: () => UNAVAILABLE_LABEL,
};
function valueText(row: Row): string {
  const format = VALUE_TEXT[row.kind];
  return format ? format(row) : "";
}

function heading(text: string): Row {
  return { kind: SETTINGS_ROW_KIND.heading, text };
}

function separator(): Row {
  return { kind: SETTINGS_ROW_KIND.separator };
}

function gap(label: string, note: string): Row {
  return { kind: SETTINGS_ROW_KIND.gap, label, note };
}

function toggle(key: OptionKey, label: string): Row {
  return { kind: SETTINGS_ROW_KIND.toggle, key, label };
}

function showRows(o: Options, hostCount: number, projectCount: number): Row[] {
  const showHosts = hostCount > 1 || o.visibleWorkspaceHostIds !== null;
  const showProjects = projectCount > 1;
  const rows: Row[] = [];
  if (showHosts || showProjects) rows.push(heading("Show"));
  if (showHosts)
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.hosts,
      label: "Hosts",
      value:
        o.visibleWorkspaceHostIds === null
          ? "All hosts"
          : `${o.visibleWorkspaceHostIds.length} hosts`,
    });
  if (showProjects)
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.projects,
      label: PROJECTS_LABEL,
      value: o.filterRepoIds.length ? `${o.filterRepoIds.length} projects` : ALL_PROJECTS_LABEL,
    });
  return rows;
}

function groupRows(): Row[] {
  return [separator(), heading("Group by"), { kind: SETTINGS_ROW_KIND.groupby }, separator()];
}

function sortRows(o: Options): Row[] {
  const rows: Row[] = [
    {
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.sort,
      label: "Worktree sort",
      value: labelOf(SORT_CHOICES, o.sortBy),
    },
  ];
  if (o.groupBy === "repo")
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.projectOrder,
      label: "Project sort",
      value: labelOf(PROJECT_ORDER_CHOICES, o.projectOrderBy),
    });
  rows.push(
    gap(
      "Card layout",
      "Herdr draws one card style; worktree-card-surface.tsx has no compact layout.",
    ),
    gap(
      "Show properties",
      "Herdr's card has no per-property model; branch and review badge are fixed.",
    ),
    separator(),
  );
  return rows;
}

function filterRows(): Row[] {
  const rows: Row[] = [
    heading("Filters"),
    gap(
      "Hide sleeping",
      "Herdr has no sleep state; Model::status is working, blocked, done or idle.",
    ),
    toggle("hideDefaultBranchWorkspace", "Hide default branch"),
    gap("Hide automation-created", "Herdr records no automation provenance for a space."),
    gap("Hide CLI-created", "Herdr records no CLI provenance for a space."),
  ];
  if (workspaceMachineCount() > 1)
    rows.push(
      gap("Hide other-client workspaces", "Herdr records no other-client provenance for a space."),
    );
  rows.push(toggle("hideDetachedHeadWorkspaces", "Hide detached HEAD"));
  return rows;
}

function hostsPageRows(o: Options): Row[] {
  const all = o.visibleWorkspaceHostIds === null;
  const rows: Row[] = [{ kind: SETTINGS_ROW_KIND.hostAll, label: "All hosts", checked: all }];
  for (const h of workspaceHostChoices())
    rows.push({
      kind: SETTINGS_ROW_KIND.host,
      host: h.id,
      label: h.label,
      checked: o.visibleWorkspaceHostIds === null || o.visibleWorkspaceHostIds.includes(h.id),
    });
  return rows;
}

function projectsPageRows(o: Options): Row[] {
  const rows: Row[] = [
    {
      kind: SETTINGS_ROW_KIND.projectClear,
      label: "Clear",
      disabled: o.filterRepoIds.length === 0,
    },
  ];
  for (const p of readProjectChoices())
    rows.push({
      kind: SETTINGS_ROW_KIND.project,
      project: p.id,
      label: p.label,
      checked: o.filterRepoIds.includes(p.id),
    });
  return rows;
}

function choicePageRows(o: Options, page: string): Row[] {
  const choices = page === PAGE.sort ? SORT_CHOICES : PROJECT_ORDER_CHOICES;
  const key: OptionKey = page === PAGE.sort ? "sortBy" : "projectOrderBy";
  return choices.map(([value, label]) => ({
    kind: SETTINGS_ROW_KIND.radio,
    key,
    value,
    label,
    checked: o[key] === value,
  }));
}

function groupToggleItem(value: string, label: string, o: Options, t: NavTheme): NativeElement {
  return div()
    .id(`${WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX}${value}`)
    .flex_1()
    .h(WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HEIGHT_PX)
    .flex()
    .items_center()
    .justify_center()
    .px(WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HORIZONTAL_PADDING_PX)
    .text_size(WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_TEXT_SIZE_PX)
    .cursor_pointer()
    .when(o.groupBy === value, (el) =>
      el.bg(COLOR.groupSelectedBg).font_semibold().text_color(t.foreground),
    )
    .when(o.groupBy !== value, (el) =>
      el.text_color(t.muted).hover((s) => s.text_color(t.foreground)),
    )
    .on_click((_e, clickCx) => {
      writeOptions({ groupBy: value });
      clickCx.notify();
    })
    .child(label);
}

export default class Nav extends View {
  at = -1;
  page: string | null | undefined = null;
  handle!: FocusHandle;
  headerHover: boolean | undefined;

  init(_props: unknown, cx: Context): void {
    if (!props()?.navMenu) return;
    this.at = -1;
    this.page = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    migrateLegacyProjectsShared();
  }

  render(cx: Context): NativeElement {
    return props()?.navMenu ? this.renderBody(cx) : sidebarFrame(this.renderBody(cx));
  }

  renderBody(cx: Context): NativeElement {
    if (props()?.navMenu === WORKSPACE_OPTIONS_MENU) return this.optionsView(cx);
    const t = readTheme();
    return v_flex()
      .w_full()
      .flex_none()
      .px(WORKSPACE_SETTINGS__ROOT_HORIZONTAL_PADDING_PX)
      .pt(WORKSPACE_SETTINGS__ROOT_TOP_PADDING_PX)
      .pb(WORKSPACE_SETTINGS__ROOT_BOTTOM_PADDING_PX)
      .gap(WORKSPACE_SETTINGS__ROOT_GAP_PX)
      .bg(t.surface)
      .child(SearchWorktreesTrigger())
      .child(this.projectsHeader(t));
  }

  projectsHeader(t: NavTheme): NativeElement {
    return h_flex()
      .w_full()
      .h(WORKSPACE_SETTINGS__HEADER_HEIGHT_PX)
      .mt(WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX)
      .gap(WORKSPACE_SETTINGS__HEADER_GAP_PX)
      .items_center()
      .justify_between()
      .on_hover((isHovered, eventCx) => {
        const live = isHovered && appWindow()!.active;
        if (live !== this.headerHover) {
          this.headerHover = live;
          eventCx.notify();
        }
      })
      .child(this.projectsTitle(t))
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX)
          .child(optionsButton(t))
          .child(addProjectButton(t)),
      );
  }

  projectsTitle(t: NavTheme): NativeElement {
    const allCollapsed = Boolean(shared(PROJECTS_ALL_COLLAPSED_KEY));
    const projectCount = Number(shared(PROJECTS_COUNT_KEY) ?? 0);
    return h_flex()
      .min_w(0)
      .items_center()
      .child(
        div()
          .pl(WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX)
          .pr(WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX)
          .text_size(WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX)
          .font_semibold()
          .text_color(COLOR.projectsTitle)
          .child(PROJECTS_LABEL),
      )
      .when(projectCount > 0 && this.headerHover, (el) =>
        el.child(collapseAllButton(t, allCollapsed)),
      );
  }

  optionsView(cx: Context): NativeElement {
    const t = readTheme();
    const rows = this.page ? this.pageRows(this.page) : this.rootRows();
    const nav = rows.filter((r) => !NON_NAV_KINDS.has(r.kind));
    if (!nav.includes(rows[this.at])) this.at = rows.indexOf(nav[0] ?? rows[0]);
    return v_flex()
      .id(WORKSPACE_OPTIONS_MENU)
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX)
      .bg(t.popover)
      .text_size(WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX)
      .on_key_down((e: KeyEvent, eventCx: Context) => {
        if (e.key === "down" || e.key === "up") {
          const i = Math.max(0, nav.indexOf(rows[this.at]));
          const next = e.key === "down" ? (i + 1) % nav.length : (i + nav.length - 1) % nav.length;
          this.at = rows.indexOf(nav[next]);
        } else if (e.key === "home") this.at = rows.indexOf(nav[0]);
        else if (e.key === "end") this.at = rows.indexOf(nav[nav.length - 1]);
        else if (e.key === KEYBOARD__ENTER_KEY || e.key === "space") {
          const row = rows[this.at];
          if (row) this.act(row, eventCx);
        } else if (e.key === KEYBOARD__ESCAPE_KEY) closeOverlay(props()?.overlay);
        else return;
        eventCx.notify();
      })
      .children(rows.map((row, i) => this.menuRow(row, i, t)));
  }

  rootRows(): Row[] {
    const o = readOptions();
    return [
      { kind: SETTINGS_ROW_KIND.label, text: WORKSPACE_OPTIONS_LABEL },
      {
        kind: SETTINGS_ROW_KIND.action,
        command: "refresh",
        label: "Refresh branches",
        value: ALL_PROJECTS_LABEL,
      },
      ...showRows(o, workspaceHostChoices().length, readProjectChoices().length),
      ...groupRows(),
      ...sortRows(o),
      ...filterRows(),
    ];
  }

  pageRows(page: string): Row[] {
    const o = readOptions();
    const rows: Row[] = [{ kind: SETTINGS_ROW_KIND.back, label: BACK_LABEL }];
    if (page === PAGE.hosts) return [...rows, ...hostsPageRows(o)];
    if (page === PAGE.projects) return [...rows, ...projectsPageRows(o)];
    return [...rows, ...choicePageRows(o, page)];
  }

  act(row: Row, cx: Context): void {
    if (row.kind === SETTINGS_ROW_KIND.action) {
      run(`${MOD__ORCA_SIDEBAR_PROJECTS_ID}.${row.command}`);
      closeOverlay(props()?.overlay);
      return;
    }
    if (row.kind === SETTINGS_ROW_KIND.back || row.kind === SETTINGS_ROW_KIND.page) {
      this.page = row.kind === SETTINGS_ROW_KIND.back ? null : row.page;
      this.at = -1;
      cx.notify();
      return;
    }
    const patch = OPTION_PATCH[row.kind]?.(row, readOptions());
    if (!patch) return;
    writeOptions(patch);
    cx.notify();
  }

  menuRow(row: Row, i: number, t: NavTheme): NativeElement {
    if (row.kind === SETTINGS_ROW_KIND.groupby) return this.groupToggle(readOptions(), t);
    return staticRow(row, t) ?? this.optionRow(row, i, t);
  }

  optionRow(row: Row, i: number, t: NavTheme): NativeElement {
    const current = this.at === i;
    const disabled = row.kind === SETTINGS_ROW_KIND.gap || Boolean(row.disabled);
    return h_flex()
      .when(row.kind !== SETTINGS_ROW_KIND.gap, (el) =>
        el.id(`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`),
      )
      .h(WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX)
      .px(WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX)
      .gap(WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX)
      .items_center()
      .justify_between()
      .rounded(WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX)
      .text_size(WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX)
      .line_height(`${WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX}px`)
      .text_color(disabled ? t.muted : t.foreground)
      .when(disabled, (el) =>
        el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY).tooltip(row.note as string),
      )
      .when(current && !disabled, (el) => el.bg(t.selected))
      .when(!disabled, (el) =>
        el
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_hover((isHovered, hoverCx) => {
            if (isHovered && this.at !== i) {
              this.at = i;
              hoverCx.notify();
            }
          })
          .on_click((_e, clickCx) => this.act(row, clickCx)),
      )
      .when(CHECK_KINDS.has(row.kind), (el) =>
        el.child(
          div()
            .w(WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX)
            .flex_none()
            .text_size(WORKSPACE_SETTINGS__OPTION_MARK_TEXT_SIZE_PX)
            .child(checkMark(row)),
        ),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .child(row.label as string),
      )
      .child(
        div()
          .flex_none()
          .max_w(WORKSPACE_SETTINGS__OPTION_VALUE_MAX_WIDTH_PX)
          .truncate()
          .text_size(WORKSPACE_SETTINGS__OPTION_VALUE_TEXT_SIZE_PX)
          .font_medium()
          .text_color(t.muted)
          .child(valueText(row)),
      );
  }

  groupToggle(o: Options, t: NavTheme): NativeElement {
    return h_flex()
      .mx(WORKSPACE_SETTINGS__GROUP_TOGGLE_HORIZONTAL_MARGIN_PX)
      .mt(WORKSPACE_SETTINGS__GROUP_TOGGLE_TOP_MARGIN_PX)
      .mb(WORKSPACE_SETTINGS__GROUP_TOGGLE_BOTTOM_MARGIN_PX)
      .h(WORKSPACE_SETTINGS__GROUP_TOGGLE_HEIGHT_PX)
      .rounded(WORKSPACE_SETTINGS__GROUP_TOGGLE_BORDER_RADIUS_PX)
      .border_1()
      .border_color(t.border)
      .children(GROUP_BY_CHOICES.map(([value, label]) => groupToggleItem(value, label, o, t)));
  }
}
