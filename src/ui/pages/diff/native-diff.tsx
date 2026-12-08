import { PANE__COMMAND_ID } from "@/config/definitions/pane-commands";
import { MOD__DIFF_ID } from "@/config/definitions/mod-ids";
import {
  type AsyncContext,
  type Color,
  type Context,
  type NativeElement,
  type Task,
} from "gpui-kit";
import { exec, focused, panes, props, settings, shared, theme } from "herdr";
import { nextCommand, run } from "@/apis/native/herdr/core-routing";
import { DIFF__CLOSE_BUTTON_ID } from "@/config/definitions/ui-ids/diff-ids";
import { diffRows, DIFF_ROW_KIND, type DiffRow } from "@/models/source-control/diff-rows";
import {
  DIFF_VIEWER__CHARACTER_WIDTH_PX,
  DIFF_VIEWER__GUTTER_WIDTH_PX,
  DIFF_VIEWER__MIN_WIDTH_PX,
  DIFF_VIEWER__CLOSE_BUTTON_SIZE_PX,
} from "@/config/ui-settings/diff-viewer";
import { DIFF_VIEWER__RELOAD_INTERVAL_MS } from "@/config/system-settings/diff-viewer";
import { diffBody, type DiffBodyTheme } from "@/ui/pages/diff/diff-body";
import { IconButton } from "@/ui/components/icon-button";
import { themeColor } from "@/ui/runtime/theme-color";
import { loadDiff, SECTION, UNTRACKED_STATUS, type DiffTarget } from "@/apis/system/git/diff-data";

const MOD = MOD__DIFF_ID;

export function diffWidth(rows: DiffRow[]): number {
  return Math.max(
    DIFF_VIEWER__MIN_WIDTH_PX,
    ...rows.map(
      (row) =>
        (row.text.length + 1) * DIFF_VIEWER__CHARACTER_WIDTH_PX + DIFF_VIEWER__GUTTER_WIDTH_PX,
    ),
  );
}
const TARGET_SHARED_KEY = `${MOD}.target`;
const DEFAULT_FONT = "JetBrains Mono";
const CLOSE_LABEL = "Close diff";
const STAGED_LABEL = "Staged";

export type DiffTheme = DiffBodyTheme & {
  background: Color;
  foreground: Color;
  border: Color;
  muted: Color;
  hover: Color;
};

const isPresent = (value: unknown): value is DiffTarget => value !== undefined && value !== null;

function diffTheme(source: Record<string, string>): DiffTheme {
  return {
    background: themeColor(source.background),
    foreground: themeColor(source.foreground),
    raised: themeColor(source.raised),
    selected: themeColor(source.selected),
    border: themeColor(source.border),
    muted: themeColor(source.muted),
    dim: themeColor(source.dim),
    hover: themeColor(source.hover),
    ansi1: themeColor(source.ansi1),
    ansi2: themeColor(source.ansi2),
  };
}

function monoFont(): string {
  const configured: { font_family?: string } | undefined = settings();
  return configured?.font_family ?? DEFAULT_FONT;
}

function label(t: DiffTarget): string {
  if (t.all) return "uncommitted";
  if (t.sectionAll) return t.section === SECTION.staged ? STAGED_LABEL : "Unstaged + untracked";
  if (t.section === SECTION.staged) return STAGED_LABEL;
  return t.status === UNTRACKED_STATUS ? "Untracked" : "Unstaged";
}

function title(target: DiffTarget): string {
  if (target.all) return "All changes";
  if (!target.sectionAll) return target.path!;
  return target.section === SECTION.staged ? "Staged Changes" : "Changes";
}

function diffCloseButton(
  t: DiffTheme,
  onClose: () => void,
  { sizePx = DIFF_VIEWER__CLOSE_BUTTON_SIZE_PX }: { sizePx?: number } = {},
): NativeElement {
  return (
    <IconButton
      id={DIFF__CLOSE_BUTTON_ID}
      label={CLOSE_LABEL}
      icon="×"
      t={t}
      size={sizePx}
      tooltip={CLOSE_LABEL}
      hoverFg={t.muted}
      onActivate={onClose}
    />
  );
}

type DiffHeaderSizes = { heightPx?: number; nameMaxWidthPx?: number };

function diffHeader(
  t: DiffTheme,
  target: DiffTarget,
  rows: DiffRow[],
  closeButton: NativeElement,
  { heightPx = 36, nameMaxWidthPx = 320 }: DiffHeaderSizes = {},
): NativeElement {
  const parts = title(target).split("/"),
    name = parts.pop()!;
  const add = rows.filter((r) => r.kind === DIFF_ROW_KIND.added).length,
    del = rows.filter((r) => r.kind === DIFF_ROW_KIND.removed).length;
  return (
    <h_flex
      h={heightPx}
      flex_none
      px={12}
      gap={8}
      items_center
      border_b={1}
      border_color={t.border}
    >
      <h_flex flex_1 min_w={0} items_center>
        <div flex_none max_w={nameMaxWidthPx} truncate font_semibold>
          {name}
        </div>
        <div ml={6} flex_1 min_w={0} truncate text_size={11} text_color={t.muted}>
          {parts.join("/")}
        </div>
      </h_flex>
      {add > 0 ? (
        <div text_size={11} text_color={t.ansi2}>
          {`+${add}`}
        </div>
      ) : null}
      {del > 0 ? (
        <div text_size={11} text_color={t.ansi1}>
          {`−${del}`}
        </div>
      ) : null}
      <div
        px={6}
        py={1}
        rounded={4}
        border_1
        border_color={t.border}
        text_size={10}
        text_color={t.muted}
      >
        {label(target)}
      </div>
      {closeButton}
    </h_flex>
  );
}

export default class Diff {
  timers: Task[] = [];
  closed = false;
  target: DiffTarget | null = null;
  rows: DiffRow[] = [];
  width = DIFF_VIEWER__MIN_WIDTH_PX;
  loadGeneration = 0;

  init(_props: unknown, cx: AsyncContext): void {
    this.closed = false;
    const value: DiffTarget | undefined = props();
    this.target = value?.root ? props() : null;
    this.rows = [];
    this.width = DIFF_VIEWER__MIN_WIDTH_PX;
    this.loadGeneration = 0;
    this.load(cx);
    this.timers.push(
      cx.timer.every(DIFF_VIEWER__RELOAD_INTERVAL_MS, (timerCx) => this.load(timerCx)),
    );
    cx.spawn(async (taskCx) => {
      while (!this.closed) {
        const command = await nextCommand();
        if (this.closed) return;
        if (command === "show") {
          const sharedTarget: unknown = shared(TARGET_SHARED_KEY);
          this.target = isPresent(sharedTarget) ? sharedTarget : this.target;
          this.load(taskCx);
        }
        taskCx.notify();
      }
    });
  }

  load(cx: AsyncContext): void {
    const t = this.target;
    if (!t) return;
    const generation = ++this.loadGeneration;
    cx.spawn(async (taskCx) => {
      try {
        const lines = await loadDiff(t, exec);
        if (this.closed || this.target !== t || this.loadGeneration !== generation) return;
        this.rows = diffRows(lines);
      } catch (e) {
        if (this.target !== t || this.loadGeneration !== generation) return;
        this.rows = diffRows([`Cannot preview this diff: ${String(e)}`]);
      }
      this.width = diffWidth(this.rows);
      taskCx.notify();
    });
  }

  dismiss(): void {
    const mine = panes().filter((p) => p.mod === MOD && p.tab === focused()?.tab);
    if (mine.length === 1) run(PANE__COMMAND_ID.close, { pane: mine[0].pane });
  }

  empty(t: DiffTheme): NativeElement {
    return (
      <div size_full p={16} text_size={12} text_color={t.muted}>
        Pick a file in Changes
      </div>
    );
  }

  closeButton(t: DiffTheme): NativeElement {
    return diffCloseButton(t, () => this.dismiss());
  }

  header(t: DiffTheme, target: DiffTarget): NativeElement {
    return diffHeader(t, target, this.rows, this.closeButton(t));
  }

  close(): void {
    this.closed = true;
    for (const timer of this.timers) timer.cancel();
    this.timers = [];
  }

  render(_cx: Context): NativeElement {
    const t = diffTheme(theme()),
      target = this.target;
    if (!target) return this.empty(t);
    return (
      <v_flex
        id={MOD}
        size_full
        min_h={0}
        overflow_hidden
        bg={t.background}
        text_color={t.foreground}
        text_size={13}
      >
        {this.header(t, target)}
        {diffBody(t, monoFont(), this.rows, this.width)}
      </v_flex>
    );
  }
}
