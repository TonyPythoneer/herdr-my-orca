import type { NativeElement } from "gpui-kit";
import type { NativeChild } from "@/ui/runtime/jsx";

type RowProps = {
  gap?: number;
  justify?: "end";
  align?: "center";
  children?: NativeChild;
};

export function Row({ gap = 0, justify, align, children }: RowProps): NativeElement {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        gap,
        justifyContent: justify === "end" ? "flex-end" : undefined,
        alignItems: align === "center" ? "center" : undefined,
      }}
    >
      {children}
    </div>
  );
}
