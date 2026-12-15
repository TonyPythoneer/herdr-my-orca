import type { Color, Context, MouseMoveEvent } from "gpui-kit";

export type MenuRowItem = {
  separator: boolean;
  elementId: string;
  height: number;
  indented: boolean;
  textColor: Color;
  bg: Color | undefined;
  iconPath: string;
  iconColor: Color;
  showIcon: boolean;
  labelId: string;
  label: string;
  widths: { available: number; intrinsic: number } | undefined;
  onMeasure: (part: "available" | "intrinsic", width: number, cx: Context) => void;
  hasSubmenu: boolean;
  shortcut: string;
  muted: Color;
  onHover: (hovered: boolean, cx: Context) => void;
  onMouseMove: (event: MouseMoveEvent) => void;
  onClick: (cx: Context) => void;
};

export type ContextHeaderModel = {
  label: string;
  settled: boolean;
  where: string;
  hcId: string | null;
};

export function labelClips({
  available,
  intrinsic,
}: {
  available: number;
  intrinsic: number;
}): boolean {
  return available > 0 && intrinsic > available;
}
