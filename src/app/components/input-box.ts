import type { Color } from "gpui-kit";
import { theme } from "herdr";
import type { resolveStyles } from "@/app/runtime/styles";
import type { OInputProps } from "@/app/components/input.types";

export type InputBoxProps = Omit<OInputProps, "model">;

export type ResolvedBase = ReturnType<typeof resolveStyles>["base"];

export type BoxValues = {
  heightPx: number | undefined;
  paddingXPx: number | undefined;
  paddingYPx: number | undefined;
  radiusPx: number | undefined;
  background: Color | undefined;
  textSizePx: number | undefined;
};

function token(key: string): Color {
  return theme()[key] as Color;
}

export function resolveBox(props: InputBoxProps, resolved: ResolvedBase): BoxValues {
  return {
    heightPx: props.boxHeightPx ?? (resolved.height as number | undefined),
    paddingXPx: props.boxPaddingXPx ?? (resolved.paddingX as number | undefined),
    paddingYPx: props.boxPaddingYPx ?? (resolved.paddingY as number | undefined),
    radiusPx: props.boxRadiusPx ?? (resolved.radius as number | undefined),
    background: props.boxBackground ?? (resolved.background as Color | undefined),
    textSizePx: props.boxTextSizePx ?? (resolved.fontSize as number | undefined),
  };
}

export function borderColorOf(props: InputBoxProps): Color | undefined {
  return props.color === "error" ? token("blocked") : props.boxBorderColor;
}
