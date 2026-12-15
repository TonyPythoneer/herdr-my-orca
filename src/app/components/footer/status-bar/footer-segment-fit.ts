import type { Color, NativeElement } from "gpui-kit";
import FooterSegmentFrame from "@/app/components/footer/status-bar/FooterSegmentFrame.herdr";
import { resizeFooterSegment } from "@/app/components/footer/status-bar/footer-segment-slots";
import { FOOTER_CONTROL__HOVER_ALPHA } from "@/settings/ui-settings/bottom-footer-segments-layout";
import {
  BOTTOM_BAR__FILL,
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
  private readonly index: number;
  private readonly region: readonly { id: string }[];
  readonly right: boolean;

  constructor(readonly slotId: string) {
    const rightIndex = BOTTOM_BAR__RIGHT_REGION.findIndex((slot) => slot.id === slotId);
    const leftIndex =
      rightIndex < 0 ? BOTTOM_BAR__LEFT_REGION.findIndex((slot) => slot.id === slotId) : -1;
    const slot = BOTTOM_BAR__RIGHT_REGION[rightIndex] ?? BOTTOM_BAR__LEFT_REGION[leftIndex];
    this.gap = slot?.gap ?? 0;
    this.right = rightIndex >= 0;
    this.index = this.right ? rightIndex : leftIndex;
    this.region = this.right ? BOTTOM_BAR__RIGHT_REGION : BOTTOM_BAR__LEFT_REGION;
  }

  edge(): number {
    const outward = this.index < 0 ? [] : this.region.slice(0, this.index);
    const tree = layoutTree();
    return outward.every((slot) => find(tree, slot.id)?.hidden === true)
      ? BOTTOM_BAR__RIGHT_EDGE_PADDING_PX
      : 0;
  }

  render(content: NativeElement | null): NativeElement {
    return FooterSegmentFrame({ fit: this, content });
  }

  padding(edge: number): { inner: number; outer: number } {
    if (!this.right) return { inner: edge, outer: this.gap };
    return { inner: this.atFillBoundary() ? 0 : this.gap, outer: edge };
  }

  private atFillBoundary(): boolean {
    if (this.index < 0) return false;
    const tree = layoutTree();
    if (find(tree, BOTTOM_BAR__FILL.id)?.hidden === true) return false;
    return this.region.slice(this.index + 1).every((slot) => find(tree, slot.id)?.hidden === true);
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
