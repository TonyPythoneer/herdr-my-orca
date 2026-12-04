import type { NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import { settings, theme } from "herdr";
import { resizeFooterSegment } from "../../../composables/bottom-status-bar/footer-segment-slots.js";
import { FOOTER_CONTROL__HOVER_ALPHA } from "../../../config/ui-settings/bottom-footer-segments-layout.js";
import {
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_EDGE_PADDING_PX,
  BOTTOM_BAR__RIGHT_REGION,
} from "../../../config/layouts/bottom-bar-regions.js";
import { find, layoutTree } from "../../../composables/tab-bar/header-layout.js";
import { BOTTOM_STATUS_BAR__SEGMENT_FIT_ID_PREFIX } from "../../../config/definitions/ui-ids/bottom-status-bar-ids.js";
import { fadeColor, themeColor } from "../../extensions/theme-color.js";

export class FooterSegmentFit {
  private width: number | undefined;
  private readonly gap: number;
  private readonly outward: readonly string[];
  private readonly right: boolean;

  constructor(private readonly slotId: string) {
    const index = BOTTOM_BAR__RIGHT_REGION.findIndex((slot) => slot.id === slotId);
    const slot =
      BOTTOM_BAR__RIGHT_REGION[index] ?? BOTTOM_BAR__LEFT_REGION.find((s) => s.id === slotId);
    this.gap = slot?.gap ?? 0;

    this.outward = index < 0 ? [] : BOTTOM_BAR__RIGHT_REGION.slice(0, index).map((s) => s.id);
    this.right = index >= 0;
  }

  private edge(): number {
    if (!this.right) return 0;
    const tree = layoutTree();
    return this.outward.every((id) => find(tree, id)?.hidden === true)
      ? BOTTOM_BAR__RIGHT_EDGE_PADDING_PX
      : 0;
  }

  render(content: NativeElement | null): NativeElement {
    const t = theme();
    const edge = this.edge();

    const slot = h_flex()
      .size_full()
      .items_center()
      .bg(themeColor(t.surface))
      .border_t(1)
      .border_color(themeColor(t.border));
    if (!content) {
      this.resize(edge);
      return slot;
    }
    const inner = this.right ? this.gap : edge;
    const outer = this.right ? edge : this.gap;
    return slot.child(
      h_flex()
        .id(`${BOTTOM_STATUS_BAR__SEGMENT_FIT_ID_PREFIX}${this.slotId}`)
        .flex_none()
        .h_full()
        .items_center()
        .pl(inner)
        .pr(outer)

        .on_size_change(({ width }) => this.resize(width / (Number(settings()?.zoom) || 1)))
        .child(content),
    );
  }

  private resize(px: number): void {
    const width = Math.max(1, Math.ceil(px));
    if (width === this.width) return;
    this.width = width;
    resizeFooterSegment(this.slotId, width);
  }
}

export function footerControlHover(style: NativeElement): NativeElement {
  const t = theme();
  return style
    .bg(fadeColor(themeColor(t.hover), FOOTER_CONTROL__HOVER_ALPHA))
    .text_color(themeColor(t.foreground));
}
