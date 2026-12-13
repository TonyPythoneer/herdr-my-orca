import { defineStyles } from "@/app/runtime/styles";

export type InputSlot = "root" | "base" | "leading" | "trailing";

export const inputStyles = defineStyles("input", {
  slots: {
    root: {},
    base: {},
    leading: {},
    trailing: {},
  },
});
