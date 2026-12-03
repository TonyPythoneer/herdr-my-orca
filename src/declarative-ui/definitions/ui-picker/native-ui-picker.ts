import { View, div, type AsyncContext, type Context, type Element, type FocusHandle } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, closeOverlay, layout, notify, openOverlay, props, shared, theme } from "herdr";
import { APP_PREFIX } from "../../../config/definitions/app.js";
import { MOD__UI_PICKER_ID } from "../../../config/definitions/mod-ids.js";
import { UI_PICKER__OVERLAY_ID } from "../../../config/definitions/ui-ids/ui-picker-ids.js";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "../../../config/system-settings/keyboard.js";
import { UI_PICKER__FOCUS_DELAY_MS, UI_PICKER__SCREENSHOT_DELAY_MS, UI_PICKER__NOTICE_TIMEOUT_MS } from "../../../config/system-settings/ui-picker.js";
import * as style from "../../../config/ui-settings/ui-picker-layout.js";
import { blocks, contains, hit, locator, type Block, type Overlay, type PickerNode, type Point, type Rect } from "../../../services/desktop/ui-picker-geometry.js";
import { capturePickerScreenshot, readPickerOverlays } from "../../../services/desktop/ui-picker-host.js";
import { themeColor } from "../../extensions/theme-color.js";

type Selection = { point: Point; block?: Block; overlay?: Overlay };
const instructions = "UI Picker: click or press Space / Enter to copy; Esc to close";

export default class UiPicker extends View {
  private handle!: FocusHandle;
  private area: Rect | undefined;
  private pointer: Point | undefined;
  private selected: Selection | undefined;
  private overlays: Overlay[] = [];
  private loaded = false;
  private closed = false;

  init(_props: unknown, cx: AsyncContext): void {
    this.handle = cx.focus_handle();
    cx.timer.after(UI_PICKER__FOCUS_DELAY_MS, () => {
      if (!this.closed) this.handle.focus();
    });
  }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    const id = props()?.overlay;
    if (typeof id === "string") closeOverlay(id);
  }

  private selection(point: Point): Selection {
    const block = this.area ? hit(blocks(layout() as PickerNode, this.area), point) : undefined;
    const overlay = [...this.overlays].reverse().find((item) => !item.rect || contains(item.rect, point));
    return { point, block, overlay };
  }

  private resize(size: { width: number; height: number }, cx: Context): void {
    this.area = { x: 0, y: 0, ...size };
    if (!this.loaded && !checking()) {
      this.loaded = true;
      const area = this.area;
      cx.spawn(async (asyncCx) => {
        this.overlays = await readPickerOverlays(area);
        if (this.closed || this.selected) return;
        if (this.overlays.some((overlay) => overlay.kind === "dialog") && !props()?.onTop) {
          openOverlay({ ...style.UI_PICKER_OVERLAY, mod: MOD__UI_PICKER_ID, kind: "dialog", modal: true, props: { onTop: true } });
          this.close();
          return;
        }
        asyncCx.notify();
      });
    }
    cx.notify();
  }

  private pick(point: Point, cx: Context): void {
    if (this.selected || this.closed || checking()) return;
    const selection = this.selection(point);
    if (!selection.block && !selection.overlay) return;
    this.selected = selection;
    const text = locator(String(shared("layout") ?? APP_PREFIX), point, selection.block, selection.overlay);
    cx.notify();
    cx.timer.after(UI_PICKER__SCREENSHOT_DELAY_MS, (timerCx) => {
      if (this.closed) return;
      timerCx.spawn(async (asyncCx) => {
        const shot = await capturePickerScreenshot();
        if (this.closed) return;
        const result = shot ? `${text} | shot=${shot}` : text;
        asyncCx.write_to_clipboard(result);
        notify({ title: "UI Picker: locator copied", body: result, level: "success", timeout: UI_PICKER__NOTICE_TIMEOUT_MS });
        this.close();
      });
    });
  }

  render(_cx: Context): Element {
    const t = theme();
    const current = this.selected ?? (this.pointer ? this.selection(this.pointer) : undefined);
    const rect = current?.overlay ? current.overlay.rect : current?.block;
    const label = current?.overlay ? `${current.overlay.name} · ${current.overlay.kind}` : current?.block ? `${current.block.path.at(-1)} · ${current.block.mod ?? current.block.type ?? "unknown"}` : "";
    const accent = themeColor(this.selected ? t.done : t.accent);
    const foreground = themeColor(t.solid_foreground ?? "#ffffff");
    const root = div().id(UI_PICKER__OVERLAY_ID).accessibility_label(instructions).size_full().relative().cursor_crosshair().track_focus(this.handle)
      .on_size_change((size, cx) => this.resize(size, cx))
      .on_mouse_move((e, cx) => {
        if (!this.selected) {
          this.pointer = e.position;
          cx.notify();
        }
      })
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        this.pick(e.position, cx);
      })
      .on_key_down((e, cx) => {
        if (e.key === KEYBOARD__ESCAPE_KEY) this.close();
        else if ((e.key === "space" || e.key === KEYBOARD__ENTER_KEY) && this.pointer) this.pick(this.pointer, cx);
        else return;
        cx.stop_propagation();
      });
    if (rect) {
      root.child(div().absolute().left(rect.x).top(rect.y).w(rect.width).h(rect.height).border_2().border_color(accent).bg(themeColor(`${accent}22`)));
    }
    if (current && label) {
      const anchor = rect ?? current.point;
      root.child(div().absolute().left(anchor.x + style.UI_PICKER__LABEL_OFFSET_PX).top(Math.max(0, anchor.y + style.UI_PICKER__LABEL_OFFSET_PX)).px(style.UI_PICKER__LABEL_PADDING_X_PX).py(style.UI_PICKER__LABEL_PADDING_Y_PX).rounded(style.UI_PICKER__LABEL_RADIUS_PX).bg(accent).text_color(foreground).text_size(style.UI_PICKER__TEXT_SIZE_PX).child(rect ? label : `${label} (position unknown)`));
    }
    if (this.selected) {
      const radius = style.UI_PICKER__MARK_RADIUS_PX;
      root.child(div().absolute().left(this.selected.point.x - radius).top(this.selected.point.y - radius).size(radius * 2).rounded_full().border_2().border_color(style.UI_PICKER__MARK_COLOR));
    }
    return root.child(h_flex().absolute().top(0).left(0).right(0).h(style.UI_PICKER__BANNER_HEIGHT_PX).justify_center().items_center().bg(accent).text_color(foreground).text_size(style.UI_PICKER__TEXT_SIZE_PX).child(this.selected ? "Capturing locator…" : instructions));
  }
}
