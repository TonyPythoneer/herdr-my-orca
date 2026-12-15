export type HostEvent = { name: string; leading?: "button" | "action" };

export const HOST_EVENTS: readonly HostEvent[] = [
  { name: "click" },
  { name: "mouse_down", leading: "button" },
  { name: "mouse_up", leading: "button" },
  { name: "mouse_down_out" },
  { name: "mouse_move" },
  { name: "hover" },
  { name: "window_mouse_up", leading: "button" },
  { name: "window_mouse_move" },
  { name: "scroll_wheel" },
  { name: "pinch" },
  { name: "key_down" },
  { name: "key_up" },
  { name: "modifiers_changed" },
  { name: "action", leading: "action" },
  { name: "size_change" },
  { name: "resize" },
  { name: "drop" },
  { name: "change" },
  { name: "step" },
  { name: "open_change" },
  { name: "confirm" },
  { name: "dismiss" },
  { name: "item_click" },
  { name: "item_secondary_click" },
  { name: "link_click" },
  { name: "selection_change" },
  { name: "token_click" },
  { name: "token_hover" },
];

export const KEY_EVENT_ELEMENTS: ReadonlySet<string> = new Set([
  "div",
  "h_flex",
  "v_flex",
  "GpuiBaseButton",
  "GpuiBaseLink",
  "GpuiBaseCheckbox",
  "GpuiBaseSwitch",
  "Radio",
  "Toggle",
  "GpuiBaseTabs",
  "GpuiBaseTab",
]);

export function hostEvent(name: string): HostEvent | undefined {
  return HOST_EVENTS.find((event) => event.name === name);
}
