import type { Context, FocusHandle } from "gpui-kit";
import type { TextareaState } from "gpui-base";
import type { Entry, Resolution, Section } from "../../../services/source-control/change-status.js";
import type { CommitAction } from "../../../services/source-control/commit-action.js";
import type {
  CapturedTarget,
  OperationTarget,
} from "../../../services/source-control/operation-target.js";

export type OpenTarget = { path: string; section: Section };

export type EntryLike = Partial<Entry> & {
  all?: boolean;
  sectionAll?: boolean;
  paths?: string[];
  limited?: boolean;
};

export type ChangesProps = {
  tab?: string;
  entry?: Entry;
  target?: OperationTarget;
  overlay?: string;
};

export type ChangesHost = {
  files: Entry[];
  message: string;
  handle: FocusHandle;
  sectionViewFocus: Record<string, FocusHandle>;
  hoveredFilePath: string | null;
  collapsed: Record<string, boolean>;
  busy: boolean;
  busyReason: string | null;
  isCommitMessageFocused: boolean;
  isCommitMenuOpen: boolean;
  input: TextareaState;
  context: string | undefined;
  root: string | null;
  on: string | null | undefined;
  loading: boolean;
  error: string | null;
  note: string | null;
  limited: boolean;
  openTarget: OpenTarget | undefined;
  refresh(cx: Context): void;
  primaryAction(): CommitAction;
  runPrimary(cx: Context): void;
  runFetch(cx: Context): void;
  runPull(cx: Context): void;
  openCreatePrDialog(cx: Context): void;
  operationTarget(): CapturedTarget;
  matchesTarget(expected: OperationTarget): boolean;
  apply(
    commands: string[][],
    cx: Context,
    done?: (() => void) | null,
    expected?: OperationTarget,
  ): void;
  stagePaths(paths: string[], cx: Context): void;
  unstagePaths(paths: string[], cx: Context): void;
  openDiff(f: EntryLike, root?: string | null, on?: string | null): void;
  openEntry(f: EntryLike, root?: string | null): void;
  confirmDiscard(f: Entry, name: string, cx: Context): void;
  confirmDiscardAll(sectionKey: string, paths: string[], cx: Context): void;
  resolveConflict(f: Entry, resolution: Resolution, cx: Context, target?: OperationTarget): void;
};
