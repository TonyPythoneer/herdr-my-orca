import type { NativeElement } from "gpui-kit";
import type { NativeChild } from "@/ui/runtime/jsx";

type ColumnProps = {
  gap?: number;
  grow?: boolean;
  minHeight?: number;
  scrollY?: boolean;
  children?: NativeChild;
};

export function Column({
  gap = 0,
  grow = false,
  minHeight,
  scrollY = false,
  children,
}: ColumnProps): NativeElement {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
        flex: grow ? 1 : undefined,
        minHeight,
        overflowY: scrollY ? "scroll" : undefined,
      }}
    >
      {children}
    </div>
  );
}
