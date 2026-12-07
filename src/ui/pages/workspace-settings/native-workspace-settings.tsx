import {
  PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
} from "@/config/definitions/product-assets";
import { MOD__SIDEBAR_PROJECTS_ID } from "@/config/definitions/mod-ids";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "@/config/system-settings/keyboard";
import {
  WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID,
  WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID,
} from "@/config/definitions/ui-ids/workspace-settings-ids";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_WIDTH_PX,
  WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_GAP_PX,
  WORKSPACE_SETTINGS__HEADER_HEIGHT_PX,
  WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX,
  WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX,
  WORKSPACE_SETTINGS__ROOT_BOTTOM_PADDING_PX,
  WORKSPACE_SETTINGS__ROOT_GAP_PX,
  WORKSPACE_SETTINGS__ROOT_HORIZONTAL_PADDING_PX,
  WORKSPACE_SETTINGS__ROOT_TOP_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX,
  WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX,
} from "@/config/ui-settings/workspace-settings-layout";
import { InputState } from "gpui-base";
import type { Context, FocusHandle, KeyEvent, NativeElement } from "gpui-kit";
import {
  closeOverlay,
  home,
  pickFolder,
  props,
  setShared,
  shared,
  window as appWindow,
} from "herdr";
import { run, openOverlay } from "@/apis/native/herdr/core-routing";
import { IconButton } from "@/ui/components/icon-button";
import { projectFolderReviewView } from "@/ui/pages/workspace-settings/project-folder-review-view";
import {
  SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY as PROJECTS_ALL_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_ACTIVITY_KEY,
  SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY,
  SIDEBAR_PROJECTS_COUNT_KEY as PROJECTS_COUNT_KEY,
  addProjectOnHost,
  migrateLegacyProjectsShared,
  readOptions,
  readProjectChoices,
  scanProjectFolder,
  workspaceHostChoices,
  writeOptions,
  type AddProjectAction,
  type ProjectFolderReview,
} from "@/stores/workspace/options";
import { initializeSharedProjectCatalog } from "@/stores/workspace/project-catalog";
import {
  ADD_PROJECT_ACTIONS,
  ADD_PROJECT_FORMS,
  COLOR,
  ICON,
  OPTION_PATCH,
  PAGE,
  PROJECTS_LABEL,
  BACK_LABEL,
  SELF_MOD,
  SETTINGS_ROW_KIND,
  WORKSPACE_OPTIONS_MENU,
  addProjectReviewProps,
  choicePageRows,
  filterRows,
  groupRows,
  hostChoices,
  hostsPageRows,
  isAddProjectAction,
  openAddProjectReview,
  projectsPageRows,
  readTheme,
  registerProjectsAndOpenWorkspaces,
  separator,
  showRows,
  sortRows,
  type NavTheme,
  type Row,
} from "@/ui/pages/workspace-settings/workspace-settings-model";
import {
  SearchWorktreesTrigger,
  addProjectButton,
  collapseAllButton,
  optionsButton,
  sidebarFrame,
} from "@/ui/pages/workspace-settings/native-workspace-settings-chrome";
import {
  renderMenuRow,
  renderOptionsView,
  renderProjectFilterView,
} from "@/ui/pages/workspace-settings/native-workspace-settings-options";
import {
  renderAddProjectForm,
  renderAddProjectMenu,
  renderAddProjectMenuChoices,
  renderBrowseProjectForm,
} from "@/ui/pages/workspace-settings/native-workspace-settings-add-project";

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
    return (
      <v_flex
        w_full
        flex_none
        px={WORKSPACE_SETTINGS__ROOT_HORIZONTAL_PADDING_PX}
        pt={WORKSPACE_SETTINGS__ROOT_TOP_PADDING_PX}
        pb={WORKSPACE_SETTINGS__ROOT_BOTTOM_PADDING_PX}
        gap={WORKSPACE_SETTINGS__ROOT_GAP_PX}
        bg={t.surface}
      >
        {SearchWorktreesTrigger()}
        {this.projectsHeader(t)}
      </v_flex>
    );
  }

  projectsHeader(t: NavTheme): NativeElement {
    const activity = Boolean(shared(SIDEBAR_PROJECTS_ACTIVITY_KEY));
    return (
      <h_flex
        w_full
        h={WORKSPACE_SETTINGS__HEADER_HEIGHT_PX}
        mt={WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX}
        gap={WORKSPACE_SETTINGS__HEADER_GAP_PX}
        items_center
        justify_between
        on_hover={(isHovered, eventCx) => {
          const live = isHovered && Boolean(appWindow()?.active);
          if (live !== this.headerHover) {
            this.headerHover = live;
            eventCx.notify();
          }
        }}
      >
        {this.projectsTitle(t)}
        <h_flex flex_none items_center gap={WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX}>
          <IconButton
            id={WORKSPACE_SETTINGS__TOGGLE_ACTIVITY_BUTTON_ID}
            label={activity ? "Turn off activity view" : "View activity"}
            icon={
              <svg
                path={PRODUCT_ASSET__BELL_SIDEBAR_TOP_SVG}
                size={WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX}
              />
            }
            t={t}
            active={activity}
            onActivate={(_e, cx) => {
              setShared(SIDEBAR_PROJECTS_ACTIVITY_KEY, !activity);
              cx.notify();
            }}
          />
          {!activity && optionsButton(t)}
          {addProjectButton(t)}
        </h_flex>
      </h_flex>
    );
  }

  projectsTitle(t: NavTheme): NativeElement {
    const allCollapsed = Boolean(shared(PROJECTS_ALL_COLLAPSED_KEY));
    const projectCount = Number(shared(PROJECTS_COUNT_KEY) ?? 0);
    const activity = Boolean(shared(SIDEBAR_PROJECTS_ACTIVITY_KEY));
    const collapsed = Boolean(shared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY));
    const label = readOptions().groupBy === "repo" ? PROJECTS_LABEL : "Workspaces";
    return (
      <h_flex min_w={0} items_center>
        {activity ? (
          <div text_size={WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX}>Activity</div>
        ) : (
          <Button
            id={WORKSPACE_SETTINGS__TOGGLE_PROJECTS_SECTION_BUTTON_ID}
            flex
            items_center
            gap={8}
            pl={WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX}
            pr={WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX}
            text_size={WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX}
            font_semibold
            text_color={COLOR.projectsTitle}
            role="button"
            accessibility_label={`${collapsed ? "Expand" : "Collapse"} ${label}`}
            on_click={(_e, cx) => {
              setShared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY, !collapsed);
              cx.notify();
            }}
          >
            <svg
              path={collapsed ? ICON.chevronRight : PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG}
              size={WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX}
            />
            {label}
          </Button>
        )}
        {!activity &&
          !collapsed &&
          projectCount > 0 &&
          this.headerHover &&
          label === PROJECTS_LABEL &&
          collapseAllButton(t, allCollapsed)}
      </h_flex>
    );
  }

  addProjectMenuView(_cx: Context): NativeElement {
    return renderAddProjectMenu(this);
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

  selectAddProjectHost(id: string | null): void {
    this.addHost = id;
    this.addHostPage = false;
    this.addProjectIndex = 0;
  }

  openAddProjectWindow(action: AddProjectAction): void {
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

  addProjectMenuChoices(t: NavTheme): NativeElement[] {
    return renderAddProjectMenuChoices(this, t);
  }

  addProjectFormView(_cx: Context): NativeElement {
    return renderAddProjectForm(this);
  }

  browseProjectForm(t: NavTheme): NativeElement {
    return renderBrowseProjectForm(this, t);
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
    return renderProjectFilterView(this, t);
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

  optionsView(_cx: Context): NativeElement {
    return renderOptionsView(this, readTheme());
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
    return renderMenuRow(this, row, i, t);
  }
}
