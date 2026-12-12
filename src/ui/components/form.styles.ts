import { defineStyles } from "@/ui/runtime/styles";

export type FormSlot = "root" | "label" | "description" | "error";

export const formStyles = defineStyles("form", {
  slots: {
    root: {},
    label: {},
    description: {},
    error: {},
  },
});
