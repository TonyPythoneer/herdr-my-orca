import { expect, test, vi } from "vite-plus/test";
import {
  getConsoleEntries,
  installConsoleCapture,
  recordConsoleEntry,
  recordConsoleError,
  subscribeConsoleEntries,
} from "@/vite-plus/inject/observability/console-capture";

test("captures console calls, keeps calling the original and notifies listeners", () => {
  const original = vi.fn();
  vi.stubGlobal("console", { log: original, info: original, warn: original, error: original });
  const listener = vi.fn();
  const stop = subscribeConsoleEntries(listener);
  installConsoleCapture();
  installConsoleCapture();
  console.warn("disk", 3);
  stop();
  console.log("after");
  vi.unstubAllGlobals();

  expect(original).toHaveBeenCalledWith("disk", 3);
  expect(original).toHaveBeenCalledTimes(2);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(getConsoleEntries().slice(-2)).toMatchObject([
    { level: "warn", text: "disk 3" },
    { level: "log", text: "after" },
  ]);
});

test("records errors with their message and first stack lines and keeps 200 entries", () => {
  const error = new Error("render failed");
  error.stack = "Error: render failed\n at a\n at b\n at c\n at d";
  recordConsoleError("orca-header render", error);
  expect(getConsoleEntries().at(-1)).toMatchObject({
    level: "error",
    text: "orca-header render: render failed\nError: render failed\n at a\n at b\n at c",
  });
  for (let index = 0; index < 250; index++) recordConsoleEntry("info", [index]);
  expect(getConsoleEntries()).toHaveLength(200);
  expect(getConsoleEntries().at(-1)?.text).toBe("249");
});
