import {
  DIFF__HORIZONTAL_SCROLL_AREA_ID,
  DIFF__ROWS_LIST_ID,
} from "@/config/definitions/ui-ids/diff-ids";
import { type Color, type NativeElement } from "gpui-kit";
import { Scrollbar } from "gpui-base";
import { DIFF_ROW_KIND, type DiffRow } from "@/models/source-control/diff-rows";
import {
  DIFF_VIEWER__FONT_SIZE_PX,
  DIFF_VIEWER__ROW_GAP_PX,
  DIFF_VIEWER__ROW_GUTTER_WIDTH_PX,
  DIFF_VIEWER__ROW_HEIGHT_PX,
  DIFF_VIEWER__ROW_PADDING_PX,
} from "@/config/ui-settings/diff-viewer";

export type DiffBodyTheme = {
  raised: Color;
  dim: Color;
  selected: Color;
  foreground: Color;
  ansi1: Color;
  ansi2: Color;
};

const TINT_ALPHA = "18";

function rowTint(kind: DiffRow["kind"], t: DiffBodyTheme): Color | undefined {
  if (kind === DIFF_ROW_KIND.added) return `${t.ansi2}${TINT_ALPHA}`;
  if (kind === DIFF_ROW_KIND.removed) return `${t.ansi1}${TINT_ALPHA}`;
  return undefined;
}

type NumberedRowSizes = { rowHeightPx?: number; gutterWidthPx?: number };

function numberedRow(
  { kind, number, text }: DiffRow,
  t: DiffBodyTheme,
  {
    rowHeightPx = DIFF_VIEWER__ROW_HEIGHT_PX,
    gutterWidthPx = DIFF_VIEWER__ROW_GUTTER_WIDTH_PX,
  }: NumberedRowSizes = {},
): NativeElement {
  return (
    <h_flex w_full h={rowHeightPx} flex_none gap={DIFF_VIEWER__ROW_GAP_PX} bg={rowTint(kind, t)}>
      <div w={gutterWidthPx} flex_none text_right text_color={t.dim}>
        {String(number)}
      </div>
      <div flex_1 min_w={0} truncate>
        {text}
      </div>
    </h_flex>
  );
}

function diffRow(
  row: DiffRow,
  t: DiffBodyTheme,
  { rowHeightPx = DIFF_VIEWER__ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  const { kind, text } = row;
  if (kind === DIFF_ROW_KIND.hunk)
    return (
      <div
        w_full
        px={DIFF_VIEWER__ROW_PADDING_PX}
        h={rowHeightPx}
        flex_none
        truncate
        bg={t.raised}
        text_color={t.dim}
      >
        {text}
      </div>
    );
  if (kind === DIFF_ROW_KIND.file)
    return (
      <div
        w_full
        px={DIFF_VIEWER__ROW_PADDING_PX}
        h={rowHeightPx}
        flex_none
        truncate
        font_semibold
        bg={t.selected}
        text_color={t.foreground}
      >
        {text}
      </div>
    );
  if (kind === DIFF_ROW_KIND.plain)
    return (
      <div
        w_full
        px={DIFF_VIEWER__ROW_PADDING_PX}
        h={rowHeightPx}
        flex_none
        truncate
        text_color={t.dim}
      >
        {text}
      </div>
    );
  return numberedRow(row, t);
}

export function diffBody(
  t: DiffBodyTheme,
  mono: string,
  rows: DiffRow[],
  width: number,
): NativeElement {
  return (
    <div flex_1 min_h={0} relative font_family={mono} text_size={DIFF_VIEWER__FONT_SIZE_PX}>
      <div id={DIFF__HORIZONTAL_SCROLL_AREA_ID} size_full overflow_x_scrollbar>
        <div w_full min_w={width} h_full>
          <v_virtual_list
            id={DIFF__ROWS_LIST_ID}
            item_count={rows.length}
            item_sizes={DIFF_VIEWER__ROW_HEIGHT_PX}
            get_key={(i) => String(i)}
            render={(range) => rows.slice(range.start, range.end).map((row) => diffRow(row, t))}
            size_full
          />
        </div>
      </div>
      {Scrollbar.vertical(DIFF__ROWS_LIST_ID).viewport_from_layout().absolute().inset_0()}
    </div>
  );
}
