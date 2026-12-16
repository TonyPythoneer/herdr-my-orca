export type NativeTagSpec = {
  factory: string;
  from: "gpui-kit" | "gpui-base";
  args: readonly string[];
};

const ID_ONLY = ["id"] as const;
const STATE_ONLY = ["state"] as const;
const LIST_ARGS = ["id", "item_count", "get_key", "render"] as const;

export const NATIVE_TAGS: Readonly<Record<string, NativeTagSpec>> = {
  div: { factory: "div", from: "gpui-kit", args: [] },
  svg: { factory: "svg", from: "gpui-kit", args: ["path"] },
  img: { factory: "image", from: "gpui-kit", args: ["path"] },
  list: { factory: "list", from: "gpui-kit", args: LIST_ARGS },
  uniform_list: { factory: "uniform_list", from: "gpui-kit", args: LIST_ARGS },
  h_flex: { factory: "h_flex", from: "gpui-base", args: [] },
  v_flex: { factory: "v_flex", from: "gpui-base", args: [] },
  v_virtual_list: {
    factory: "v_virtual_list",
    from: "gpui-base",
    args: ["id", "item_count", "item_sizes", "get_key", "render"],
  },
  GpuiBaseButton: { factory: "Button.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseCheckbox: { factory: "Checkbox.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseHoverCard: { factory: "HoverCard.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseLink: { factory: "Link.new", from: "gpui-base", args: ID_ONLY },
  GpuiBasePopover: { factory: "Popover.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseSwitch: { factory: "Switch.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseTab: { factory: "Tab.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseTabs: { factory: "Tabs.new", from: "gpui-base", args: ID_ONLY },
  GpuiBaseInput: { factory: "Input.new", from: "gpui-base", args: STATE_ONLY },
  GpuiBaseTextarea: { factory: "Textarea.new", from: "gpui-base", args: STATE_ONLY },
  GpuiBaseEditor: { factory: "Editor.new", from: "gpui-base", args: STATE_ONLY },
  GpuiBasePopup: { factory: "Popup.new", from: "gpui-base", args: ["id", "trigger"] },
  GpuiBaseTextView: { factory: "TextView.html", from: "gpui-base", args: ["id", "html"] },
};
