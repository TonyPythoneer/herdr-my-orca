import { PANE__COMMAND_ID } from "../../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import {
  MOD__DIFF_ID,
  MOD__FILES_ID,
  MOD__CHANGES_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import {
  SOURCE_CONTROL__CHANGES_SECTION_ID,
  SOURCE_CONTROL__CHANGE_LIST_VIEWPORT_ID,
  SOURCE_CONTROL__DISCARD_ALL_CONFIRM_BUTTON_ID,
  SOURCE_CONTROL__DISCARD_ALL_DETAIL_ID,
  SOURCE_CONTROL__DISCARD_CANCEL_BUTTON_ID,
  SOURCE_CONTROL__DISCARD_CONFIRM_BUTTON_ID,
  SOURCE_CONTROL__FORCE_PUSH_CANCEL_BUTTON_ID,
  SOURCE_CONTROL__FORCE_PUSH_CONFIRM_BUTTON_ID,
} from "../../../config/definitions/ui-ids/source-control-ids.js";
import {
  div,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type NativeElement,
  type Task,
} from "gpui-kit";
import { v_flex, h_flex, InputState, TextareaState } from "gpui-base";
import { focused, panes, setShared, shared, theme, watchFolder } from "herdr";
import { nextCommand, run } from "../../../services/host-roles/core-routing.js";
import { commitAndPush, commitArgs } from "../../../services/source-control/commit-push.js";
import {
  prepareCreatePr,
  createPr,
  type PrSnapshot,
} from "../../../services/source-control/create-pr.js";
import {
  sameOperationTarget,
  type CapturedTarget,
  type OperationTarget,
} from "../../../services/source-control/operation-target.js";
import { gitIn, ghIn, runGit } from "../../../services/source-control/git-commands.js";
import {
  REMOTE_COMMANDS,
  discardFileCommands,
  discardPathsInTree,
  rebaseOntoRemoteBase,
  resolveConflictFile,
  runGitSequence,
  stageAllCommands,
  stageCommands,
  unstageCommands,
} from "../../../services/source-control/git-operations.js";
import {
  commitActionFor,
  type CommitAction,
} from "../../../services/source-control/commit-action.js";
import {
  isKeepDeletion,
  type Entry,
  type Resolution,
  type Section,
} from "../../../services/source-control/change-status.js";
import {
  assertDiscardUnchanged,
  discardSnapshot,
} from "../../../services/source-control/discard-snapshot.js";
import {
  displayPushDestination,
  forcePushConfirmed,
  forcePushTarget,
  pushConfigured,
  type ForcePushTarget,
} from "../../../services/source-control/push-target.js";
import { loadRepositoryStatus } from "../../../services/source-control/repository-status.js";
import {
  beginOperation,
  endOperation,
} from "../../../composables/source-control/operation-state.js";
import { rightSidebarFrame } from "../right-sidebar/right-sidebar-motion.js";
import { DialogButton } from "../../native/dialog-button.js";
import {
  SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
  SOURCE_CONTROL__DISCARD_DIALOG_WIDTH_PX,
  SOURCE_CONTROL__FORCE_PUSH_DIALOG_WIDTH_PX,
} from "../../../config/ui-settings/source-control-dialogs.js";
import {
  SOURCE_CONTROL__DISCARD_LIST_MAX_HEIGHT_PX,
  SOURCE_CONTROL__NOTE_PADDING_BOTTOM_PX,
  SOURCE_CONTROL__NOTE_PADDING_X_PX,
  SOURCE_CONTROL__NOTE_TEXT_SIZE_PX,
} from "../../../config/ui-settings/source-control-layout.js";
import {
  SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT,
  SOURCE_CONTROL__REFRESH_INTERVAL_MS,
} from "../../../config/system-settings/source-control.js";
import { themeColor } from "../../extensions/theme-color.js";
import { dialogShell, windowHandle } from "./dialog-shell.js";
import { relPath } from "./change-presentation.js";
import { commitForm } from "./commit-form-view.js";
import { emptyState, sectionNodes, tooManyBanner } from "./change-list-view.js";
import { entryMenuView } from "./entry-menu-view.js";
import { createPrDialog } from "./create-pr-dialog.js";
import { getMainChangesView, setMainChangesView } from "./main-changes-view.js";
import type { OpenTarget, EntryLike } from "./changes-host.js";
import type { Palette } from "./palette.js";
import { hostProps, key, location } from "./workspace-location.js";

const discardCancelButton = (t: Palette) =>
  DialogButton(SOURCE_CONTROL__DISCARD_CANCEL_BUTTON_ID, "Cancel", {
    t: { foreground: themeColor(t.foreground) },
    h: SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
    size: 11,
    color: themeColor(t.muted),
    border: themeColor(t.border),
    hoverBg: themeColor(t.hover),
    onActivate: () => {
      windowHandle().close_dialog();
    },
  });

const DISCARD_COPY = {
  delete: {
    title: (name: string) => `Delete "${name}"?`,
    text: "This will permanently delete this file. This cannot be undone.",
    label: "Delete",
  },
  restore: {
    title: (name: string) => `Restore "${name}"?`,
    text: "This will restore the last staged version and discard the deletion. This cannot be undone.",
    label: "Restore",
  },
  discard: {
    title: (name: string) => `Discard changes to "${name}"?`,
    text: "This will revert the unstaged changes to this file. This cannot be undone.",
    label: "Discard",
  },
};
const discardKind = (f: Entry): keyof typeof DISCARD_COPY => {
  if (f.fresh) return "delete";
  return f.status === "D" ? "restore" : "discard";
};

function rootKeyDown(view: Changes) {
  return (e: KeyEvent, eventCx: Context): void => {
    if (e.key === KEYBOARD__ESCAPE_KEY) {
      if (view.isCommitMenuOpen) {
        view.isCommitMenuOpen = false;
        eventCx.notify();
        return;
      }
      if (view.isCommitMessageFocused) {
        view.isCommitMessageFocused = false;
        view.handle.focus();
        eventCx.stop_propagation();
        eventCx.notify();
        return;
      }
    }
    if (
      e.key === KEYBOARD__ENTER_KEY &&
      !e.modifiers.alt &&
      !e.modifiers.shift &&
      (e.modifiers.platform || e.modifiers.control)
    ) {
      eventCx.stop_propagation();
      view.runPrimary(eventCx);
    }
  };
}

export default class Changes {
  declare files: Entry[];
  declare hiddenSections: ReadonlySet<Section> | undefined;
  declare message: string;
  declare handle: FocusHandle;
  declare sectionViewFocus: Record<string, FocusHandle>;
  declare hoveredFilePath: string | null;
  declare collapsed: Record<string, boolean>;
  declare busy: boolean;
  declare busyReason: string | null;
  declare isCommitMessageFocused: boolean;
  declare isCommitMenuOpen: boolean;
  declare input: TextareaState;
  declare context: string | undefined;
  declare root: string | null;
  declare on: string | null | undefined;
  declare loading: boolean;
  declare error: string | null;
  declare note: string | null;
  declare limited: boolean;
  declare watched: string | null | undefined;
  declare folderWatch: ReturnType<typeof watchFolder> | null;
  declare watchGeneration: number;
  declare refreshTimer: Task | null;
  declare closed: boolean;
  declare openTarget: OpenTarget | undefined;

  init(_props: unknown, cx: Context): void {
    this.closed = false;
    this.folderWatch = null;
    this.watchGeneration = 0;
    if (hostProps()?.tab !== "entry-menu") setMainChangesView(this);
    this.files = [];
    this.message = "";
    this.handle = cx.focus_handle();
    this.sectionViewFocus = { changes: cx.focus_handle(), staged: cx.focus_handle() };
    this.hoveredFilePath = null;
    this.collapsed = {};
    endOperation(this);
    this.isCommitMessageFocused = false;
    this.isCommitMenuOpen = false;
    this.input = TextareaState.new({ placeholder: "Message", rows: 2 });
    this.input.set_auto_grow(2, 12);
    this.input.on("change", (_e, eventCx) => {
      const hadMessage = Boolean(this.message.trim());
      this.message = this.input.value();
      if (hadMessage !== Boolean(this.message.trim())) eventCx.notify();
    });
    this.input.on("focus", (_e, eventCx) => {
      this.isCommitMessageFocused = true;
      eventCx.notify();
    });
    this.input.on("blur", (_e, eventCx) => {
      this.isCommitMessageFocused = false;
      eventCx.notify();
    });
    this.refresh(cx);
    this.refreshTimer = cx.timer.every(SOURCE_CONTROL__REFRESH_INTERVAL_MS, (timerCx) => {
      if (!this.closed) this.refresh(timerCx);
    });
    cx.spawn(async (taskCx) => {
      while (!this.closed) {
        const c = await nextCommand();
        if (this.closed) return;
        if (c === "refresh") this.refresh(taskCx);
        taskCx.notify();
      }
    });
  }

  close(): void {
    this.closed = true;
    this.refreshTimer?.cancel();
    this.refreshTimer = null;
    this.stopWatching();
  }

  watch(root: string, cx: Context): void {
    if (this.on || this.watched === root) return;
    this.stopWatching();
    this.watched = root;
    const generation = ++this.watchGeneration;
    cx.spawn(async (taskCx) => {
      try {
        while (!this.closed && this.watchGeneration === generation && this.watched === root) {
          const watch = watchFolder(root);
          this.folderWatch = watch;
          await watch;
          if (!this.closed && this.watchGeneration === generation && this.watched === root)
            this.refresh(taskCx);
        }
      } catch {
        if (this.watchGeneration === generation) this.watched = null;
      } finally {
        if (this.watchGeneration === generation) this.folderWatch = null;
      }
    });
  }

  stopWatching(): void {
    this.watchGeneration++;
    this.watched = null;
    this.folderWatch?.cancel();
    this.folderWatch = null;
  }

  refresh(cx: Context): void {
    if (this.closed || this.busy) return;
    const { cwd, on } = location(),
      context = key();
    if (context !== this.context) this.resetForContext(context);
    if (!cwd || this.loading) return;
    this.loading = true;
    cx.spawn(async (taskCx) => {
      try {
        await this.readChanges(cwd, on, context, taskCx);
      } catch (e) {
        if (!this.closed && this.context === context && key() === context) this.error = String(e);
      } finally {
        this.loading = false;
        if (!this.closed && (this.context !== context || key() !== context)) this.refresh(taskCx);
        taskCx.notify();
      }
    });
  }

  resetForContext(context: string): void {
    this.stopWatching();
    this.context = context;
    this.root = null;
    this.files = [];
    this.hiddenSections = undefined;
    this.message = "";
    this.input.set_value("");
    this.error = null;
    this.note = null;
    this.watched = null;
    this.limited = false;
  }

  async readChanges(
    cwd: string,
    on: string | null,
    context: string,
    taskCx: Context,
  ): Promise<void> {
    const isCurrent = () => !this.closed && this.context === context && key() === context;
    const result = await loadRepositoryStatus(
      cwd,
      on,
      SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT,
      runGit,
      isCurrent,
    );
    if (result.stale || !isCurrent()) return;
    this.hiddenSections = result.hiddenSections;
    this.limited = result.limited;
    if (!result.root) {
      this.stopWatching();
      this.root = null;
      this.files = [];
      this.error = "Source Control is only available for Git repositories";
      return;
    }
    this.root = result.root;
    this.on = on;
    this.files = result.files;
    this.error = null;
    this.watch(result.root, taskCx);
  }

  primaryAction(): CommitAction {
    return commitActionFor({
      files: this.files,
      hiddenSections: this.hiddenSections,
      message: this.message,
      busy: this.busy,
      busyReason: this.busyReason,
    });
  }

  finishOperation(cx: Context): void {
    endOperation(this);
    this.refresh(cx);
    cx.notify();
  }

  runPrimary(cx: Context): void {
    const action = this.primaryAction();
    if (action.disabled || !this.root || this.busy || this.loading) return;
    if (action.kind === "stage") this.apply(stageAllCommands(), cx);
    else
      this.apply([commitArgs(this.message.trim())], cx, () => {
        this.message = "";
        this.input.set_value("");
      });
  }

  runCommitAndPush(cx: Context): void {
    const action = this.primaryAction();
    if (
      action.disabled ||
      action.kind !== "commit" ||
      !this.root ||
      this.busy ||
      this.loading ||
      key() !== this.context
    )
      return;
    const root = this.root,
      on = this.on,
      context = this.context,
      message = this.message.trim();
    beginOperation(this, "Commit in progress…");
    cx.spawn(async (taskCx) => {
      try {
        const git = gitIn({ root, on });
        const pushed = await commitAndPush(
          (step) =>
            step === "commit"
              ? git(commitArgs(message))
              : pushConfigured(git, () => key() === context),
          () => key() === context,
          () => {
            if (this.message.trim() === message) {
              this.message = "";
              this.input.set_value("");
            }
            this.busyReason = "Push in progress…";
            taskCx.notify();
          },
        );
        if (pushed && key() === context) this.note = "Push completed.";
      } catch (e) {
        if (key() === context) this.note = String(e).trim();
      } finally {
        this.finishOperation(taskCx);
      }
    });
    cx.notify();
  }

  runPush(cx: Context): void {
    if (!this.root || this.busy || this.loading || key() !== this.context) return;
    const root = this.root,
      on = this.on,
      context = this.context;
    beginOperation(this, "Push in progress…");
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const r = await pushConfigured(gitIn({ root, on }), () => key() === context);
        if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim() || "Push failed");
        if (key() === context) this.note = "Push completed.";
      } catch (e) {
        if (key() === context) this.note = String((e as { message?: unknown }).message || e).trim();
      } finally {
        this.finishOperation(taskCx);
      }
    });
  }

  runSync(cx: Context): void {
    if (!this.root || this.busy || this.loading) return;
    this.apply(REMOTE_COMMANDS.sync, cx);
  }

  runFetch(cx: Context): void {
    if (!this.root || this.busy || this.loading) return;
    this.apply(REMOTE_COMMANDS.fetch, cx);
  }

  runPull(cx: Context): void {
    if (!this.root || this.busy || this.loading) return;
    this.apply(REMOTE_COMMANDS.pull, cx);
  }

  runForcePush(cx: Context): void {
    if (!this.root || this.busy || this.loading || key() !== this.context) return;
    const captured = this.operationTarget(),
      git = gitIn(captured);
    beginOperation(this, "Checking Force Push target…");
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const target = await forcePushTarget(git);
        if (!this.matchesTarget(captured)) return;
        windowHandle().open_dialog(this.forcePushDialog(captured, target));
      } catch (e) {
        if (this.matchesTarget(captured))
          this.note = String((e as { message?: unknown }).message || e);
      } finally {
        endOperation(this);
        taskCx.notify();
      }
    });
  }

  forcePushDialog(captured: CapturedTarget, target: ForcePushTarget): () => NativeElement {
    const t = theme();
    const destination = displayPushDestination(target.destination);
    return () =>
      dialogShell(t, SOURCE_CONTROL__FORCE_PUSH_DIALOG_WIDTH_PX, "Force Push?")
        .child(
          div()
            .text_size(12)
            .text_color(themeColor(t.muted))
            .child(
              `This can overwrite remote history.\nRepository: ${captured.root}\nHost: ${captured.on ?? "local"}\nBranch: ${target.branch}\nRemote: ${target.remote} (${destination})\nTarget: ${target.ref}\nLease from local tracking: ${target.expected}\nPush commit: ${target.oid}`,
            ),
        )
        .child(
          h_flex()
            .justify_end()
            .gap(8)
            .child(
              DialogButton(SOURCE_CONTROL__FORCE_PUSH_CANCEL_BUTTON_ID, "Cancel", {
                t: { foreground: themeColor(t.foreground) },
                h: SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
                border: themeColor(t.border),
                color: themeColor(t.muted),
                onActivate: () => windowHandle().close_dialog(),
              }),
            )
            .child(
              DialogButton(SOURCE_CONTROL__FORCE_PUSH_CONFIRM_BUTTON_ID, "Force Push", {
                t: { foreground: themeColor(t.foreground) },
                h: SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
                bg: themeColor(t.blocked),
                color: themeColor(t.canvas),
                onActivate: (_e, eventCx) => {
                  windowHandle().close_dialog();
                  this.confirmForcePush(captured, target, eventCx);
                },
              }),
            ),
        );
  }

  confirmForcePush(captured: CapturedTarget, target: ForcePushTarget, cx: Context): void {
    if (!this.matchesTarget(captured) || this.busy || this.loading) {
      this.note =
        "Workspace or host changed, or an operation is in progress. Force Push cancelled.";
      cx.notify();
      return;
    }
    const git = gitIn(captured);
    beginOperation(this, "Force Push in progress…");
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const r = await forcePushConfirmed(git, target, () => this.matchesTarget(captured));
        if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim() || "Force Push failed");
        if (this.matchesTarget(captured)) this.note = "Push completed.";
      } catch (e) {
        if (this.matchesTarget(captured))
          this.note = String((e as { message?: unknown }).message || e);
      } finally {
        this.finishOperation(taskCx);
      }
    });
  }

  runPublish(cx: Context): void {
    if (!this.root || this.busy || this.loading) return;
    this.apply(REMOTE_COMMANDS.publish, cx);
  }

  runRebase(cx: Context): void {
    const root = this.root,
      on = this.on,
      context = this.context;
    if (!root || this.busy || this.loading) return;
    beginOperation(this);
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        await rebaseOntoRemoteBase(gitIn({ root, on }));
      } catch (e) {
        if (key() === context) this.note = String(e).trim();
      } finally {
        this.finishOperation(taskCx);
      }
    });
  }

  openCreatePrDialog(cx: Context): void {
    const target = this.operationTarget();
    if (!this.matchesTarget(target) || this.busy || this.loading) return;
    const git = gitIn(target),
      gh = ghIn(target);
    beginOperation(this, "Checking GitHub branch…");
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const snapshot = await prepareCreatePr(git, gh);
        if (!this.matchesTarget(target)) return;
        this.showCreatePrDialog(target, snapshot);
      } catch (e) {
        if (this.matchesTarget(target))
          this.note = `Cannot prepare PR: ${(e as { message?: unknown }).message || e}`;
      } finally {
        endOperation(this);
        taskCx.notify();
      }
    });
  }

  showCreatePrDialog(target: CapturedTarget, snapshot: PrSnapshot): void {
    const title = InputState.new({ placeholder: "Title" });
    title.set_value(this.message.trim() || snapshot.branch);
    const body = InputState.new({ placeholder: "Description (optional)" });
    const draft = { value: false };
    const t = theme();
    windowHandle().open_dialog(() =>
      createPrDialog(this, t, target, snapshot, { title, body, draft }),
    );
  }

  submitCreatePr(
    target: CapturedTarget,
    snapshot: PrSnapshot,
    { title, body, draft }: { title: string; body: string; draft: boolean },
    cx: Context,
  ): void {
    if (!this.matchesTarget(target) || this.busy || this.loading) return;
    beginOperation(this, "Creating pull request…");
    cx.notify();
    const git = gitIn(target),
      gh = ghIn(target);
    cx.spawn(async (taskCx) => {
      try {
        const pr = await createPr({
          snapshot,
          git,
          gh,
          current: () => this.matchesTarget(target),
          title,
          body,
          draft,
        });
        if (this.matchesTarget(target)) this.note = `Created PR #${pr.number}: ${pr.url}`;
      } catch (e) {
        if (this.matchesTarget(target))
          this.note = String((e as { message?: unknown }).message || e);
      } finally {
        this.finishOperation(taskCx);
      }
    });
  }

  operationTarget(): CapturedTarget {
    return { root: this.root, on: this.on, context: this.context };
  }

  matchesTarget(expected: OperationTarget): boolean {
    return sameOperationTarget(expected, { ...this.operationTarget(), activeContext: key() });
  }

  prepareDiscard(
    target: CapturedTarget,
    paths: string[],
    cx: Context,
    open: (snapshot: string) => void,
  ): void {
    if (!this.matchesTarget(target) || this.busy || this.loading) return;
    beginOperation(this);
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const snapshot = await discardSnapshot(target, paths);
        if (this.matchesTarget(target)) open(snapshot);
      } catch (e) {
        if (this.matchesTarget(target))
          this.note = `Cannot prepare discard: ${(e as { message?: unknown }).message || e}`;
      } finally {
        this.busy = false;
        taskCx.notify();
      }
    });
  }

  verifyDiscard(
    target: CapturedTarget,
    paths: string[],
    snapshot: string,
    cx: Context,
    perform: (cx: Context) => void,
  ): void {
    if (!this.matchesTarget(target) || this.busy || this.loading) {
      this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
      cx.notify();
      return;
    }
    beginOperation(this);
    cx.notify();
    cx.spawn(async (taskCx) => {
      let verified = false;
      try {
        await assertDiscardUnchanged(target, paths, snapshot);
        verified = this.matchesTarget(target);
      } catch (e) {
        if (this.matchesTarget(target))
          this.note = `Discard cancelled: ${(e as { message?: unknown }).message || e}`;
      } finally {
        this.busy = false;
        taskCx.notify();
      }
      if (verified && this.matchesTarget(target)) perform(taskCx);
    });
  }

  apply(
    commands: string[][],
    cx: Context,
    done?: (() => void) | null,
    expected: OperationTarget = this.operationTarget(),
  ): void {
    if (!this.matchesTarget(expected) || this.busy || this.loading) {
      this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
      cx.notify();
      return;
    }
    const root = this.root,
      on = this.on,
      context = this.context;
    this.busy = true;
    this.busyReason = commands[0]?.[0] === "commit" ? "Commit in progress…" : null;
    this.note = null;
    cx.spawn(async (taskCx) => {
      try {
        await runGitSequence(gitIn({ root, on }), commands, () => key() === context);
        if (key() === context && done) done();
      } catch (e) {
        if (key() === context) this.note = String(e).trim();
      } finally {
        this.finishOperation(taskCx);
      }
    });
    cx.notify();
  }

  stagePaths(paths: string[], cx: Context): void {
    this.apply(stageCommands(paths), cx);
  }

  unstagePaths(paths: string[], cx: Context): void {
    this.apply(unstageCommands(paths), cx);
  }

  openDiff(
    f: EntryLike,
    root: string | null | undefined = this.root,
    on: string | null | undefined = location().on,
  ): void {
    if (f.section === "conflicts") return this.openEntry(f, root);
    if (!root) return;
    const target = {
      root,
      on,
      all: Boolean(f.all),
      sectionAll: Boolean(f.sectionAll),
      paths: f.paths,
      limited: Boolean(f.limited),
      path: f.path,
      section: f.section,
      status: f.status,
    };
    setShared(`${MOD__DIFF_ID}.target`, target);
    const tab = focused()?.tab,
      inTab = panes().filter((p) => p.tab === tab);
    if (inTab.some((p) => p.mod === MOD__DIFF_ID)) {
      run(`${MOD__DIFF_ID}.show`);
      return;
    }
    const host = inTab.find((p) => p.focused && !p.mod) ?? inTab.find((p) => !p.mod);
    if (host)
      run(PANE__COMMAND_ID.split, {
        direction: "right",
        pane: host.pane,
        mod: MOD__DIFF_ID,
        props: target,
      });
    else run(HERDR__COMMAND_ID.tabNew, { mod: MOD__DIFF_ID, props: target });
  }

  openEntry(f: EntryLike, root: string | null | undefined = this.root): void {
    const cwd = location().cwd;
    if (!root || !cwd) return;
    const file = relPath(cwd, `${root.replace(/\/+$/, "")}/${f.path}`);
    run(HERDR__COMMAND_ID.tabNew, { mod: MOD__FILES_ID, props: { file } });
  }

  resolveConflict(
    f: Entry,
    resolution: Resolution,
    cx: Context,
    target: OperationTarget = this.operationTarget(),
  ): void {
    if (!this.matchesTarget(target) || this.busy || isKeepDeletion(resolution)) return;
    const { root, on, context } = target;
    beginOperation(this);
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        await resolveConflictFile(gitIn({ root, on }), f.path, resolution, () =>
          this.matchesTarget(target),
        );
        getMainChangesView()?.refresh(taskCx);
        run(`${MOD__CHANGES_ID}.refresh`);
      } catch (e) {
        if (key() === context) this.note = String(e).trim();
      } finally {
        this.busy = false;
        this.refresh(taskCx);
        taskCx.notify();
      }
    });
  }

  confirmDiscard(f: Entry, name: string, cx: Context): void {
    const t = theme(),
      target = this.operationTarget(),
      deleting = f.fresh;
    const copy = DISCARD_COPY[discardKind(f)];
    const command = discardFileCommands(f.path, deleting);
    this.prepareDiscard(target, [f.path], cx, (snapshot) =>
      windowHandle().open_dialog(() =>
        dialogShell(t, SOURCE_CONTROL__DISCARD_DIALOG_WIDTH_PX, copy.title(name))
          .child(
            div()
              .text_size(12)
              .text_color(themeColor(t.muted))
              .child(
                `${copy.text}\nRepository: ${target.root}\nHost: ${target.on ?? "local"}\nPath: ${f.path}`,
              ),
          )
          .child(
            h_flex()
              .justify_end()
              .gap(8)
              .child(discardCancelButton(t))
              .child(
                DialogButton(SOURCE_CONTROL__DISCARD_CONFIRM_BUTTON_ID, copy.label, {
                  t: { foreground: themeColor(t.foreground) },
                  h: SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
                  size: 11,
                  bg: themeColor(deleting ? t.blocked : t.done),
                  color: themeColor(t.canvas),
                  onActivate: (_e, eventCx) => {
                    windowHandle().close_dialog();
                    this.verifyDiscard(target, [f.path], snapshot, eventCx, (callbackCx) =>
                      this.apply(command, callbackCx, null, target),
                    );
                  },
                }),
              ),
          ),
      ),
    );
  }

  confirmDiscardAll(sectionKey: string, paths: string[], cx: Context): void {
    if (!paths.length || this.busy) return;
    const t = theme(),
      target = this.operationTarget(),
      area = sectionKey === "staged" ? "staged" : "changes";
    const count = `${paths.length} ${paths.length === 1 ? "file" : "files"}`;
    this.prepareDiscard(target, paths, cx, (snapshot) =>
      windowHandle().open_dialog(() =>
        dialogShell(t, SOURCE_CONTROL__DISCARD_DIALOG_WIDTH_PX, "Discard all changes?")
          .child(
            div()
              .id(SOURCE_CONTROL__DISCARD_ALL_DETAIL_ID)
              .max_h(SOURCE_CONTROL__DISCARD_LIST_MAX_HEIGHT_PX)
              .overflow_y_scrollbar()
              .text_size(12)
              .text_color(themeColor(t.muted))
              .child(
                (area === "staged"
                  ? `This will unstage and discard the changes to ${count}. This cannot be undone.`
                  : `This will revert the unstaged changes to ${count}. This cannot be undone.`) +
                  `\nRepository: ${target.root}\nHost: ${target.on ?? "local"}\n${paths.join("\n")}`,
              ),
          )
          .child(
            h_flex()
              .justify_end()
              .gap(8)
              .child(discardCancelButton(t))
              .child(
                DialogButton(SOURCE_CONTROL__DISCARD_ALL_CONFIRM_BUTTON_ID, "Discard all", {
                  t: { foreground: themeColor(t.foreground) },
                  h: SOURCE_CONTROL__DIALOG_BUTTON_HEIGHT_PX,
                  size: 11,
                  bg: themeColor(t.blocked),
                  color: themeColor(t.canvas),
                  onActivate: (_e, eventCx) => {
                    windowHandle().close_dialog();
                    this.verifyDiscard(target, paths, snapshot, eventCx, (callbackCx) =>
                      this.discardPaths(paths, area, callbackCx, target),
                    );
                  },
                }),
              ),
          ),
      ),
    );
  }

  discardPaths(
    paths: string[],
    area: string,
    cx: Context,
    expected: OperationTarget = this.operationTarget(),
  ): void {
    const root = this.root,
      on = this.on,
      context = this.context;
    if (!this.matchesTarget(expected) || this.busy || this.loading) {
      this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
      cx.notify();
      return;
    }
    const git = gitIn({ root, on });
    beginOperation(this);
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        await discardPathsInTree(git, paths, area, () => key() === context);
      } catch (e) {
        if (key() === context) this.note = String(e).trim();
      } finally {
        this.busy = false;
        this.refresh(taskCx);
        taskCx.notify();
      }
    });
  }

  render(cx: Context): NativeElement {
    return rightSidebarFrame(this.renderBody(cx));
  }

  renderBody(cx: Context): NativeElement {
    if (key() !== this.context) cx.timer.after(0, (timerCx) => this.refresh(timerCx));
    this.openTarget = shared(`${MOD__DIFF_ID}.target`) as OpenTarget | undefined;
    const t = theme(),
      action = this.primaryAction();
    if (hostProps()?.tab === "entry-menu") return entryMenuView(this, t, cx);
    return v_flex()
      .id(SOURCE_CONTROL__CHANGES_SECTION_ID)
      .size_full()
      .min_h(0)
      .overflow_hidden()
      .text_color(themeColor(t.foreground))
      .text_size(13)
      .track_focus(this.handle)
      .on_key_down(rootKeyDown(this))
      .child(commitForm(this, t, action, cx))
      .when(this.limited, (e) => e.child(tooManyBanner(this, t, cx)))
      .child(
        v_flex()
          .id(SOURCE_CONTROL__CHANGE_LIST_VIEWPORT_ID)
          .flex_1()
          .min_h(0)
          .overflow_y_scrollbar()
          .children(sectionNodes(this, t, cx))
          .when(!this.files.length, (e) => e.child(emptyState(this, t))),
      )
      .when(Boolean(this.note), (e) =>
        e.child(
          div()
            .px(SOURCE_CONTROL__NOTE_PADDING_X_PX)
            .pb(SOURCE_CONTROL__NOTE_PADDING_BOTTOM_PX)
            .text_size(SOURCE_CONTROL__NOTE_TEXT_SIZE_PX)
            .text_color(themeColor(this.note === "Push completed." ? t.ansi2 : t.ansi1))
            .child(this.note as string),
        ),
      );
  }
}
