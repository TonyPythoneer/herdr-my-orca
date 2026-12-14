import type { MouseButtonEvent } from "gpui-kit";
import type { CliUpdatesPopover } from "@/app/components/footer/attention/attention-popover";

export type AttentionModel =
  | { kind: "failure"; agent: string; error: string; overlay: string }
  | { kind: "popover"; popover: CliUpdatesPopover }
  | {
      kind: "pill";
      count: number;
      failures: number;
      onOpen: () => void;
      onPointer: (event: Pick<MouseButtonEvent, "bounds" | "position">) => void;
    }
  | { kind: "hidden" };
