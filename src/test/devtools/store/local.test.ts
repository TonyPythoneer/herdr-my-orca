import { expect, test, vi } from "vite-plus/test";

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/test/stubs/herdr")>();
  return {
    ...actual,
    appHome: () => "/tmp/herdr-local-store",
    writeTextFile: async () => null,
  };
});

vi.mock("@/devtools/observability/profile", () => ({
  BUILD_ID: "test-build",
  BUILD_PROFILE: "debug",
}));

import { createComponentTreeCollector } from "@/devtools/observability/component-tree";
import { recordConsoleError } from "@/devtools/observability/console-capture";
import { observeLifecycle } from "@/devtools/observability/recorder";
import { createLocalDevtoolsStore } from "@/devtools/store/local";
import type { DevtoolsActions } from "@/devtools/store/types";

test("local store keeps the collector and actions and exposes untracked layout outlines", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const actions: DevtoolsActions = {
    setOverride: vi.fn(),
    clearOverrides: vi.fn(),
    highlight: vi.fn(),
    clearHighlights: vi.fn(),
    refreshTargets: vi.fn(),
  };
  const store = createLocalDevtoolsStore(collector, actions);
  expect(store.collector).toBe(collector);
  expect(store.actions).toBe(actions);
  expect(store.source.untracked(() => 7)).toBe(7);
  expect(store.source.layoutOutlines).toBe(true);
});

test("local store reads console entries and suppresses recording inside untracked", () => {
  const collector = createComponentTreeCollector({ sourceFiles: [] });
  const store = createLocalDevtoolsStore(collector);
  recordConsoleError("local-store", new Error("boom"));
  expect(store.source.consoleEntries().at(-1)?.text).toContain("boom");

  const before = store.source.recording().events.length;
  store.source.untracked(() => observeLifecycle("view.init", "role--test", 1, () => undefined));
  expect(store.source.recording().events.length).toBe(before);
  observeLifecycle("view.init", "role--test", 1, () => undefined);
  expect(store.source.recording().events.length).toBe(before + 1);
});
