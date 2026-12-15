import type { MouseButtonEvent } from "gpui-kit";
import type { AppUpdatePopover } from "@/app/components/footer/attention/attention-popover";

export type AttentionModel =
  | { kind: "popover"; popover: AppUpdatePopover }
  | {
      kind: "pill";
      count: number;
      onOpen: () => void;
      onPointer: (event: Pick<MouseButtonEvent, "bounds" | "position">) => void;
    }
  | { kind: "hidden" };
