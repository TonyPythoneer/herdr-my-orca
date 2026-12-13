import {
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
  PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
  PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
} from "@/settings/definitions/product-assets";
import { MOD__WORKSPACE_SETTINGS_ID } from "@/settings/definitions/mod-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_ID,
  WORKSPACE_SETTINGS__BROWSE_CANCEL_ID,
  WORKSPACE_SETTINGS__BROWSE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CLONE_CANCEL_ID,
  WORKSPACE_SETTINGS__CLONE_SUBMIT_ID,
  WORKSPACE_SETTINGS__CREATE_CANCEL_ID,
  WORKSPACE_SETTINGS__CREATE_SUBMIT_ID,
} from "@/settings/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_BROWSE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_CLONE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_CREATE_FORM_HEIGHT_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_WIDTH_PX,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_HEIGHT_PX,
} from "@/settings/ui-settings/workspace-settings-layout";
import { run, openOverlay } from "@/app/apis/native/herdr/core-routing";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { readTheme as readHostTheme } from "@/app/runtime/theme-color";
import { machines, props, window as appWindow } from "herdr";
import { Color, type Context, type FocusHandle, type KeyEvent } from "gpui-kit";
import type { Model } from "@/app/runtime/model";
import {
  parseProjectFolderReview,
  readProjectChoices,
  toggledVisibleHosts,
  workspaceHostChoices,
  workspaceMachineCount,
  type AddProjectAction,
  type OptionKey,
  type Options,
  type ProjectFolderReview,
  type ProjectFolderScan,
} from "@/app/stores/workspace/options";
import { registerUserProjects } from "@/app/stores/workspace/project-catalog";

export type NavTheme = {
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
export type WorkspaceSettingsNav = {
  at: number;
  page: string | null | undefined;
  handle: FocusHandle;
  headerHover: boolean | undefined;
  addHost: string | null;
  addHostPage: boolean;
  projectQuery: Model | undefined;
  addProjectIndex: number;
  urlInput: Model | undefined;
  destInput: Model | undefined;
  nameInput: Model | undefined;
  selectedProjectPaths: Set<string>;
  formBusy: boolean;
  formError: string;
  act(row: Row, cx: Context): void;
  addProjectMenuKey(e: KeyEvent, hosts: ReturnType<typeof hostChoices>, cx: Context): void;
  availableProjects(): ReturnType<typeof readProjectChoices>;
  openAddProjectWindow(action: AddProjectAction): void;
  optionsKey(e: KeyEvent, cx: Context, rows: Row[], nav: Row[]): void;
  pageRows(page: string): Row[];
  pickFolderForForm(cx: Context): Promise<void>;
  projectFilterKey(e: KeyEvent, cx: Context): void;
  rootRows(): Row[];
  selectAddProjectHost(id: string | null): void;
  setAddHostPage(open: boolean, hosts: ReturnType<typeof hostChoices>): void;
  submitAddProject(cx: Context): Promise<void>;
  submitLabel(clone: boolean): string;
};
export const SETTINGS_ROW_KIND = {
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
export type RowKind = (typeof SETTINGS_ROW_KIND)[keyof typeof SETTINGS_ROW_KIND];
export type Row = {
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

export const PAGE = {
  hosts: "hosts",
  projects: "projects",
  sort: "sort",
  projectOrder: "projectOrder",
} as const;
export const WORKSPACE_OPTIONS_MENU = "workspace-options";
export const SELF_MOD = MOD__WORKSPACE_SETTINGS_ID;
export const PICKER_MOD = "picker";
export const ALL_PROJECTS_LABEL = "All projects";
export const PROJECTS_LABEL = "Projects";
export const BACK_LABEL = "Back";
const UNAVAILABLE_LABEL = "Unavailable";
export const CHECK_MARK = "✓";
export const RADIO_MARK = "●";

export const ICON = {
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

export const ADD_PROJECT_ACTIONS = [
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

export const ADD_PROJECT_FORMS = {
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

export const COLOR = {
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
export const GROUP_BY_CHOICES: Choice[] = [
  ["none", "None"],
  ["workspace-status", "Status"],
  ["pr-status", "PR"],
  ["repo", "Project"],
];

export const NON_NAV_KINDS: ReadonlySet<RowKind> = new Set<RowKind>([
  SETTINGS_ROW_KIND.separator,
  SETTINGS_ROW_KIND.label,
  SETTINGS_ROW_KIND.heading,
  SETTINGS_ROW_KIND.gap,
  SETTINGS_ROW_KIND.groupby,
]);
export const CHECK_KINDS: ReadonlySet<RowKind> = new Set<RowKind>([
  SETTINGS_ROW_KIND.radio,
  SETTINGS_ROW_KIND.host,
  SETTINGS_ROW_KIND.hostAll,
  SETTINGS_ROW_KIND.project,
  SETTINGS_ROW_KIND.toggle,
]);

export function isAddProjectAction(value: unknown): value is AddProjectAction {
  return value === "browse" || value === "clone" || value === "create";
}

export function addProjectReviewProps(): ProjectFolderReview | null {
  return parseProjectFolderReview(props()?.addProjectReview);
}

export type WorkspaceSettingsRoute = {
  body: "review" | "form" | "menu" | "options" | "list";
  review: ProjectFolderReview | null;
  framed: boolean;
};

function routeBody(
  current: ReturnType<typeof props>,
  review: ProjectFolderReview | null,
): WorkspaceSettingsRoute["body"] {
  if (review) return "review";
  if (current?.addProjectForm) return "form";
  if (current?.addProjectMenu) return "menu";
  if (current?.navMenu === WORKSPACE_OPTIONS_MENU) return "options";
  return "list";
}

export function workspaceSettingsRoute(): WorkspaceSettingsRoute {
  const current = props();
  const review = addProjectReviewProps();
  const overlay = Boolean(
    current?.navMenu || current?.addProjectMenu || current?.addProjectForm || review,
  );
  return { body: routeBody(current, review), review, framed: !overlay };
}

export function registerProjectsAndOpenWorkspaces(folders: string[], host: string | null): void {
  if (!folders.length) return;
  registerUserProjects(folders, host);
  if (host === null) {
    run(HERDR__COMMAND_ID.spaceNew, { folder: folders[0] });
  } else {
    for (const folder of folders) run(HERDR__COMMAND_ID.spaceNew, { folder, machine: host });
  }
}

export function openAddProjectReview(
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

export function readTheme(): NavTheme {
  const raw = readHostTheme();
  return {
    surface: raw.surface,
    background: raw.background,
    dim: raw.dim,
    border: raw.border,
    foreground: raw.foreground,
    muted: raw.muted,
    popover: raw.popover,
    selected: raw.selected,
    hover: raw.hover,
    accent: raw.accent,
    accent_foreground: raw.accent_foreground,
  };
}

function labelOf(choices: Choice[], value: string): string {
  return choices.find(([id]) => id === value)?.[1] ?? choices[0][1];
}

export function filterCount(count: number): string {
  return `${count} filter${count === 1 ? "" : "s"}`;
}

function hostPatch(row: Row, o: Options): Partial<Options> | null {
  return toggledVisibleHosts(
    row.host as string | null,
    workspaceHostChoices().map((h) => h.id),
    o.visibleWorkspaceHostIds,
  );
}

export const OPTION_PATCH: Partial<
  Record<RowKind, (row: Row, o: Options) => Partial<Options> | null>
> = {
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

export function checkMark(row: Row): string {
  if (!row.checked) return "";
  return row.kind === SETTINGS_ROW_KIND.radio ? RADIO_MARK : CHECK_MARK;
}

export function optionIdentity(row: Row): string {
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
export function valueText(row: Row): string {
  const format = VALUE_TEXT[row.kind];
  return format ? format(row) : "";
}

function heading(text: string): Row {
  return { kind: SETTINGS_ROW_KIND.heading, text };
}

export function separator(): Row {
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

export function showRows(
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

export function groupRows(): Row[] {
  return [heading("Group by"), { kind: SETTINGS_ROW_KIND.groupby }];
}

export function sortRows(o: Options): Row[] {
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

export function filterRows(): Row[] {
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

export function hostsPageRows(o: Options): Row[] {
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

export function projectsPageRows(o: Options): Row[] {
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

export function choicePageRows(o: Options, page: string): Row[] {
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

function localHostLabel(): string {
  return appWindow()?.platform === "macos" ? "Local Mac" : "This computer";
}

export function hostChoices(): Array<{ id: string | null; label: string }> {
  const rows = [{ id: null as string | null, label: localHostLabel() }];
  for (const m of machines()) {
    if (m.name && !rows.some((row) => row.id === m.name)) rows.push({ id: m.name, label: m.name });
  }
  return rows;
}
