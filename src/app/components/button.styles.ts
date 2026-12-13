import {
  DIALOG_BUTTON__HEIGHT_PX,
  DIALOG_BUTTON__PADDING_X_PX,
  DIALOG_BUTTON__RADIUS_PX,
  DIALOG_BUTTON__TEXT_SIZE_PX,
} from "@/settings/ui-settings/primitives/dialog-button-geometry";
import {
  ICON_BUTTON__RADIUS_PX,
  ICON_BUTTON__SIZE_PX,
} from "@/settings/ui-settings/primitives/icon-button-geometry";
import type { Style } from "@/app/runtime/style-properties";
import { defineStyles } from "@/app/runtime/styles";

export type ButtonSlot = "base" | "icon" | "label";

type VariantTable = {
  color: { neutral: true; primary: true; error: true };
  variant: { solid: true; outline: true; soft: true; ghost: true; link: true };
  size: { xs: true; sm: true; md: true; lg: true };
};

const iconSlot: Style = {};
const labelSlot: Style = {};

const buttonVariants = {
  color: {
    neutral: { base: { color: "muted" } },
    primary: { base: { color: "primary" } },
    error: { base: { color: "error" } },
  },
  variant: {
    solid: { base: { background: "accent", color: "accent_foreground" } },
    outline: { base: { background: "transparent", borderWidth: 1, borderColor: "border" } },
    soft: { base: { background: "surface" } },
    ghost: { base: {} },
    link: { base: {} },
  },
  size: {
    xs: { base: {} },
    sm: { base: {} },
    md: { base: {} },
    lg: { base: {} },
  },
} as const;

export const iconButtonStyles = defineStyles<"base" | "icon" | "label", VariantTable>(
  "icon-button",
  {
    slots: {
      base: {
        display: "flex",
        flex: "none",
        alignItems: "center",
        justifyContent: "center",
        size: ICON_BUTTON__SIZE_PX,
        radius: ICON_BUTTON__RADIUS_PX,
        color: "muted",
        hover: { background: "hover", color: "foreground" },
      },
      icon: iconSlot,
      label: labelSlot,
    },
    variants: buttonVariants,
    defaultVariants: { color: "neutral", variant: "ghost", size: "md" },
  },
);

export const dialogButtonStyles = defineStyles<"base" | "icon" | "label", VariantTable>(
  "dialog-button",
  {
    slots: {
      base: {
        display: "flex",
        flex: "none",
        alignItems: "center",
        justifyContent: "center",
        height: DIALOG_BUTTON__HEIGHT_PX,
        paddingX: DIALOG_BUTTON__PADDING_X_PX,
        radius: DIALOG_BUTTON__RADIUS_PX,
        fontSize: DIALOG_BUTTON__TEXT_SIZE_PX,
        color: "foreground",
      },
      icon: iconSlot,
      label: labelSlot,
    },
    variants: buttonVariants,
    defaultVariants: { color: "neutral", variant: "ghost", size: "md" },
  },
);
