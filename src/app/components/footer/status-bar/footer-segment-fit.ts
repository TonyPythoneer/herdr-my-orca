import type { Color, NativeElement } from "gpui-kit";
import FooterSegmentFrame from "@/app/components/footer/status-bar/FooterSegmentFrame.herdr";
import { resizeFooterSegment } from "@/app/components/footer/status-bar/footer-segment-slots";
import { FOOTER_CONTROL__HOVER_ALPHA } from "@/settings/ui-settings/bottom-footer-segments-layout";
import {
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_EDGE_PADDING_PX,
  BOTTOM_BAR__RIGHT_REGION,
} from "@/settings/layouts/bottom-bar-regions";
import { find, layoutTree } from "@/app/components/header/header-layout";
import { fadeColor } from "@/app/runtime/theme-color";
import {
  recordRightSlotWidth,
  syncRightRegion,
} from "@/app/components/footer/status-bar/footer-right-region";

export class FooterSegmentFit {
  private width: number | undefined;
  private readonly gap: number;
  private readonly outward: readonly string[];
  readonly right: boolean;

  constructor(readonly slotId: string) {
    const index = BOTTOM_BAR__RIGHT_REGION.findIndex((slot) => slot.id === slotId);
    const slot =
      BOTTOM_BAR__RIGHT_REGION[index] ?? BOTTOM_BAR__LEFT_REGION.find((s) => s.id === slotId);
    this.gap = slot?.gap ?? 0;

    this.outward = index < 0 ? [] : BOTTOM_BAR__RIGHT_REGION.slice(0, index).map((s) => s.id);
    this.right = index >= 0;
  }

  edge(): number {
    if (!this.right) return 0;
    const tree = layoutTree();
    return this.outward.every((id) => find(tree, id)?.hidden === true)
      ? BOTTOM_BAR__RIGHT_EDGE_PADDING_PX
      : 0;
  }

  render(content: NativeElement | null): NativeElement {
    return FooterSegmentFrame({ fit: this, content });
  }

  padding(edge: number): { inner: number; outer: number } {
    return this.right ? { inner: this.gap, outer: edge } : { inner: edge, outer: this.gap };
  }

  resize(px: number): void {
    const width = Math.max(1, Math.ceil(px));
    if (width === this.width) return;
    this.width = width;
    resizeFooterSegment(this.slotId, width);
    if (!this.right) return;
    recordRightSlotWidth(this.slotId, width);
    syncRightRegion((id) => find(layoutTree(), id)?.hidden === true);
  }
}

export function footerControlHover(
  style: NativeElement,
  hover: Color,
  foreground: Color,
): NativeElement {
  return style.bg(fadeColor(hover, FOOTER_CONTROL__HOVER_ALPHA)).text_color(foreground);
}
