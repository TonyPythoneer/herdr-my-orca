import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import type { Element } from "gpui-kit";
import Files from "../../../../declarative-ui/definitions/file-explorer/native-file-explorer.js";
import { recordedElement } from "../../../stubs/gpui-recording.js";

type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };
type ExecResult = { code: number; stdout?: string; stderr?: string };

vi.mock("gpui-kit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("gpui-kit")>()),
  div: () => recordedElement("div"),
}));

const theme = new Proxy({}, { get: () => "#112233" }) as never;

afterEach(() => {
  vi.unstubAllGlobals();
});

function explorer(query: string): Files {
  const context = { key: '{"cwd":"/repo","on":null,"space":"s1"}', cwd: "/repo", on: null };
  return Object.assign(new Files(), {
    context,
    root: "/repo",
    on: null,
    closed: false,
    view: "search",
    q: { value: () => query },
    include: { value: () => "" },
    exclude: { value: () => "" },
    caseSensitive: false,
    wholeWord: false,
    useRegex: true,
    hits: null,
    searchError: null,
    searching: false,
    searchGeneration: 0,
    searchTimer: null,
    collapsedSearch: new Set(),
  });
}

function text(view: Files): string | undefined {
  const status = view.treeStatus(theme);
  assert.ok(status);
  const node = Reflect.get(status as Element, "__node") as RecordedNode;
  return node.c.find(([call]) => call === "child")?.[1][0] as string | undefined;
}

function prepareHost(exec: (...args: unknown[]) => Promise<ExecResult>): void {
  vi.stubGlobal("__herdrSpaces", () => [
    { id: "s1", active: true, machine: null, folder: "/repo" },
  ]);
  vi.stubGlobal("__herdrExec", exec);
}

function runSearch(view: Files): Promise<unknown[]> {
  let fire: ((timerCx: never) => void) | undefined;
  const jobs: Promise<unknown>[] = [];
  const cx: {
    notify(): void;
    spawn(job: (taskCx: never) => unknown): void;
    timer: { after(ms: number, callback: (timerCx: never) => void): void };
  } = {
    notify() {},
    spawn(job: (taskCx: never) => unknown) {
      jobs.push(Promise.resolve(job(cx as never)));
    },
    timer: {
      after(_ms: number, callback: (timerCx: never) => void) {
        fire = callback;
      },
    },
  };
  view.rerun(cx as never);
  assert.ok(fire);
  fire(cx as never);
  return Promise.all(jobs);
}

test("search status shows an invalid regex error and a genuine no-match result", async () => {
  let result: ExecResult = { code: 2, stderr: "regex parse error" };
  prepareHost(async () => result);
  const view = explorer("[");

  await runSearch(view);
  assert.equal(text(view), "regex parse error");

  result = { code: 1, stdout: "" };
  const noMatch = explorer("absent");
  await runSearch(noMatch);
  assert.equal(text(noMatch), "No results. Try another search or adjust your filters.");
});

test("a superseded search result does not replace the current search state", async () => {
  const replies: ((result: ExecResult) => void)[] = [];
  prepareHost(() => new Promise((resolve) => replies.push(resolve)));
  const view = explorer("old");
  const first = runSearch(view);
  Object.assign(view, { q: { value: () => "current" } });
  const second = runSearch(view);

  replies[1]({ code: 1, stdout: "" });
  await second;
  replies[0]({ code: 2, stderr: "stale regex error" });
  await first;

  assert.equal(text(view), "No results. Try another search or adjust your filters.");
});
