import {
  PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CALENDAR_CLOCK_SVG,
  PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
  PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__FOLDER_OPEN_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
  PRODUCT_ASSET__GIT_COMMIT_HORIZONTAL_SVG,
  PRODUCT_ASSET__GLOBE_SVG,
  PRODUCT_ASSET__MOON_SVG,
  PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
  PRODUCT_ASSET__X_CONTEXT_MENU_SVG,
  PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
} from "../../../config/definitions/product-assets.js";
import {
  MOD__WORKSPACE_SETTINGS_ID,
  MOD__SIDEBAR_PROJECTS_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import {
  WORKSPACE_OPTIONS__OPTION_ID_PREFIX,
  WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID,
  WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX,
  WORKSPACE_SETTINGS__BROWSE_FORM_ID,
  WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID,
  WORKSPACE_SETTINGS__BROWSE_CANCEL_ID,
  WORKSPACE_SETTINGS__BROWSE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CLONE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CLONE_FORM_ID,
  WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CLONE_URL_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_CANCEL_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID,
  WORKSPACE_SETTINGS__CREATE_DEST_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_FORM_ID,
  WORKSPACE_SETTINGS__CREATE_NAME_INPUT_ID,
  WORKSPACE_SETTINGS__CREATE_SUBMIT_ID,
  WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX,
  WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID,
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
  WORKSPACE_SETTINGS__FILTER_ROW_HEIGHT_PX,
  WORKSPACE_SETTINGS__FILTER_ROW_TEXT_SIZE_PX,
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
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_RESULTS_HEIGHT_PX,
  WORKSPACE_SETTINGS__PROJECT_FILTER_SELECTION_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_WIDTH_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_PADDING_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_TEXT_SIZE_PX,
} from "../../../config/ui-settings/workspace-settings-layout.js";
import {
  div,
  svg,
  type Color,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type NativeElement,
  type MouseButtonEvent,
} from "gpui-kit";
import { v_flex, h_flex, Button, Input, InputState } from "gpui-base";
import {
  theme,
  closeOverlay,
  shared,
  window as appWindow,
  layout,
  props,
  home,
  machines,
  pickFolder,
  setShared,
} from "herdr";
import { run, openOverlay } from "../../../services/host-roles/core-routing.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { IconButton } from "../../extensions/icon-button.js";
import { themeColor } from "../../extensions/theme-color.js";
import { projectFolderReviewView } from "./project-folder-review-view.js";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "../../../config/ui-settings/sidebar-animation.js";
import {
  SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY as PROJECTS_ALL_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_ACTIVITY_KEY,
  SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_COUNT_KEY as PROJECTS_COUNT_KEY,
  activeFilterCount,
  addProjectOnHost,
  type AddProjectAction,
  migrateLegacyProjectsShared,
  parseProjectFolderReview,
  readOptions,
  readProjectChoices,
  scanProjectFolder,
  toggledVisibleHosts,
  workspaceHostChoices,
  workspaceMachineCount,
  writeOptions,
  type ProjectFolderReview,
  type ProjectFolderScan,
  type OptionKey,
  type Options,
} from "../../../services/workspace-settings/workspace-options.js";
import {
  initializeSharedProjectCatalog,
  registerUserProjects,
} from "../../../services/projects/project-catalog.js";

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
  filter: "filter",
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
  icon?: string;
};
type Choice = readonly [string, string];

const PAGE = {
  hosts: "hosts",
  projects: "projects",
  sort: "sort",
  projectOrder: "projectOrder",
} as const;
const WORKSPACE_OPTIONS_MENU = "workspace-options";
const SELF_MOD = MOD__WORKSPACE_SETTINGS_ID;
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
  search: PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  chevronsUpDown: PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
  chevronsDownUp: PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
  slidersHorizontal: PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
  folderPlus: PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG,
  plus: PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG,
  folderOpen: PRODUCT_ASSET__FOLDER_OPEN_SVG,
  globe: PRODUCT_ASSET__GLOBE_SVG,
  chevronRight: PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
} as const;

const ADD_PROJECT_ACTIONS = [
  {
    action: "browse",
    id: WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
    icon: ICON.folderOpen,
    label: "Browse folder…",
  },
  {
    action: "clone",
    id: WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID,
    icon: ICON.globe,
    label: "Clone from URL…",
  },
  {
    action: "create",
    id: WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID,
    icon: ICON.plus,
    label: "Create new project…",
  },
] as const;

const ADD_PROJECT_FORMS = {
  browse: {
    height: WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_FORM_HEIGHT_PX,
    cancel: WORKSPACE_SETTINGS__BROWSE_CANCEL_ID,
    submit: WORKSPACE_SETTINGS__BROWSE_SUBMIT_ID,
  },
  clone: {
    height: WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_FORM_HEIGHT_PX,
    cancel: WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
    submit: WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  },
  create: {
    height: WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_FORM_HEIGHT_PX,
    cancel: WORKSPACE_SETTINGS__CREATE_CANCEL_ID,
    submit: WORKSPACE_SETTINGS__CREATE_SUBMIT_ID,
  },
} as const;

function isAddProjectAction(value: unknown): value is AddProjectAction {
  return value === "browse" || value === "clone" || value === "create";
}

function addProjectReviewProps(): ProjectFolderReview | null {
  return parseProjectFolderReview(props()?.addProjectReview);
}

function registerProjectsAndOpenWorkspaces(folders: string[], host: string | null): void {
  if (!folders.length) return;
  registerUserProjects(folders, host);
  if (host === null) {
    run(HERDR__COMMAND_ID.spaceNew, { folder: folders[0] });
  } else {
    for (const folder of folders) run(HERDR__COMMAND_ID.spaceNew, { folder, machine: host });
  }
}

function openAddProjectReview(
  folder: string,
  host: string | null,
  scan: Extract<ProjectFolderScan, { selectedPathKind: "non_git_folder" }>,
): void {
  openOverlay({
    mod: SELF_MOD,
    kind: "window",
    width: WORKSPACE_SETTINGS__ADD_PROJECT_FORM_WIDTH_PX,
    height: WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_HEIGHT_PX,
    props: {
      addProjectReview: {
        folder,
        host,
        repositories: scan.repositories,
        truncated: scan.truncated,
      },
    },
  });
}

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
  ["pr-status", "PR"],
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
          allCollapsed
            ? `${MOD__SIDEBAR_PROJECTS_ID}.expand-all`
            : `${MOD__SIDEBAR_PROJECTS_ID}.collapse-all`,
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
          at: "pointer",
          props: { navMenu: WORKSPACE_OPTIONS_MENU },
        }),
    },
  )
    .relative()
    .when(filters > 0, (el) => el.child(badge(t, filters)));
}

function addProjectButton(t: NavTheme): NativeElement {
  let anchor: MouseButtonEvent["bounds"];
  return IconButton(
    WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID,
    "Add project",
    svg(ICON.folderPlus).size(WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX),
    {
      t,
      tooltip: "Add project",
      onActivate: () =>
        openOverlay({
          mod: SELF_MOD,
          kind: "popup",
          width: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_WIDTH_PX,
          height: WORKSPACE_SETTINGS__ADD_PROJECT_MENU_HEIGHT_PX,
          at: anchor ? { x: anchor.x, y: anchor.y + anchor.height + 4 } : "pointer",
          props: { addProjectMenu: true },
        }),
    },
  ).on_mouse_down("left", (e) => {
    anchor = e.bounds;
  });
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
  [SETTINGS_ROW_KIND.filter]: (row, o) => {
    if (row.disabled || !row.key) return null;
    const key = row.key;
    return { [key]: !o[key] };
  },
  [SETTINGS_ROW_KIND.radio]: (row) => {
    const key = row.key as OptionKey;
    return { [key]: row.value };
  },
  [SETTINGS_ROW_KIND.groupby]: (row) => ({ groupBy: row.value as string }),
  [SETTINGS_ROW_KIND.hostAll]: (_row, o) => ({
    visibleWorkspaceHostIds:
      o.visibleWorkspaceHostIds === null
        ? workspaceHostChoices()
            .slice(0, 1)
            .map((host) => host.id)
        : null,
  }),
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

function visibleHostsLabel(
  hosts: ReturnType<typeof workspaceHostChoices>,
  ids: Options["visibleWorkspaceHostIds"],
): string {
  const visible = ids === null ? hosts : hosts.filter((host) => ids.includes(host.id));
  if (visible.length === hosts.length) return "All hosts";
  if (visible.length > 1) return `${visible.length} hosts`;
  return visible[0]?.label ?? "Hosts";
}

function showRows(
  o: Options,
  hosts: ReturnType<typeof workspaceHostChoices>,
  projects: ReturnType<typeof readProjectChoices>,
): Row[] {
  const selected = projects.filter((project) => o.filterRepoIds.includes(project.id));

  const showHosts = hosts.length > 1 || o.visibleWorkspaceHostIds !== null;
  const showProjects = projects.length > 1;
  const rows: Row[] = [];
  if (showHosts || showProjects) rows.push(heading("Selection"));
  if (showHosts)
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.hosts,
      label: "Hosts",
      value: visibleHostsLabel(hosts, o.visibleWorkspaceHostIds),
    });
  if (showProjects)
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.projects,
      label: PROJECTS_LABEL,
      value:
        selected.length > 1
          ? `${selected.length} projects`
          : (selected[0]?.label ?? ALL_PROJECTS_LABEL),
    });
  return rows;
}

function groupRows(): Row[] {
  return [heading("Group by"), { kind: SETTINGS_ROW_KIND.groupby }];
}

function sortRows(o: Options): Row[] {
  const rows: Row[] = [
    {
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.sort,
      label: "Sort by",
      value: labelOf(SORT_CHOICES, o.sortBy),
    },
  ];
  if (o.groupBy === "repo")
    rows.push({
      kind: SETTINGS_ROW_KIND.page,
      page: PAGE.projectOrder,
      label: "Project order",
      value: labelOf(PROJECT_ORDER_CHOICES, o.projectOrderBy),
    });
  rows.push(
    {
      ...gap(
        "Card style",
        "Herdr draws one card style; worktree-card-surface.tsx has no style setting.",
      ),
      value: "Classic",
    },
    gap(
      "Card display",
      "Herdr's card has no per-property model; branch and review badge are fixed.",
    ),
    separator(),
  );
  return rows;
}

function filterRow(key: OptionKey | undefined, label: string, icon: string, note?: string): Row {
  return {
    kind: SETTINGS_ROW_KIND.filter,
    key,
    label,
    icon,
    disabled: Boolean(note),
    note,
  };
}

function filterRows(): Row[] {
  const rows: Row[] = [
    heading("Filters"),
    filterRow(
      "hideSleepingWorkspaces",
      "Hide sleeping",
      PRODUCT_ASSET__MOON_SVG,
      "Herdr has no sleep state; Model::status is working, blocked, done or idle.",
    ),
    filterRow(
      "hideDefaultBranchWorkspace",
      "Hide default branch",
      PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
    ),
    filterRow(
      "hideAutomationGeneratedWorkspaces",
      "Hide automation-created",
      PRODUCT_ASSET__CALENDAR_CLOCK_SVG,
      "Herdr records no automation provenance for a space.",
    ),
    filterRow(
      "hideCliCreatedWorkspaces",
      "Hide CLI-created",
      PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_SETTINGS_SVG,
      "Herdr records no CLI provenance for a space.",
    ),
  ];
  if (workspaceMachineCount() > 1)
    rows.push(
      filterRow(
        "hideWorkspacesFromOtherDevices",
        "Hide other-client workspaces",
        PRODUCT_ASSET__TERMINAL_SVG,
        "Herdr records no other-client provenance for a space.",
      ),
    );
  rows.push(
    filterRow(
      "hideDetachedHeadWorkspaces",
      "Hide detached HEAD",
      PRODUCT_ASSET__GIT_COMMIT_HORIZONTAL_SVG,
    ),
  );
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
      checked: !all && Boolean(o.visibleWorkspaceHostIds?.includes(h.id)),
      disabled: o.visibleWorkspaceHostIds?.length === 1 && o.visibleWorkspaceHostIds.includes(h.id),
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

function localHostLabel(): string {
  return appWindow()?.platform === "macos" ? "Local Mac" : "This computer";
}

function hostChoices(): Array<{ id: string | null; label: string }> {
  const rows = [{ id: null as string | null, label: localHostLabel() }];
  for (const m of machines()) {
    if (m.name && !rows.some((row) => row.id === m.name)) rows.push({ id: m.name, label: m.name });
  }
  return rows;
}

export default class Nav {
  at = -1;
  page: string | null | undefined = null;
  handle!: FocusHandle;
  headerHover: boolean | undefined;
  addHost: string | null = null;
  addHostPage = false;
  projectQuery?: InputState;
  addProjectIndex = 0;
  urlInput?: InputState;
  destInput?: InputState;
  nameInput?: InputState;
  selectedProjectPaths = new Set<string>();
  formBusy = false;
  formError = "";

  init(_props: unknown, cx: Context): void {
    this.handle = cx.focus_handle();
    const { addProjectForm: form, addProjectHost, overlay } = props() ?? {};
    const review = addProjectReviewProps();
    if (review) {
      this.selectedProjectPaths = new Set(review.repositories.map((repository) => repository.path));
      this.handle.focus();
      return;
    }
    if (isAddProjectAction(form)) {
      const host = typeof addProjectHost === "string" ? addProjectHost : null;
      this.initAddProjectWindow(cx, form, host, overlay);
      return;
    }
    if (props()?.addProjectMenu) {
      this.handle.focus();
      return;
    }
    if (!props()?.navMenu) return;
    this.at = -1;
    this.page = null;
    this.handle.focus();
    migrateLegacyProjectsShared();
  }

  private initAddProjectWindow(
    windowCx: Context,
    form: AddProjectAction,
    host: string | null,
    windowId: string | undefined,
  ): void {
    this.addHost = host;
    this.urlInput = InputState.new({ placeholder: "https://github.com/owner/repo.git" });
    const folder = host ? "/home/user/projects" : home();
    this.destInput = InputState.new(
      form === "browse" || host ? { placeholder: folder } : { value: folder },
    );
    this.nameInput = InputState.new({ placeholder: "my-project" });
    for (const input of [this.urlInput, this.destInput, this.nameInput]) {
      input.on("change", (_e, cx) => {
        this.formError = "";
        cx.notify();
      });
      input.on("submit", (_e, cx) => void this.submitAddProject(cx));
    }
    this.handle.focus();
    const inputs = { browse: this.destInput, clone: this.urlInput, create: this.nameInput };
    inputs[form].focus();
    if (form === "browse" && host === null && windowId)
      windowCx.spawn((taskCx) => this.pickFolderInBrowseWindow(taskCx, windowId));
  }

  close(): void {
    this.projectQuery?.release();
    this.urlInput?.release();
    this.destInput?.release();
    this.nameInput?.release();
  }

  render(cx: Context): NativeElement {
    return props()?.navMenu ||
      props()?.addProjectMenu ||
      props()?.addProjectForm ||
      addProjectReviewProps()
      ? this.renderBody(cx)
      : sidebarFrame(this.renderBody(cx));
  }

  renderBody(cx: Context): NativeElement {
    const review = addProjectReviewProps();
    if (review) return this.addProjectReviewView(review);
    if (props()?.addProjectForm) return this.addProjectFormView(cx);
    if (props()?.addProjectMenu) return this.addProjectMenuView(cx);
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
    const activity = Boolean(shared(SIDEBAR_PROJECTS_ACTIVITY_KEY));
    return h_flex()
      .w_full()
      .h(WORKSPACE_SETTINGS__HEADER_HEIGHT_PX)
      .mt(WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX)
      .gap(WORKSPACE_SETTINGS__HEADER_GAP_PX)
      .items_center()
      .justify_between()
      .on_hover((isHovered, eventCx) => {
        const live = isHovered && Boolean(appWindow()?.active);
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
          .child(
            IconButton(
              WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID,
              activity ? "Turn off activity view" : "View activity",
              svg(PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG).size(
                WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
              ),
              {
                t,
                active: activity,
                onActivate: (_e, cx) => {
                  setShared(SIDEBAR_PROJECTS_ACTIVITY_KEY, !activity);
                  cx.notify();
                },
              },
            ),
          )
          .when(!activity, (el) => el.child(optionsButton(t)))
          .child(addProjectButton(t)),
      );
  }

  projectsTitle(t: NavTheme): NativeElement {
    const allCollapsed = Boolean(shared(PROJECTS_ALL_COLLAPSED_KEY));
    const projectCount = Number(shared(PROJECTS_COUNT_KEY) ?? 0);
    const activity = Boolean(shared(SIDEBAR_PROJECTS_ACTIVITY_KEY));
    const collapsed = Boolean(shared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY));
    const label = readOptions().groupBy === "repo" ? PROJECTS_LABEL : "Workspaces";
    return h_flex()
      .min_w(0)
      .items_center()
      .child(
        activity
          ? div().text_size(WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX).child("Activity")
          : Button.new(WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID)
              .flex()
              .items_center()
              .gap(8)
              .pl(WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX)
              .pr(WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX)
              .text_size(WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX)
              .font_semibold()
              .text_color(COLOR.projectsTitle)
              .role("button")
              .accessibility_label(`${collapsed ? "Expand" : "Collapse"} ${label}`)
              .on_click((_e, cx) => {
                setShared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY, !collapsed);
                cx.notify();
              })
              .child(
                svg(collapsed ? ICON.chevronRight : PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG).size(
                  WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
                ),
              )
              .child(label),
      )
      .when(
        !activity && !collapsed && projectCount > 0 && this.headerHover && label === PROJECTS_LABEL,
        (el) => el.child(collapseAllButton(t, allCollapsed)),
      );
  }

  addProjectMenuView(_cx: Context): NativeElement {
    const t = readTheme();
    const hosts = hostChoices();
    const host = hosts.find((h) => h.id === this.addHost);
    return v_flex()
      .id(WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ID)
      .track_focus(this.handle)
      .size_full()
      .p(WORKSPACE_SETTINGS__ADD_PROJECT_MENU_PADDING_PX)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .bg(t.popover)
      .text_size(WORKSPACE_SETTINGS__ADD_PROJECT_TEXT_SIZE_PX)
      .text_color(t.foreground)
      .on_key_down((e, keyCx) => this.addProjectMenuKey(e, hosts, keyCx))
      .child(this.addProjectMenuHeader(hosts, host ?? hosts[0], t))
      .when(this.addHostPage, (el) =>
        el.child(
          v_flex()
            .min_h(0)
            .overflow_y_scroll()
            .children(hosts.map((h, i) => this.addProjectHostRow(h, i, t))),
        ),
      )
      .when(!this.addHostPage, (el) => el.children(this.addProjectMenuChoices(t)));
  }

  addProjectMenuKey(e: KeyEvent, hosts: ReturnType<typeof hostChoices>, cx: Context): void {
    if (e.key === "up" || e.key === "down") {
      const count = this.addHostPage ? hosts.length : ADD_PROJECT_ACTIONS.length;
      this.addProjectIndex = (this.addProjectIndex + count + (e.key === "up" ? -1 : 1)) % count;
    } else if (e.key === KEYBOARD__ENTER_KEY || e.key === "space") {
      this.activateAddProjectRow(hosts);
    } else if (!this.addProjectBackOrHost(e.key, hosts)) return;
    cx.stop_propagation();
    cx.notify();
  }

  addProjectBackOrHost(key: string, hosts: ReturnType<typeof hostChoices>): boolean {
    if (key === KEYBOARD__ESCAPE_KEY || (key === "left" && this.addHostPage)) {
      if (!this.addHostPage) closeOverlay(props()?.overlay);
      this.setAddHostPage(false, hosts);
      return true;
    }
    if (key !== "right" || this.addHostPage || hosts.length <= 1) return false;
    this.setAddHostPage(true, hosts);
    return true;
  }

  setAddHostPage(open: boolean, hosts: ReturnType<typeof hostChoices>): void {
    this.addHostPage = open;
    this.addProjectIndex = open
      ? Math.max(
          0,
          hosts.findIndex((host) => host.id === this.addHost),
        )
      : 0;
  }

  activateAddProjectRow(hosts: ReturnType<typeof hostChoices>): void {
    if (this.addHostPage) {
      const host = hosts[this.addProjectIndex];
      if (host) this.selectAddProjectHost(host.id);
    } else {
      const action = ADD_PROJECT_ACTIONS[this.addProjectIndex]?.action;
      if (action) this.openAddProjectWindow(action);
    }
  }

  addProjectMenuHeader(
    hosts: ReturnType<typeof hostChoices>,
    host: ReturnType<typeof hostChoices>[number],
    t: NavTheme,
  ): NativeElement {
    return h_flex()
      .h(26)
      .px(8)
      .gap(8)
      .items_center()
      .justify_between()
      .rounded(5)
      .child(
        div()
          .text_size(11)
          .font_semibold()
          .text_color(t.muted)
          .child(this.addHostPage ? "Project host" : "Add project"),
      )
      .child(
        Button.new(WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID)
          .flex()
          .items_center()
          .gap(4)
          .text_size(12)
          .text_color(t.muted)
          .role("button")
          .disabled(hosts.length <= 1)
          .accessibility_label(`Project host: ${host.label}`)
          .when(hosts.length > 1, (el) =>
            el.cursor_pointer().on_click((_e, cx) => {
              this.setAddHostPage(!this.addHostPage, hosts);
              cx.notify();
            }),
          )
          .child(host.label)
          .when(hosts.length > 1, (el) => el.child(svg(ICON.chevronRight).size(12).flex_none())),
      );
  }

  addProjectMenuChoices(t: NavTheme): NativeElement[] {
    return ADD_PROJECT_ACTIONS.map(({ action, id, icon, label }, i) =>
      Button.new(id)
        .flex()
        .h(WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX)
        .px(8)
        .gap(8)
        .items_center()
        .rounded(WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX)
        .role("menu_item")
        .accessibility_label(label)
        .cursor_pointer()
        .when(this.addProjectIndex === i, (el) => el.bg(t.selected))
        .hover((style) => style.bg(t.hover))
        .on_hover((on, cx) => {
          if (on && this.addProjectIndex !== i) {
            this.addProjectIndex = i;
            cx.notify();
          }
        })
        .on_click(() => this.openAddProjectWindow(action))
        .child(
          svg(icon)
            .size(WORKSPACE_SETTINGS__ADD_PROJECT_MENU_ICON_SIZE_PX)
            .flex_none()
            .text_color(t.muted),
        )
        .child(div().flex_1().min_w(0).truncate().child(label))
        .when(action === "browse", (el) =>
          el.child(div().text_size(11).text_color(t.muted).child("↵")),
        ),
    );
  }

  selectAddProjectHost(id: string | null): void {
    this.addHost = id;
    this.addHostPage = false;
    this.addProjectIndex = 0;
  }

  addProjectHostRow(
    host: ReturnType<typeof hostChoices>[number],
    i: number,
    t: NavTheme,
  ): NativeElement {
    const checked = host.id === this.addHost;
    return Button.new(
      `${WORKSPACE_SETTINGS__ADD_PROJECT_HOST_ID_PREFIX}${encodeURIComponent(JSON.stringify(host.id))}`,
    )
      .flex()
      .h(WORKSPACE_SETTINGS__ADD_PROJECT_ITEM_HEIGHT_PX)
      .px(8)
      .gap(8)
      .items_center()
      .rounded(WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX)
      .role("radio_button")
      .checked(checked)
      .accessibility_label(host.label)
      .cursor_pointer()
      .when(this.addProjectIndex === i, (el) => el.bg(t.selected))
      .hover((style) => style.bg(t.hover))
      .on_click((_e, cx) => {
        this.selectAddProjectHost(host.id);
        cx.notify();
      })
      .child(
        div()
          .w(WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX)
          .flex_none()
          .child(checked ? RADIO_MARK : ""),
      )
      .child(div().flex_1().truncate().child(host.label));
  }

  private openAddProjectWindow(action: AddProjectAction): void {
    if (!hostChoices().some((host) => host.id === this.addHost)) return;
    const menuId = props()?.overlay;
    closeOverlay(menuId);
    openOverlay({
      mod: SELF_MOD,
      kind: "window",
      width: WORKSPACE_SETTINGS__ADD_PROJECT_FORM_WIDTH_PX,
      height: ADD_PROJECT_FORMS[action].height,
      props: { addProjectForm: action, addProjectHost: this.addHost },
    });
  }

  addProjectFormView(_cx: Context): NativeElement {
    const t = readTheme();
    const form = props()?.addProjectForm;
    const clone = form === "clone";
    if (form === "browse") return this.browseProjectForm(t);
    return v_flex()
      .id(clone ? WORKSPACE_SETTINGS__CLONE_FORM_ID : WORKSPACE_SETTINGS__CREATE_FORM_ID)
      .track_focus(this.handle)
      .size_full()
      .p(WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX)
      .gap(12)
      .bg(t.popover)
      .text_size(13)
      .text_color(t.foreground)
      .on_key_down((e: KeyEvent) => {
        if (e.key === KEYBOARD__ESCAPE_KEY && !this.formBusy) closeOverlay(props()?.overlay);
      })
      .child(this.addProjectFormHeading(clone, t))
      .child(this.addProjectFormFields(clone, t))
      .child(this.addProjectFormActions(clone, t));
  }

  browseProjectForm(t: NavTheme): NativeElement {
    return v_flex()
      .id(WORKSPACE_SETTINGS__BROWSE_FORM_ID)
      .track_focus(this.handle)
      .size_full()
      .p(WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX)
      .gap(12)
      .bg(t.popover)
      .text_color(t.foreground)
      .on_key_down((e) => {
        if (e.key === KEYBOARD__ESCAPE_KEY && !this.formBusy) closeOverlay(props()?.overlay);
      })
      .child(
        div()
          .text_size(16)
          .font_semibold()
          .child(this.addHost ? `Browse folder on ${this.addHost}` : "Browse folder"),
      )
      .child(
        this.addProjectField(
          WORKSPACE_SETTINGS__BROWSE_PATH_INPUT_ID,
          "Folder path",
          this.destInput!,
          t,
        ),
      )
      .child(this.addProjectFormFooter("browse", t))
      .when(this.formError !== "", (el) => el.child(div().text_size(12).child(this.formError)));
  }

  addProjectReviewView(review: ProjectFolderReview): NativeElement {
    return projectFolderReviewView({
      review,
      focusHandle: this.handle,
      selectedPaths: this.selectedProjectPaths,
      theme: readTheme(),
      onCancel: () => closeOverlay(props()?.overlay),
      onOpenFolder: (folder, host) => {
        registerProjectsAndOpenWorkspaces([folder], host);
        closeOverlay(props()?.overlay);
      },
      onImport: (folders, host) => {
        registerProjectsAndOpenWorkspaces(folders, host);
        closeOverlay(props()?.overlay);
      },
      onToggleRepository: (path, cx) => {
        if (this.selectedProjectPaths.has(path)) this.selectedProjectPaths.delete(path);
        else this.selectedProjectPaths.add(path);
        cx.notify();
      },
    });
  }

  addProjectFormHeading(clone: boolean, t: NavTheme): NativeElement {
    return v_flex()
      .gap(6)
      .child(
        div()
          .text_size(16)
          .font_semibold()
          .child(clone ? "Clone from URL" : "Create new project"),
      )
      .child(
        div()
          .text_size(12)
          .text_color(t.muted)
          .child(
            clone
              ? "Enter a Git URL and a destination folder."
              : "Create a Git repository in the folder you choose.",
          ),
      );
  }

  addProjectFormFields(clone: boolean, t: NavTheme): NativeElement {
    const fields = clone
      ? [
          this.addProjectField(
            WORKSPACE_SETTINGS__CLONE_URL_INPUT_ID,
            "Git URL",
            this.urlInput as InputState,
            t,
          ),
          this.addProjectField(
            WORKSPACE_SETTINGS__CLONE_DEST_INPUT_ID,
            "Destination",
            this.destInput as InputState,
            t,
          ),
        ]
      : [
          this.addProjectField(
            WORKSPACE_SETTINGS__CREATE_NAME_INPUT_ID,
            "Name",
            this.nameInput as InputState,
            t,
          ),
          this.addProjectField(
            WORKSPACE_SETTINGS__CREATE_DEST_INPUT_ID,
            "Parent folder",
            this.destInput as InputState,
            t,
          ),
        ];
    return v_flex().gap(12).children(fields);
  }

  addProjectFormActions(clone: boolean, t: NavTheme): NativeElement {
    return v_flex()
      .gap(12)
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .when(!this.addHost, (el) => el.child(this.addProjectBrowse(clone, t)))
          .when(this.formError !== "", (el) =>
            el.flex_1().min_w(0).text_size(12).text_color(t.muted).truncate().child(this.formError),
          ),
      )
      .child(this.addProjectFormFooter(clone ? "clone" : "create", t));
  }

  addProjectBrowse(clone: boolean, t: NavTheme): NativeElement {
    return Button.new(
      clone ? WORKSPACE_SETTINGS__CLONE_DEST_BROWSE_ID : WORKSPACE_SETTINGS__CREATE_DEST_BROWSE_ID,
    )
      .role("button")
      .accessibility_label("Choose folder")
      .h(WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX)
      .px(10)
      .gap(6)
      .flex()
      .items_center()
      .rounded(6)
      .border_1()
      .border_color(t.border)
      .text_size(12)
      .disabled(this.formBusy)
      .when(!this.formBusy, (el) =>
        el
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, clickCx) => this.pickFolderForForm(clickCx)),
      )
      .child(svg(ICON.folderOpen).size(14).flex_none().text_color(t.muted))
      .child("Choose folder");
  }

  addProjectFormFooter(form: AddProjectAction, t: NavTheme): NativeElement {
    const ids = ADD_PROJECT_FORMS[form];
    const label = form === "browse" ? "Open folder" : this.submitLabel(form === "clone");
    return h_flex()
      .justify_end()
      .gap(8)
      .items_center()
      .child(
        Button.new(ids.cancel)
          .role("button")
          .accessibility_label("Cancel")
          .h(32)
          .px(12)
          .flex()
          .items_center()
          .rounded(6)
          .text_size(13)
          .text_color(t.muted)
          .disabled(this.formBusy)
          .when(!this.formBusy, (el) =>
            el
              .cursor_pointer()
              .hover((s) => s.bg(t.hover))
              .on_click(() => closeOverlay(props()?.overlay)),
          )
          .child("Cancel"),
      )
      .child(
        Button.new(ids.submit)
          .role("button")
          .accessibility_label(label)
          .disabled(this.formBusy)
          .h(32)
          .px(12)
          .flex()
          .items_center()
          .rounded(6)
          .bg(t.accent)
          .text_size(13)
          .text_color(t.accent_foreground)
          .when(this.formBusy, (el) => el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY))
          .when(!this.formBusy, (el) =>
            el.cursor_pointer().on_click((_e, clickCx) => {
              void this.submitAddProject(clickCx);
            }),
          )
          .child(label),
      );
  }

  submitLabel(clone: boolean): string {
    if (this.formBusy) return "Working…";
    return clone ? "Clone" : "Create";
  }

  async pickFolderForForm(cx: Context): Promise<void> {
    if (this.formBusy) return;
    this.formBusy = true;
    this.formError = "";
    cx.notify();
    try {
      const folder = await pickFolder();
      if (folder) this.destInput?.set_value(folder);
    } catch (error) {
      this.formError = String(error);
    } finally {
      this.formBusy = false;
      cx.notify();
    }
  }

  addProjectField(id: string, label: string, input: InputState, t: NavTheme): NativeElement {
    return v_flex()
      .gap(6)
      .child(div().text_size(11).text_color(t.muted).child(label))
      .child(
        Input.new(input)
          .id(id)
          .accessibility_label(label)
          .h(WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX)
          .px(8)
          .rounded(6)
          .border_1()
          .border_color(t.border)
          .bg(t.background)
          .text_color(t.foreground),
      );
  }

  private async pickFolderInBrowseWindow(cx: Context, browseWindowId: string): Promise<void> {
    this.formBusy = true;
    let folder: string | null;
    try {
      folder = await pickFolder({ prompt: "Choose a project folder" });
    } catch (error) {
      this.formBusy = false;
      this.formError = String(error);
      cx.notify();
      return;
    }
    if (!folder) {
      closeOverlay(browseWindowId);
      return;
    }
    this.destInput?.set_value(folder);
    await this.submitFolderFromBrowseWindow(cx, browseWindowId);
  }

  private async submitFolderFromBrowseWindow(cx: Context, browseWindowId: string): Promise<void> {
    const folder = this.destInput?.value().trim() ?? "";
    if (!folder) {
      this.formError = "Enter an absolute folder path on the selected host.";
      cx.notify();
      return;
    }
    this.formBusy = true;
    this.formError = "";
    cx.notify();
    try {
      const scan = await scanProjectFolder(folder, this.addHost);
      await initializeSharedProjectCatalog();
      if (scan.selectedPathKind === "git_repo") {
        registerProjectsAndOpenWorkspaces([scan.repository.path], this.addHost);
        closeOverlay(browseWindowId);
        return;
      }
      closeOverlay(browseWindowId);
      openAddProjectReview(folder, this.addHost, scan);
    } catch (error) {
      this.formBusy = false;
      this.formError = String(error);
      cx.notify();
    }
  }

  async submitAddProject(cx: Context): Promise<void> {
    const { addProjectForm: action, overlay } = props() ?? {};
    if (this.formBusy || !isAddProjectAction(action)) return;
    if (action === "browse") return this.submitFolderFromBrowseWindow(cx, overlay);
    this.formBusy = true;
    cx.notify();
    this.formError = await addProjectOnHost(
      {
        action,
        parent: this.destInput?.value().trim() ?? "",
        name: this.nameInput?.value().trim() ?? "",
        url: this.urlInput?.value().trim() ?? "",
      },
      this.addHost,
    );
    this.formBusy = false;
    if (this.formError) cx.notify();
    else closeOverlay(overlay);
  }

  openProjectFilter(cx: Context): void {
    this.projectQuery = InputState.new({
      placeholder: readOptions().filterRepoIds.length ? "Add project…" : "Filter projects…",
    });
    this.projectQuery.on("change", (_e, eventCx) => {
      this.at = 0;
      eventCx.notify();
    });
    this.projectQuery.on("submit", (_e, eventCx) => this.selectProjectFilter(eventCx));
    this.projectQuery.focus();
    cx.notify();
  }

  availableProjects(): ReturnType<typeof readProjectChoices> {
    const selected = readOptions().filterRepoIds;
    const query = this.projectQuery?.value().trim().toLowerCase() ?? "";
    const available = readProjectChoices().filter((project) => !selected.includes(project.id));
    if (!query) return available;
    const rank = ({ id, label }: (typeof available)[number]) => {
      const index = String(label).toLowerCase().indexOf(query);
      if (index >= 0) return 2 + 1 / (index + 1);
      return String(id).toLowerCase().includes(query) ? 1 : 0;
    };
    return available.filter((project) => rank(project) > 0).sort((a, b) => rank(b) - rank(a));
  }

  selectProjectFilter(cx: Context, id = this.availableProjects()[Math.max(0, this.at)]?.id): void {
    if (id === undefined) return;
    const { filterRepoIds } = readOptions();
    if (filterRepoIds.includes(id)) return;
    writeOptions({ filterRepoIds: [...filterRepoIds, id] });
    this.projectQuery?.set_value("");
    this.projectQuery?.focus();
    this.at = 0;
    cx.notify();
  }

  projectFilterView(t: NavTheme): NativeElement {
    const projects = readProjectChoices();
    const selected = projects.filter((project) => readOptions().filterRepoIds.includes(project.id));
    const rows = this.availableProjects();
    return v_flex()
      .gap(4)
      .child(this.projectFilterHeading(selected.length, t))
      .when(selected.length > 0, (el) => el.child(this.selectedProjectFilters(selected, t)))
      .child(this.projectFilterInput(t))
      .child(
        v_flex()
          .max_h(WORKSPACE_SETTINGS__PROJECT_FILTER_RESULTS_HEIGHT_PX)
          .overflow_y_scroll()
          .when(rows.length === 0, (el) =>
            el.child(
              div()
                .p(8)
                .text_size(11)
                .text_color(t.muted)
                .child(selected.length ? "No unselected projects match" : "No projects match"),
            ),
          )
          .children(
            rows.map(({ id, label }, i) =>
              this.optionRow({ kind: SETTINGS_ROW_KIND.project, project: id, label }, i, t),
            ),
          ),
      );
  }

  selectedProjectFilters(
    selected: ReturnType<typeof readProjectChoices>,
    t: NavTheme,
  ): NativeElement {
    return h_flex()
      .flex_wrap()
      .gap(4)
      .p(4)
      .rounded(7)
      .border_1()
      .border_color(t.border)
      .max_h(WORKSPACE_SETTINGS__PROJECT_FILTER_SELECTION_HEIGHT_PX)
      .overflow_y_scroll()
      .children(
        selected.map(({ id, label }) =>
          IconButton(
            `${WORKSPACE_SETTINGS__REMOVE_PROJECT_FILTER_ID_PREFIX}${encodeURIComponent(id)}`,
            `Remove ${label} filter`,
            h_flex()
              .items_center()
              .gap(4)
              .child(div().truncate().child(label))
              .child(svg(PRODUCT_ASSET__X_CONTEXT_MENU_SVG).size(10).flex_none()),
            {
              t,
              w: "auto",
              h: 20,
              border: t.border,
              textSize: 11,
              onActivate: (_e, cx) =>
                this.act({ kind: SETTINGS_ROW_KIND.project, project: id, checked: true }, cx),
            },
          ).px(6),
        ),
      );
  }

  projectFilterHeading(count: number, t: NavTheme): NativeElement {
    return h_flex()
      .items_center()
      .justify_between()
      .px(8)
      .child(
        div()
          .font_semibold()
          .text_size(11)
          .text_color(t.muted)
          .child(count ? `Projects · ${count}` : PROJECTS_LABEL),
      )
      .child(
        this.optionRow(
          {
            kind: SETTINGS_ROW_KIND.projectClear,
            label: "Clear",
            disabled: count === 0,
          },
          -2,
          t,
        ),
      );
  }

  projectFilterInput(t: NavTheme): NativeElement {
    if (!this.projectQuery) return div();
    return Input.new(this.projectQuery)
      .id(WORKSPACE_SETTINGS__PROJECT_FILTER_INPUT_ID)
      .accessibility_label("Filter projects")
      .h(WORKSPACE_SETTINGS__ADD_PROJECT_FIELD_HEIGHT_PX)
      .px(8)
      .rounded(7)
      .border_1()
      .border_color(t.border)
      .on_key_down((e, cx) => {
        if (e.key === "backspace" && this.projectQuery?.value() === "") {
          const project = readProjectChoices()
            .filter(({ id }) => readOptions().filterRepoIds.includes(id))
            .at(-1);
          if (project)
            this.act({ kind: SETTINGS_ROW_KIND.project, project: project.id, checked: true }, cx);
          cx.stop_propagation();
        }
      });
  }

  projectFilterKey(e: KeyEvent, cx: Context): void {
    const rows = this.availableProjects();
    if (e.key === "left" || e.key === KEYBOARD__ESCAPE_KEY) {
      const query = this.projectQuery?.value() ?? "";
      if (e.key === "left" && query) return;
      this.page = null;
      this.projectQuery?.release();
      this.projectQuery = undefined;
      this.handle.focus();
    } else if (e.key === "up" || e.key === "down") {
      if (rows.length)
        this.at = (Math.max(0, this.at) + rows.length + (e.key === "up" ? -1 : 1)) % rows.length;
    } else return;
    cx.stop_propagation();
    cx.notify();
  }

  optionsView(cx: Context): NativeElement {
    const t = readTheme();
    if (this.page === PAGE.projects && this.projectQuery) {
      return v_flex()
        .id(WORKSPACE_OPTIONS_MENU)
        .track_focus(this.handle)
        .w_full()
        .p(WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX)
        .bg(t.popover)
        .text_color(t.foreground)
        .on_key_down((e, eventCx) => this.projectFilterKey(e, eventCx))
        .child(this.optionRow({ kind: SETTINGS_ROW_KIND.back, label: BACK_LABEL }, -2, t))
        .child(this.projectFilterView(t));
    }
    const rows = this.page ? this.pageRows(this.page) : this.rootRows();
    const nav = rows.filter((r) => !NON_NAV_KINDS.has(r.kind) && !r.disabled);
    if (!nav.includes(rows[this.at])) this.at = rows.indexOf(nav[0] ?? rows[0]);
    return v_flex()
      .id(WORKSPACE_OPTIONS_MENU)
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX)
      .bg(t.popover)
      .text_size(WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX)
      .on_key_down((e, eventCx) => this.optionsKey(e, eventCx, rows, nav))
      .children(rows.map((row, i) => this.menuRow(row, i, t)));
  }

  optionsKey(e: KeyEvent, cx: Context, rows: Row[], nav: Row[]): void {
    const current = rows[this.at];
    switch (e.key) {
      case "up":
      case "down":
      case "home":
      case "end":
        this.at = rows.indexOf(this.nextOption(e.key, nav, current)!);
        break;
      case "right":
        this.openHighlightedPage(current, cx);
        break;
      case KEYBOARD__ENTER_KEY:
      case "space":
        if (current) this.act(current, cx);
        break;
      case "left":
      case KEYBOARD__ESCAPE_KEY:
        this.optionsBack(e);
        break;
      default:
        return;
    }
    cx.notify();
  }

  openHighlightedPage(row: Row | undefined, cx: Context): void {
    if (row?.kind === SETTINGS_ROW_KIND.page) this.act(row, cx);
  }

  nextOption(key: "up" | "down" | "home" | "end", nav: Row[], current: Row): Row | undefined {
    if (key === "home") return nav[0];
    if (key === "end") return nav.at(-1);
    const index = Math.max(0, nav.indexOf(current));
    const next = (index + nav.length + (key === "up" ? -1 : 1)) % nav.length;
    return nav[next];
  }

  optionsBack(e: KeyEvent): void {
    if (this.page) {
      this.page = null;
      this.at = 0;
    } else if (e.key === KEYBOARD__ESCAPE_KEY) {
      closeOverlay(props()?.overlay);
    }
  }

  rootRows(): Row[] {
    const o = readOptions();
    const selection = showRows(o, workspaceHostChoices(), readProjectChoices());
    const hasProjectFilter = readProjectChoices().some(({ id }) => o.filterRepoIds.includes(id));
    return [
      ...(hasProjectFilter
        ? [
            {
              kind: SETTINGS_ROW_KIND.projectClear,
              label: "Clear project filter",
              page: PAGE.projects,
            },
            separator(),
          ]
        : []),
      ...selection,
      ...(selection.length > 0 ? [separator()] : []),
      ...groupRows(),
      separator(),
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
    if (row.disabled) return;
    if (row.kind === SETTINGS_ROW_KIND.action) {
      run(`${MOD__SIDEBAR_PROJECTS_ID}.${row.command}`);
      closeOverlay(props()?.overlay);
      return;
    }
    if (row.kind === SETTINGS_ROW_KIND.back || row.kind === SETTINGS_ROW_KIND.page) {
      this.showOptionsPage(row.kind === SETTINGS_ROW_KIND.back ? null : row.page, cx);
      return;
    }
    if (this.projectQuery && row.kind === SETTINGS_ROW_KIND.project && !row.checked) {
      this.selectProjectFilter(cx, row.project);
      return;
    }
    const patch = OPTION_PATCH[row.kind]?.(row, readOptions());
    if (!patch) return;
    writeOptions(patch);
    cx.notify();
  }

  showOptionsPage(page: string | null | undefined, cx: Context): void {
    this.page = page;
    this.at = -1;
    if (page === PAGE.projects) {
      this.openProjectFilter(cx);
      return;
    }
    this.projectQuery?.release();
    this.projectQuery = undefined;
    this.handle?.focus();
    cx.notify();
  }

  menuRow(row: Row, i: number, t: NavTheme): NativeElement {
    if (row.kind === SETTINGS_ROW_KIND.groupby) return this.groupToggle(readOptions(), t);
    if (row.kind === SETTINGS_ROW_KIND.filter) return this.filterRow(row, t);
    return staticRow(row, t) ?? this.optionRow(row, i, t);
  }

  filterRow(row: Row, t: NavTheme): NativeElement {
    const checked = Boolean(!row.disabled && row.key && readOptions()[row.key]);
    const disabled = Boolean(row.disabled);
    return h_flex()
      .id(`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`)
      .h(WORKSPACE_SETTINGS__FILTER_ROW_HEIGHT_PX)
      .px(WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX)
      .gap(WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX)
      .items_center()
      .rounded(WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX)
      .role("switch")
      .checked(checked)
      .accessibility_label(row.label as string)
      .when(disabled, (el) =>
        el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY).tooltip(row.note as string),
      )
      .when(!disabled, (el) =>
        el
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, clickCx) => this.act(row, clickCx)),
      )
      .child(
        div()
          .size(14)
          .flex_none()
          .text_color(t.muted)
          .child(svg(row.icon as string).size(14)),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(WORKSPACE_SETTINGS__FILTER_ROW_TEXT_SIZE_PX)
          .font_medium()
          .child(row.label as string),
      )
      .child(
        div()
          .w(28)
          .h(16)
          .p(2)
          .flex_none()
          .rounded_full()
          .bg(checked ? t.foreground : t.border)
          .flex()
          .items_center()
          .when(checked, (el) => el.justify_end())
          .child(
            div()
              .size(12)
              .rounded_full()
              .bg(checked ? t.background : t.muted),
          ),
      );
  }

  optionRow(row: Row, i: number, t: NavTheme): NativeElement {
    const disabled = row.kind === SETTINGS_ROW_KIND.gap || Boolean(row.disabled);
    return h_flex()
      .when(row.kind !== SETTINGS_ROW_KIND.gap, (el) =>
        el
          .id(`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`)
          .role("menu_item")
          .accessibility_label(row.label ?? ""),
      )
      .h(WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX)
      .px(WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX)
      .gap(WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX)
      .items_center()
      .rounded(WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX)
      .text_size(WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX)
      .line_height(`${WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX}px`)
      .text_color(disabled ? t.muted : t.foreground)
      .when(disabled, (el) =>
        el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY).tooltip(row.note as string),
      )
      .when(this.at === i && !disabled, (el) => el.bg(t.selected))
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
