import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import {
  WORKTREE__BRANCH_ID_PREFIX,
  WORKTREE__BRANCH_LIST_ID,
  WORKTREE__CHECKOUT_ID_PREFIX,
  WORKTREE__CHECKOUT_LIST_ID,
  WORKTREE__ROOT_ID,
} from "../../../config/definitions/ui-ids/worktree-ids.js";
import {
  div,
  type AsyncContext,
  type Color,
  type Context,
  type FocusHandle,
  type NativeElement,
} from "gpui-kit";
import { v_flex, h_flex, InputState, Input, Scrollbar } from "gpui-base";
import { props, closeOverlay, theme, spaces, panes, agents, home } from "herdr";
import { run } from "../../../services/host-roles/core-routing.js";
import { themeColor } from "../../extensions/theme-color.js";
import {
  filterBranches,
  filterCheckouts,
  isBranchRow,
  isCheckout,
  selectedIndex as indexOfSelectedKey,
  steppedSelectionKey,
  type SelectableRow,
} from "../../../composables/worktree-selection/worktree-selection.js";
import { loadWorktreeRepoState } from "../../../services/worktrees/repo-state.js";
import {
  removalBlocker,
  removeWorktree,
  type WorktreeRemoval,
} from "../../../services/worktrees/remove.js";
import {
  ROOT,
  tilde,
  ago,
  spaceOf,
  remoteHome,
  type WorktreeRepo,
  type WorktreeCheckout,
  type BranchRow,
  type Checkout,
  type SpaceRef,
  type TabRef,
  createCheckout,
  loadBranchState,
  switchBlockerFor,
  switchToBranch,
} from "../../../services/worktrees/helpers.js";
import {
  WORKTREE_DIALOG__BRANCH_ROW_HEIGHT_PX,
  WORKTREE_DIALOG__CHECKOUT_ROW_HEIGHT_PX,
  WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX,
  WORKTREE_DIALOG__DISABLED_ROW_OPACITY,
  WORKTREE_DIALOG__EMPTY_LIST_PADDING_PX,
  WORKTREE_DIALOG__FILTER_INPUT_BORDER_WIDTH_PX,
  WORKTREE_DIALOG__FILTER_INPUT_HEIGHT_PX,
  WORKTREE_DIALOG__FILTER_INPUT_PADDING_X_PX,
  WORKTREE_DIALOG__FILTER_INPUT_RADIUS_PX,
  WORKTREE_DIALOG__FOOTER_GAP_PX,
  WORKTREE_DIALOG__FRAME_GAP_PX,
  WORKTREE_DIALOG__FRAME_PADDING_PX,
  WORKTREE_DIALOG__PATH_TEXT_SIZE_PX,
  WORKTREE_DIALOG__ROW_GAP_PX,
  WORKTREE_DIALOG__ROW_PADDING_X_PX,
  WORKTREE_DIALOG__ROW_RADIUS_PX,
  WORKTREE_DIALOG__SPINNER_FRAME_MS,
  WORKTREE_DIALOG__SPINNER_FRAMES,
  WORKTREE_DIALOG__TEXT_SIZE_PX,
} from "../../../config/ui-settings/worktree-dialog.js";
import {
  WORKTREE__INPUT_FOCUS_DELAY_MS,
  WORKTREE__REMOVAL_LISTED_FILE_LIMIT,
} from "../../../config/system-settings/worktree-policy.js";

const ACTION = { open: "open", switch: "switch", remove: "remove" } as const;
type Action = (typeof ACTION)[keyof typeof ACTION];

const KEY = {
  escape: KEYBOARD__ESCAPE_KEY,
  enter: KEYBOARD__ENTER_KEY,
  up: "up",
  down: "down",
} as const;
const NO_FOLDER = "This folder";
const ELLIPSIS = "…";
const ESC_CLOSE = "esc close";
const NAV_HINT = "↑↓ choose · ";

type WorktreeProps = {
  overlay?: string;
  action?: Action;
  space?: string;
  folder?: string;
  machine?: string | null;
  branch?: string;
  tab?: string;
  argv?: string[];
};

type WorktreeTheme = {
  surface: Color;
  popover: Color;
  accent: Color;
  input: Color;
  background: Color;
  foreground: Color;
  dim: Color;
  selected: Color;
  hover: Color;
  muted: Color;
  blocked: Color;
};

type SwitchRow = { branch: string; current?: boolean | null; held?: string | null };
type Identity = {
  spaceId: string | null;
  folder: string | null;
  spaceFolder: string | null;
  spaceMachine: string | null;
  on: string | null;
  active: string | null;
};
type WorktreeSpace = {
  id?: string;
  folder: string;
  machine: string | null;
  name: string;
  active?: boolean;
  tabs?: TabRef[];
};

const PLACEHOLDER = new Map<Action | undefined, string>([
  [ACTION.open, "filter worktrees"],
  [ACTION.switch, "filter branches"],
]);

const dialogProps = (): WorktreeProps | null | undefined => props();

const worktreeTheme = (colors: Record<string, string>): WorktreeTheme => ({
  surface: themeColor(colors.surface),
  popover: themeColor(colors.popover),
  accent: themeColor(colors.accent),
  input: themeColor(colors.input),
  background: themeColor(colors.background),
  foreground: themeColor(colors.foreground),
  dim: themeColor(colors.dim),
  selected: themeColor(colors.selected),
  hover: themeColor(colors.hover),
  muted: themeColor(colors.muted),
  blocked: themeColor(colors.blocked),
});

const notARepo = (folder: string, userHome: string): string =>
  `${folder ? tilde(folder, userHome) : NO_FOLDER} is not in a git repository.`;

export default class Worktree {
  initialIdentity!: Identity;
  on!: string | null;
  userHome!: string | null;
  opening!: boolean;
  switching!: boolean;
  text!: string;
  list?: WorktreeCheckout[];
  branches?: BranchRow[];
  current!: string | null;
  blocker!: string;
  selected!: string | null;
  input!: InputState;
  inputFocused!: boolean;
  handle!: FocusHandle;
  busy!: boolean;
  error!: string;
  repo?: WorktreeRepo | null;
  removal?: WorktreeRemoval | string;
  folder!: string;

  init(_props: unknown, cx: AsyncContext): void {
    this.initialIdentity = this.identity();
    this.on = this.initialIdentity.on;
    this.userHome = this.on ? null : home();
    this.opening = dialogProps()?.action === ACTION.open;

    this.switching = dialogProps()?.action === ACTION.switch;
    this.text = dialogProps()?.branch ?? "";
    this.list = undefined;
    this.branches = undefined;
    this.current = null;
    this.blocker = "";
    this.selected = null;
    this.input = InputState.new({
      value: this.text,
      placeholder: PLACEHOLDER.get(dialogProps()?.action) ?? "branch name",
    });
    this.input.on("change", (_e, eventCx) => {
      this.text = this.input.value();
      this.error = "";
      this.selected = null;
      eventCx.notify();
    });
    this.input.on("submit", (_e, eventCx) => this.go(eventCx));
    this.inputFocused = true;
    this.input.on("focus", (_e, eventCx) => {
      this.inputFocused = true;
      eventCx.notify();
    });
    this.input.on("blur", (_e, eventCx) => {
      this.inputFocused = false;
      eventCx.notify();
    });
    this.handle = cx.focus_handle();
    this.handle.focus();
    if (dialogProps()?.action !== ACTION.remove) this.input.focus();
    this.busy = false;
    this.error = "";
    this.repo = undefined;
    this.removal = undefined;
    cx.spawn((taskCx) => this.load(taskCx));
  }

  async load(cx: Context): Promise<void> {
    try {
      if (this.on) this.userHome = await remoteHome(this.on);
      this.folder = (this.initialIdentity.folder || this.userHome) as string;
      await this.loadRepo();
      cx.notify();

      this.handle.focus();
      const p = dialogProps() ?? {};
      if (p.action !== ACTION.remove)
        cx.timer.after(WORKTREE__INPUT_FOCUS_DELAY_MS, () => this.input.focus());
      if (p.branch && p.action !== ACTION.remove) await this.work(cx);
    } catch (error) {
      this.repo = null;
      this.error = String(error);
      cx.notify();
    }
  }

  async loadRepo(): Promise<void> {
    const state = await loadWorktreeRepoState(this.folder, this.on, {
      opening: this.opening,
      switching: this.switching,
      removing: dialogProps()?.action === ACTION.remove,
    });
    this.list = state.list ?? this.list;
    if (state.repo && this.switching) await this.loadBranches(state.repo);
    this.repo = state.repo;
    this.removal = state.removal ?? this.removal;
  }

  space(): WorktreeSpace | undefined {
    const p = dialogProps() ?? {};
    return (
      spaces().find((s) => s.id === p.space) ??
      (p.folder ? { folder: p.folder, machine: p.machine ?? null, name: "" } : undefined)
    );
  }

  identity(): Identity {
    const p = dialogProps() ?? {},
      all = spaces(),
      s = p.space ? all.find((item) => item.id === p.space) : null;
    const space = { folder: s?.folder ?? null, machine: s?.machine ?? null };
    return {
      spaceId: p.space ?? null,
      folder: p.folder ?? space.folder,
      spaceFolder: space.folder,
      spaceMachine: space.machine,
      on: p.machine ?? space.machine,
      active: all.find((item) => item.active)?.id ?? null,
    };
  }

  close(): void {
    closeOverlay(props().overlay);
  }

  go(cx: Context): void {
    if (this.busy || !this.repo) return;
    if (dialogProps()?.action === ACTION.remove && !this.removalReady()) return;

    if (this.switching) return this.act(this.selectedRow(), cx);
    cx.spawn((taskCx) => this.work(taskCx));
  }

  async work(cx: Context): Promise<void> {
    if (this.busy || !this.repo) return;
    this.busy = true;
    this.error = "";
    cx.notify();
    try {
      this.error = props().action === ACTION.remove ? await this.remove() : await this.create();
    } catch (error) {
      this.error = String(error);
    }
    this.busy = false;
    if (!this.error) this.close();
    cx.notify();
  }

  async create(): Promise<string> {
    const created = await createCheckout(this.repo!, this.text.trim(), this.userHome!, this.on);
    if (created.error) return created.error;
    const p = props();

    run(HERDR__COMMAND_ID.spaceNew, {
      folder: created.path,
      machine: this.on ?? "",
      tab: p.tab,
      argv: p.argv,
    });
    return "";
  }

  shown(): WorktreeCheckout[] {
    return filterCheckouts(this.list ?? [], this.text);
  }

  branchList(): BranchRow[] {
    return filterBranches(this.branches ?? [], this.text);
  }

  visible(): WorktreeCheckout[] | BranchRow[] {
    if (this.opening) return this.shown();
    return this.switching ? this.branchList() : [];
  }

  selectedIndex(rows: readonly SelectableRow[]): number {
    return indexOfSelectedKey(rows, this.selected);
  }

  selectedRow(): SelectableRow | undefined {
    const rows = this.visible();
    return rows[this.selectedIndex(rows)];
  }

  moveSelection(step: 1 | -1): void {
    this.selected = steppedSelectionKey(this.visible(), this.selected, step);
  }

  act(row: SelectableRow | undefined, cx: Context): void {
    if (this.opening) {
      if (isCheckout(row)) this.open(row);
    } else if (this.switching && isBranchRow(row)) void this.switchTo(row, cx);
  }

  async loadBranches(repo: { main: string }): Promise<void> {
    const state = await loadBranchState(this.folder, repo.main, this.on, this.list ?? []);
    this.current = state.current;
    this.branches = state.branches;
    this.blocker = await this.blockerNow();
  }

  async blockerNow(): Promise<string> {
    const tabs = new Set((this.space()?.tabs ?? []).map((tab) => tab.id));
    const agentWorking = agents().some(
      (a) => tabs.has(a.tab) && (a.status === "working" || a.status === "blocked"),
    );
    return switchBlockerFor(this.folder, this.on, agentWorking);
  }

  async switchTo(row: SwitchRow | undefined, cx: Context): Promise<void> {
    if (!row || row.current || row.held || this.busy) return;
    this.busy = true;
    this.error = "";
    cx.notify();
    const blocker = await this.blockerNow();
    if (blocker) {
      this.busy = false;
      this.blocker = this.error = blocker;
      cx.notify();
      return;
    }
    const failure = await switchToBranch(this.folder, row.branch, this.on);
    this.busy = false;
    if (failure) this.error = failure;
    else this.close();
    cx.notify();
  }

  open(c: Checkout | undefined): void {
    if (!c) return;
    this.close();
    const s = spaceOf(c.path, this.list!, this.on, spaces(), panes());
    if (s) run(HERDR__COMMAND_ID.spaceSelect, { id: s.id });
    else run(HERDR__COMMAND_ID.spaceNew, { folder: c.path, machine: this.on ?? "" });
  }

  removalReady(): boolean {
    return typeof this.removal === "object" && !removalBlocker(this.removal);
  }

  async remove(): Promise<string> {
    if (typeof this.removal !== "object" || !this.removalReady())
      return "Wait until the checkout's files are checked.";
    const result = await removeWorktree(this.repo!, this.on, this.removal.ignored);
    if (typeof result === "string") return result;
    this.removal = result;
    return "Ignored files changed. Review the current list and confirm again.";
  }

  handleKeyDown(e: { key: string }, cx: Context): void {
    if (e.key === KEY.escape) return this.close();
    if (this.opening || this.switching) {
      if (e.key === KEY.enter) this.act(this.selectedRow(), cx);
      else if ((e.key === KEY.down || e.key === KEY.up) && this.visible().length)
        this.moveSelection(e.key === KEY.down ? 1 : -1);
      else return;
      cx.stop_propagation();
      return cx.notify();
    }
    if (e.key === KEY.enter && dialogProps()?.action === ACTION.remove) return this.go(cx);
  }

  dialogFrame(t: WorktreeTheme): NativeElement {
    return v_flex()
      .id(WORKTREE__ROOT_ID)
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.handleKeyDown(e, cx))
      .size_full()
      .p(WORKTREE_DIALOG__FRAME_PADDING_PX)
      .gap(WORKTREE_DIALOG__FRAME_GAP_PX)
      .bg(t.surface)
      .text_size(WORKTREE_DIALOG__TEXT_SIZE_PX);
  }

  filterInput(t: WorktreeTheme): NativeElement {
    return Input.new(this.input)
      .h(WORKTREE_DIALOG__FILTER_INPUT_HEIGHT_PX)
      .px(WORKTREE_DIALOG__FILTER_INPUT_PADDING_X_PX)
      .items_center()
      .rounded(WORKTREE_DIALOG__FILTER_INPUT_RADIUS_PX)
      .border(WORKTREE_DIALOG__FILTER_INPUT_BORDER_WIDTH_PX)
      .border_color(this.inputFocused ? t.accent : t.input)
      .bg(t.background)
      .text_color(t.foreground);
  }

  footerRow(t: WorktreeTheme, busy: boolean, text: string): NativeElement {
    return h_flex()
      .justify_end()
      .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
      .text_color(t.dim)
      .gap(WORKTREE_DIALOG__FOOTER_GAP_PX)
      .when(busy, (el) =>
        el.child(div().frames(WORKTREE_DIALOG__SPINNER_FRAMES, WORKTREE_DIALOG__SPINNER_FRAME_MS)),
      )
      .child(text);
  }

  rowList<T>(
    t: WorktreeTheme,
    id: string,
    rows: T[],
    row: (row: T, i: number) => NativeElement,
    emptyText: string,
  ): NativeElement {
    return div()
      .relative()
      .flex_1()
      .min_h(0)
      .child(
        v_flex()
          .id(id)
          .size_full()
          .overflow_y_scroll()
          .children(rows.map(row))
          .when(rows.length === 0, (el) =>
            el.child(
              div().p(WORKTREE_DIALOG__EMPTY_LIST_PADDING_PX).text_color(t.dim).child(emptyText),
            ),
          ),
      )
      .child(Scrollbar.vertical(id).absolute().inset_0());
  }

  openRowTitle(t: WorktreeTheme, c: WorktreeCheckout, there: SpaceRef | undefined): NativeElement {
    return h_flex()
      .gap(WORKTREE_DIALOG__ROW_GAP_PX)
      .items_center()
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_color(t.foreground)
          .child(c.branch ?? "detached"),
      )
      .when(c.main, (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
            .text_color(t.dim)
            .child("main checkout"),
        ),
      )
      .when(Boolean(there), (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
            .text_color(t.accent)
            .child("open"),
        ),
      )
      .when(!there && c.at > 0, (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
            .text_color(t.dim)
            .child(ago(c.at)),
        ),
      );
  }

  openRow(
    t: WorktreeTheme,
    c: WorktreeCheckout,
    on: boolean,
    there: SpaceRef | undefined,
  ): NativeElement {
    return v_flex()
      .id(`${WORKTREE__CHECKOUT_ID_PREFIX}${encodeURIComponent(c.path)}`)
      .flex_none()
      .h(WORKTREE_DIALOG__CHECKOUT_ROW_HEIGHT_PX)
      .px(WORKTREE_DIALOG__ROW_PADDING_X_PX)
      .justify_center()
      .rounded(WORKTREE_DIALOG__ROW_RADIUS_PX)
      .cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click(() => this.open(c))
      .child(this.openRowTitle(t, c, there))
      .child(
        div()
          .truncate()
          .text_size(WORKTREE_DIALOG__PATH_TEXT_SIZE_PX)
          .text_color(t.dim)
          .child(tilde(c.path, this.userHome ?? "")),
      );
  }

  renderOpen(t: WorktreeTheme): NativeElement {
    const r = this.repo;
    const rows = this.shown();
    const all = this.list ?? [];
    const spaceList = spaces();
    const paneList = panes();
    const selectedIndex = this.selectedIndex(rows);
    const row = (c: WorktreeCheckout, i: number) =>
      this.openRow(t, c, i === selectedIndex, spaceOf(c.path, all, this.on, spaceList, paneList));
    const count =
      rows.length === all.length
        ? `${all.length} checkouts`
        : `${rows.length}/${all.length} checkouts`;
    return this.dialogFrame(t)
      .child(
        h_flex()
          .child(
            div()
              .flex_1()
              .font_semibold()
              .text_color(t.foreground)
              .child(`Open worktree${r ? ` of ${r.name}` : ""}`),
          )
          .child(
            div()
              .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
              .text_color(t.dim)
              .child(r ? count : ""),
          ),
      )
      .when(r === undefined || (r && this.list === undefined), (el) =>
        el.child(div().text_color(t.muted).child(ELLIPSIS)),
      )
      .when(r === null, (el) =>
        el.child(
          div()
            .text_color(t.muted)
            .child(notARepo(this.folder, this.userHome ?? "")),
        ),
      )
      .when(Boolean(r && this.list), (el) =>
        el
          .child(this.filterInput(t))
          .child(this.rowList(t, WORKTREE__CHECKOUT_LIST_ID, rows, row, "No matching worktrees.")),
      )
      .child(
        h_flex()
          .justify_end()
          .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
          .text_color(t.dim)
          .child(`${NAV_HINT}↵ open · ${ESC_CLOSE}`),
      );
  }

  branchTag(b: { current?: boolean | null; held?: string | null }): string {
    if (b.current) return "current";
    return b.held ? `in ${b.held.split("/").pop()}` : "";
  }

  switchRow(t: WorktreeTheme, b: BranchRow, on: boolean): NativeElement {
    const highlighted = on && !this.blocker;
    const disabled = b.current || Boolean(b.held);
    return h_flex()
      .id(`${WORKTREE__BRANCH_ID_PREFIX}${encodeURIComponent(b.branch)}`)
      .flex_none()
      .h(WORKTREE_DIALOG__BRANCH_ROW_HEIGHT_PX)
      .px(WORKTREE_DIALOG__ROW_PADDING_X_PX)
      .gap(WORKTREE_DIALOG__ROW_GAP_PX)
      .items_center()
      .rounded(WORKTREE_DIALOG__ROW_RADIUS_PX)
      .when(highlighted && !disabled, (el) => el.bg(t.selected))
      .when(!highlighted && !disabled, (el) => el.hover((s) => s.bg(t.hover)))
      .when(disabled, (el) => el.opacity(WORKTREE_DIALOG__DISABLED_ROW_OPACITY))
      .when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => void this.switchTo(b, cx)))
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(b.branch))
      .child(
        div()
          .flex_none()
          .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
          .text_color(b.current ? t.accent : t.dim)
          .child(this.branchTag(b)),
      );
  }

  switchDetail(r: WorktreeRepo | null | undefined): string {
    if (r === undefined) return ELLIPSIS;
    if (r === null) return notARepo(this.folder, this.userHome!);
    return (
      this.blocker || `Moves ${tilde(this.folder, this.userHome ?? "")} to the branch you pick.`
    );
  }

  branchesLoading(r: WorktreeRepo | null | undefined): boolean {
    return r === undefined || Boolean(r && this.branches === undefined);
  }

  switchTarget(r: WorktreeRepo | null | undefined): string {
    return this.space()?.name || r?.name || "this checkout";
  }

  switchFooterText(): string {
    if (this.busy) return `switching${ELLIPSIS}`;
    return this.blocker ? ESC_CLOSE : `${NAV_HINT}↵ checkout · ${ESC_CLOSE}`;
  }

  renderSwitch(t: WorktreeTheme): NativeElement {
    const r = this.repo;
    const rows = this.blocker ? [] : this.branchList();
    const all = this.branches ?? [];
    const count =
      rows.length === all.length
        ? `${all.length} branches`
        : `${rows.length}/${all.length} branches`;
    const selectedIndex = this.selectedIndex(rows);
    const row = (b: BranchRow, i: number) => this.switchRow(t, b, i === selectedIndex);
    const name = this.switchTarget(r);
    const detail = this.switchDetail(r);
    return this.dialogFrame(t)
      .child(
        h_flex()
          .child(
            div()
              .flex_1()
              .font_semibold()
              .text_color(t.foreground)
              .child(`Checkout branch in ${name}`),
          )
          .child(
            div()
              .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
              .text_color(t.dim)
              .child(this.blocker ? "" : count),
          ),
      )
      .when(this.branchesLoading(r), (el) => el.child(div().text_color(t.muted).child(ELLIPSIS)))
      .when(Boolean(r) && this.branches !== undefined, (el) =>
        el.child(
          div()
            .text_color(this.blocker ? t.blocked : t.muted)
            .child(detail),
        ),
      )
      .when(Boolean(r && this.branches && !this.blocker), (el) =>
        el
          .child(this.filterInput(t))
          .child(this.rowList(t, WORKTREE__BRANCH_LIST_ID, rows, row, "No matching branches.")),
      )
      .when(Boolean(this.error) && this.error !== this.blocker, (el) =>
        el.child(div().text_color(t.blocked).child(this.error)),
      )
      .child(div().flex_1())
      .child(this.footerRow(t, this.busy, this.switchFooterText()));
  }

  removalFiles(): string[] {
    if (typeof this.removal !== "object") return [];
    const files = this.removal.changed.length ? this.removal.changed : this.removal.ignored;
    const shown = files.slice(0, WORKTREE__REMOVAL_LISTED_FILE_LIMIT);
    const more = files.length - shown.length;
    return more > 0 ? [...shown, `and ${more} more`] : shown;
  }

  removalDetail(r: WorktreeRepo | null | undefined): string {
    if (r === undefined) return ELLIPSIS;
    if (r === null) return notARepo(this.folder, this.userHome!);
    if (this.removal === undefined) return ELLIPSIS;
    if (typeof this.removal === "string") return this.removal;
    const blocker = removalBlocker(this.removal);
    if (blocker) return blocker;
    const where = tilde(r.top, this.userHome ?? "");
    return this.removal.ignored.length
      ? `Removes ${where}. Git will also delete these ignored files:`
      : `Removes ${where}. The branch is kept.`;
  }

  newDetail(remove: boolean, r: WorktreeRepo | null | undefined): string {
    if (remove) return this.removalDetail(r);
    if (r === undefined) return ELLIPSIS;
    if (r === null) return notARepo(this.folder, this.userHome!);
    return `A new space on a checkout in ${tilde(ROOT(this.userHome!), this.userHome!)}/${r.name}/. A branch that exists is checked out; a new one starts from here.`;
  }

  newFooterText(remove: boolean, blocked: boolean): string {
    if (this.busy) return "working…";
    if (blocked) return ESC_CLOSE;
    return remove ? "↵ remove · esc cancel" : "↵ create · esc cancel";
  }

  render(_cx: Context): NativeElement {
    const t = worktreeTheme(theme());
    if (this.opening) return this.renderOpen(t);
    if (this.switching) return this.renderSwitch(t);
    const remove = dialogProps()?.action === ACTION.remove;
    const s = this.space();
    const r = this.repo;
    const title = remove
      ? `Remove worktree ${s?.name ?? ""}?`
      : `New worktree${r ? ` of ${r.name}` : ""}`;
    const detail = this.newDetail(remove, r);
    const blocked = remove ? !this.removalReady() : !r;
    return this.dialogFrame(t)
      .child(div().font_semibold().text_color(t.foreground).child(title))
      .child(div().text_color(t.muted).child(detail))
      .when(remove, (el) =>
        this.removalFiles().reduce(
          (list, file) =>
            list.child(
              div()
                .text_size(WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX)
                .text_color(t.dim)
                .truncate()
                .child(file),
            ),
          el,
        ),
      )
      .when(!remove && !blocked, (el) => el.child(this.filterInput(t)))
      .when(Boolean(this.error), (el) => el.child(div().text_color(t.blocked).child(this.error)))
      .child(div().flex_1())
      .child(this.footerRow(t, this.busy, this.newFooterText(remove, blocked)));
  }
}
