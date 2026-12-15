import type { ClickEvent, Context } from "gpui-kit";
import type { OSwitchProps } from "@/app/components/switch.types";

export type SwitchClickProps = Pick<
  OSwitchProps,
  "checked" | "disabled" | "onClick" | "onUpdateChecked" | "size"
>;

export function switchClick(
  props: SwitchClickProps,
): ((event: ClickEvent, cx: Context) => void) | undefined {
  if ((props.size ?? "md") === "md" && props.disabled) return undefined;
  return (event, cx) => {
    if (props.onClick) props.onClick(event, cx);
    else props.onUpdateChecked(!props.checked, cx);
  };
}
