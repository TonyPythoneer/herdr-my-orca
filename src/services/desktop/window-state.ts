import type { AsyncContext } from "gpui-kit";
import { window as herdrWindow } from "herdr";
import {
  TAB_BAR__WINDOW_RETRY_COUNT,
  TAB_BAR__WINDOW_RETRY_MS,
} from "../../config/ui-settings/header/tab-bar.js";
import type { WindowState } from "../../components/header/types.js";

export function seedWindowState(
  cx: AsyncContext,
  current: WindowState | null | undefined,
  onSeed: (state: WindowState, cx: AsyncContext) => void,
): void {
  const seed = (seedCx: AsyncContext, tries: number): void => {
    const w = herdrWindow();
    if (w) {
      onSeed(w, seedCx);
      return;
    }
    if (tries > 0)
      seedCx.timer.after(TAB_BAR__WINDOW_RETRY_MS, (retryCx) => seed(retryCx, tries - 1));
  };
  if (!current) cx.timer.after(0, (firstCx) => seed(firstCx, TAB_BAR__WINDOW_RETRY_COUNT));
}
