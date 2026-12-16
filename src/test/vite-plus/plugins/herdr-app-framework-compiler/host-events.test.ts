import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import {
  HOST_EVENTS,
  KEY_EVENT_ELEMENTS,
  hostEvent,
} from "@/vite-plus/plugins/herdr-app-framework-compiler/contracts/host-events";

test("matches sfc.d.ts", () => {
  const source = readFileSync(new URL("../../../../types/herdr/sfc.d.ts", import.meta.url), "utf8");
  const names = [...source.matchAll(/\bon_(\w+)\?:/g)].map(([, name]) => name).sort();
  expect(names).toHaveLength(28);
  expect(HOST_EVENTS.map((event) => event.name).sort()).toEqual(names);
  expect(HOST_EVENTS).toHaveLength(28);
});

test.each([
  { name: "click has no leading argument", input: "click", expected: { name: "click" } },
  {
    name: "mouse_down takes a button",
    input: "mouse_down",
    expected: { name: "mouse_down", leading: "button" },
  },
  {
    name: "window_mouse_up takes a button",
    input: "window_mouse_up",
    expected: { name: "window_mouse_up", leading: "button" },
  },
  {
    name: "action takes an action name",
    input: "action",
    expected: { name: "action", leading: "action" },
  },
  { name: "tap is not a host event", input: "tap", expected: undefined },
])("$name", ({ input, expected }) => {
  expect(hostEvent(input)).toEqual(expected);
});

test.each([
  { name: "div accepts key events", input: "div", expected: true },
  { name: "GpuiBaseButton accepts key events", input: "GpuiBaseButton", expected: true },
  { name: "svg does not accept key events", input: "svg", expected: false },
  { name: "GpuiBasePopover does not accept key events", input: "GpuiBasePopover", expected: false },
])("$name", ({ input, expected }) => {
  expect(KEY_EVENT_ELEMENTS.has(input)).toBe(expected);
});
