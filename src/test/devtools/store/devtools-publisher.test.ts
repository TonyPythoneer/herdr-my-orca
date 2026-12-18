import { expect, test, vi } from "vite-plus/test";
import type { ComponentTreeSnapshot } from "@/devtools/observability/component-tree";
import { createLocalDevtoolsStore } from "@/devtools/store/local";
import { applyAction } from "@/devtools/store/devtools-publisher";

function fixture(picking: boolean) {
  const snapshot: ComponentTreeSnapshot = {
    revision: 1,
    views: [],
    droppedViews: 0,
    picker: { enabled: picking, candidates: [], droppedCandidates: 0 },
  };
  const collector = {
    snapshot: () => snapshot,
    subscribe: () => () => undefined,
    setPicking: vi.fn(),
    setRecording: vi.fn(),
  };
  const actions = {
    setOverride: vi.fn(),
    clearOverrides: vi.fn(),
    highlight: vi.fn(),
    clearHighlights: vi.fn(),
    refreshTargets: vi.fn(),
    outlineLayout: vi.fn(),
  };
  return { collector, actions, store: createLocalDevtoolsStore(collector, actions) };
}

const reference = { runtimeInstanceId: 3, renderId: 4, nodeId: 5 };

test.for([
  {
    name: "closed stops the publisher",
    action: "closed",
    args: [],
    picking: false,
    keep: false,
    calls: {},
  },
  {
    name: "setPicking turns picking on and re-renders",
    action: "setPicking",
    args: [true],
    picking: false,
    keep: true,
    calls: { setPicking: [[true]], refreshTargets: [[]] },
  },
  {
    name: "setPicking to the current state does nothing",
    action: "setPicking",
    args: [false],
    picking: false,
    keep: true,
    calls: {},
  },
  {
    name: "setRecording is forwarded",
    action: "setRecording",
    args: [true],
    picking: false,
    keep: true,
    calls: { setRecording: [[true]] },
  },
  {
    name: "highlight resolves its reference",
    action: "highlight",
    args: [reference],
    picking: false,
    keep: true,
    calls: { highlight: [[reference]] },
  },
  {
    name: "a malformed highlight is ignored",
    action: "highlight",
    args: [{ nodeId: 5 }],
    picking: false,
    keep: true,
    calls: {},
  },
  {
    name: "a known inspector action is forwarded with its arguments",
    action: "outlineLayout",
    args: ["body"],
    picking: false,
    keep: true,
    calls: { outlineLayout: [["body"]] },
  },
  {
    name: "an unknown action is ignored",
    action: "launchMissiles",
    args: [],
    picking: false,
    keep: true,
    calls: {},
  },
])("$name", ({ action, args, picking, keep, calls }) => {
  const { collector, actions, store } = fixture(picking);
  expect(applyAction(store, { seq: 1, name: action, args })).toBe(keep);
  const spies = {
    ...actions,
    setPicking: collector.setPicking,
    setRecording: collector.setRecording,
  };
  const observed = Object.fromEntries(
    Object.entries(spies)
      .filter(([, spy]) => spy.mock.calls.length > 0)
      .map(([name, spy]) => [name, spy.mock.calls]),
  );
  expect(observed).toEqual(calls);
});
