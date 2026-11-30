import {
  LIST_ROW__GAP_PX,
  LIST_ROW__HEIGHT_PX,
  LIST_ROW__INNER_GAP_PX,
  LIST_ROW__PADDING_X_PX,
  LIST_ROW__RADIUS_PX,
  LIST_ROW__TEXT_SIZE_PX,
  LIST_VIEWPORT__FULL_ROWS_COUNT,
} from "../config/ui-settings/primitives/list-viewport-geometry.js";

export const ROW = {
  height: LIST_ROW__HEIGHT_PX,
  gap: LIST_ROW__GAP_PX,
  radius: LIST_ROW__RADIUS_PX,
  padX: LIST_ROW__PADDING_X_PX,
  innerGap: LIST_ROW__INNER_GAP_PX,
  text: LIST_ROW__TEXT_SIZE_PX,
};

export const FULL_ROWS = LIST_VIEWPORT__FULL_ROWS_COUNT;

export const VISIBLE_ROWS = FULL_ROWS + 0.5;

export function viewportHeight(count: number, rowHeight: number, gap = 0): number {
  if (count <= 0) return 0;
  if (count <= FULL_ROWS) return count * rowHeight + (count - 1) * gap;
  return FULL_ROWS * (rowHeight + gap) + rowHeight / 2;
}

export const scrolls = (count: number): boolean => count > FULL_ROWS;
