import { expect, test, vi } from "vite-plus/test";
import { BOTTOM_BAR__RIGHT_REGION } from "@/settings/layouts/bottom-bar-regions";

const RIGHT = BOTTOM_BAR__RIGHT_REGION.map((slot) => slot.id);

test.for([
  {
    name: "the source widths before any render",
    steps: [] as [string, number][],
    hidden: [] as string[],
    expected: [168],
  },
  {
    name: "a slot growing after render",
    steps: [[RIGHT[1] ?? "", 89]] as [string, number][],
    hidden: [] as string[],
    expected: [212],
  },
  {
    name: "an unchanged total sends nothing twice",
    steps: [[RIGHT[0] ?? "", BOTTOM_BAR__RIGHT_REGION[0]?.px ?? 0]] as [string, number][],
    hidden: [] as string[],
    expected: [168],
  },
  {
    name: "every slot hidden",
    steps: [] as [string, number][],
    hidden: RIGHT,
    expected: [1],
  },
  {
    name: "a non-right slot is ignored",
    steps: [["bottom-navigation", 500]] as [string, number][],
    hidden: [] as string[],
    expected: [168],
  },
])("syncRightRegion with $name", async ({ steps, hidden, expected }) => {
  vi.resetModules();
  const calls: { id: string; px: number }[] = [];
  vi.doMock("@/app/apis/native/herdr/core-routing", () => ({
    run: (_name: string, args: { id: string; px: number }) => calls.push(args),
  }));
  const { recordRightSlotWidth, syncRightRegion } =
    await import("@/app/components/footer/status-bar/footer-right-region");
  const hiddenSlots = new Set(hidden);
  for (const [slot, px] of steps) recordRightSlotWidth(slot, px);
  syncRightRegion((id) => hiddenSlots.has(id));
  expect(calls.map(({ px }) => px)).toEqual(expected);
  expect(calls.every(({ id }) => id === "right-region")).toBe(true);
});
