import type { AsyncContext } from "gpui-kit";
import { afterEach, expect, test, vi } from "vite-plus/test";
import {
  actionsOf,
  addBridgeContext,
  bridgeAfter,
  bridgeEvery,
  fieldOf,
  highestSeq,
  jsonWriter,
  removeBridgeContext,
  timestampOf,
  watchFolderLoop,
} from "@/vite-plus/inject/devtools/devtools-bridge";

type HostFiles = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
  __herdrWatchFolder?: (path: string) => Promise<string[]>;
};

const host = globalThis as HostFiles;
const owners: object[] = [];

afterEach(() => {
  for (const owner of owners.splice(0)) removeBridgeContext(owner);
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
  delete host.__herdrWatchFolder;
});

function fakeContext() {
  const tasks: { ms: number; run(): void; cancelled: boolean }[] = [];
  const cx = {
    timer: {
      after(ms: number, handler: (cx: AsyncContext) => void) {
        const task = { ms, run: () => handler(cx), cancelled: false };
        tasks.push(task);
        return {
          cancel() {
            task.cancelled = true;
          },
          is_done: () => false,
        };
      },
    },
  } as unknown as AsyncContext;
  const owner = {};
  return {
    cx,
    tasks,
    attach() {
      owners.push(owner);
      addBridgeContext(owner, cx);
    },
    detach() {
      removeBridgeContext(owner);
    },
    fire() {
      for (const task of tasks.splice(0)) if (!task.cancelled) task.run();
    },
  };
}

test.for([
  { name: "fieldOf reads a present key", actual: () => fieldOf({ a: 1 }, "a"), expected: 1 },
  {
    name: "fieldOf ignores non-objects",
    actual: () => fieldOf("a", "length"),
    expected: undefined,
  },
  { name: "timestampOf reads at", actual: () => timestampOf({ at: 42 }), expected: 42 },
  { name: "timestampOf defaults to 0", actual: () => timestampOf({ at: "soon" }), expected: 0 },
  {
    name: "actionsOf keeps only well-formed actions",
    actual: () =>
      actionsOf([
        { seq: 1, name: "highlight", args: [] },
        { seq: "2", name: "highlight", args: [] },
        { seq: 3, name: "clearHighlights" },
      ]),
    expected: [{ seq: 1, name: "highlight", args: [] }],
  },
  { name: "actionsOf ignores non-arrays", actual: () => actionsOf({ seq: 1 }), expected: [] },
  {
    name: "highestSeq finds the largest seq",
    actual: () =>
      highestSeq([
        { seq: 4, name: "a", args: [] },
        { seq: 9, name: "b", args: [] },
      ]),
    expected: 9,
  },
  { name: "highestSeq of nothing is 0", actual: () => highestSeq([]), expected: 0 },
])("$name", ({ actual, expected }) => {
  expect(actual()).toEqual(expected);
});

test("bridgeAfter waits for a live view context before scheduling", () => {
  const run = vi.fn();
  const context = fakeContext();
  bridgeAfter(300, run);
  expect(context.tasks).toEqual([]);
  context.attach();
  expect(context.tasks.map((task) => task.ms)).toEqual([300]);
  context.fire();
  expect(run).toHaveBeenCalledTimes(1);
});

test("bridgeAfter moves a pending task to another view when its view closes", () => {
  const run = vi.fn();
  const first = fakeContext();
  const second = fakeContext();
  first.attach();
  second.attach();
  bridgeAfter(300, run);
  expect(first.tasks).toHaveLength(1);
  first.detach();
  first.fire();
  expect(run).not.toHaveBeenCalled();
  expect(second.tasks.map((task) => task.ms)).toEqual([300]);
  second.fire();
  expect(run).toHaveBeenCalledTimes(1);
});

test("a cancelled bridgeAfter task never runs, even after its view moves", () => {
  const run = vi.fn();
  const first = fakeContext();
  const second = fakeContext();
  first.attach();
  second.attach();
  bridgeAfter(300, run).cancel();
  first.detach();
  first.fire();
  second.fire();
  expect(run).not.toHaveBeenCalled();
  expect(second.tasks).toEqual([]);
});

test("bridgeEvery repeats until cancelled", () => {
  const run = vi.fn();
  const context = fakeContext();
  context.attach();
  const task = bridgeEvery(1000, run);
  context.fire();
  context.fire();
  expect(run).toHaveBeenCalledTimes(2);
  task.cancel();
  context.fire();
  expect(run).toHaveBeenCalledTimes(2);
});

test("jsonWriter passes the last written text as the expected file content", async () => {
  const writes: Array<[string, string | null | undefined]> = [];
  host.__herdrReadTextFile = async () => "old\n";
  host.__herdrWriteTextFile = async (_path, text, expected) => {
    writes.push([text, expected]);
    return null;
  };
  const write = jsonWriter("/bridge/main.json");
  await write(() => ({ at: 1 }));
  await write(() => ({ at: 2 }));
  expect(writes).toEqual([
    ['{"at":1}\n', "old\n"],
    ['{"at":2}\n', '{"at":1}\n'],
  ]);
});

test("jsonWriter re-reads the file after a rejected write", async () => {
  const writes: Array<[string, string | null | undefined]> = [];
  let onDisk = "theirs\n";
  host.__herdrReadTextFile = async () => onDisk;
  host.__herdrWriteTextFile = async (_path, text, expected) => {
    writes.push([text, expected]);
    if (expected !== onDisk) throw new Error("stale");
    onDisk = text;
    return null;
  };
  const write = jsonWriter("/bridge/actions.json");
  await write(() => [1]);
  onDisk = "changed\n";
  await expect(write(() => [2])).rejects.toThrow("stale");
  await write(() => [3]);
  expect(writes.map(([, expected]) => expected)).toEqual(["theirs\n", "[1]\n", "changed\n"]);
  expect(onDisk).toBe("[3]\n");
});

test("watchFolderLoop reacts to each change until cancelled", async () => {
  const resolvers: Array<(paths: string[]) => void> = [];
  host.__herdrWatchFolder = () => new Promise((resolve) => resolvers.push(resolve));
  const onChange = vi.fn(async () => undefined);
  const watch = watchFolderLoop("/bridge", onChange);
  await vi.waitFor(() => expect(resolvers).toHaveLength(1));
  resolvers[0]?.(["/bridge/tree.json"]);
  await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  watch.cancel();
  resolvers[1]?.(["/bridge/tree.json"]);
  await Promise.resolve();
  expect(onChange).toHaveBeenCalledTimes(1);
});
