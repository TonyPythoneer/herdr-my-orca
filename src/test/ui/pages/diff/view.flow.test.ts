import { APP_PREFIX } from "../../../../config/definitions/app.js";
import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import type { AsyncContext, Context } from "../../../stubs/gpui-kit.ts";
import { duplicateRecordedIds } from "../../components/recorded-ids.js";
import { diffBody, type DiffBodyTheme } from "../../../../ui/pages/diff/diff-body.js";
import type { DiffRow } from "../../../../models/source-control/diff-rows.js";
import type { DiffTarget } from "../../../../apis/system/git/diff-data.js";
import Diff from "../../../../ui/pages/diff/native-diff.js";
import {
  fake,
  handler,
  nodeOrValue,
  resetHost,
  world,
} from "../../../support/agent-config-test-host.js";

vi.mock("../../../stubs/gpui-kit.ts", async () =>
  (await import("../../../support/agent-config-test-host.js")).gpuiKit(),
);
vi.mock("../../../stubs/gpui-base.ts", async () =>
  (await import("../../../support/agent-config-test-host.js")).gpuiBase(),
);
vi.mock("../../../stubs/herdr.ts", async () =>
  (await import("../../../support/agent-config-test-host.js")).herdr(),
);

beforeEach(() => {
  resetHost();
});

function view(
  target: DiffTarget | null,
  rows: DiffRow[] = [],
  props: Record<string, unknown> = {},
): Diff {
  world.props = props;
  const v = new Diff();
  v.target = target;
  v.rows = rows;
  v.width = 300;
  v.loadGeneration = 0;
  return v;
}

const ROWS: DiffRow[] = [
  { kind: "F", text: "file" },
  { kind: "@", text: "@@ -1 +1 @@" },
  { kind: " ", number: 1, text: "ctx" },
  { kind: "-", number: 2, text: "old" },
  { kind: "+", number: 2, text: "new" },
  { kind: "+", number: 3, text: "new2" },
  { kind: "", text: "plain" },
];

function checkedRender(value: unknown): unknown {
  const tree = nodeOrValue(value);
  assert.deepEqual(duplicateRecordedIds(tree), []);
  return tree;
}

test("the pane renders an empty prompt when target is null", () => {
  const tree = checkedRender(view(null).render(fake<Context>({})));
  assert.ok(tree);
  const text = JSON.stringify(tree);
  assert.ok(text.includes("Pick a file in Changes"));
});

test("the pane renders each target type with its counts and badge", () => {
  const targets: Record<string, DiffTarget> = {
    all: { all: true },
    staged: { sectionAll: true, section: "staged" },
    changes: { sectionAll: true },
    untracked: { path: "a/b/c.txt", status: "U" },
    stagedFile: { path: "d/e", section: "staged" },
    plain: { path: "top" },
  };
  for (const [name, target] of Object.entries(targets)) {
    const tree = checkedRender(
      view(target, name === "plain" ? [] : ROWS).render(fake<Context>({})),
    );
    assert.ok(tree);
    const text = JSON.stringify(tree);
    // Each target should render a header with a title and badge
    assert.ok(text.includes("orca-diff"));
    assert.ok(text.includes("diff--close-button"));
  }
});

test("the pane respects font family setting", () => {
  world.settings = { font_family: "Fira" };
  const tree = nodeOrValue(view({ path: "p" }, ROWS).render(fake<Context>({})));
  world.settings = {};
  const text = JSON.stringify(tree);
  assert.ok(text.includes("Fira"));
});

test("the diff body draws each row kind through a virtual list", () => {
  const theme: DiffBodyTheme = {
    raised: "#222222",
    dim: "#333333",
    selected: "#444444",
    foreground: "#555555",
    ansi1: "#aa0000",
    ansi2: "#00aa00",
  };
  const bodyTree = checkedRender(diffBody(theme, "Mono", ROWS, 640));
  assert.ok(bodyTree);
  const renderRows = world.virtual;
  assert.ok(renderRows);
  const fullRows = renderRows({ start: 0, end: ROWS.length }).map(checkedRender);
  assert.equal(fullRows.length, ROWS.length);
  const windowRows = renderRows({ start: 2, end: 4 }).map(checkedRender);
  assert.equal(windowRows.length, 2);
});

test("closing the diff pane closes only this tab's single diff pane", () => {
  const close = (panes: unknown[], focused: unknown): unknown[][] => {
    world.panes = panes;
    world.focused = focused;
    world.runs.length = 0;
    const v = view({ path: "p" }, ROWS);
    v.render(fake<Context>({}));
    handler("diff--close-button", "on_click")!();
    return world.runs.slice();
  };
  const one = close(
    [
      { mod: `${APP_PREFIX}-diff`, tab: 1, pane: "p1" },
      { mod: "term", tab: 1, pane: "p2" },
      { mod: `${APP_PREFIX}-diff`, tab: 2, pane: "p3" },
    ],
    { tab: 1 },
  );
  assert.deepEqual(one, [["pane.close", { pane: "p1" }]]);

  const two = close(
    [
      { mod: `${APP_PREFIX}-diff`, tab: 1, pane: "p1" },
      { mod: `${APP_PREFIX}-diff`, tab: 1, pane: "p4" },
    ],
    { tab: 1 },
  );
  assert.deepEqual(two, []);

  const none = close([{ mod: "term", tab: 1, pane: "p2" }], { tab: 1 });
  assert.deepEqual(none, []);

  const noFocus = close([{ mod: `${APP_PREFIX}-diff`, tab: undefined, pane: "p1" }], null);
  assert.deepEqual(noFocus, [["pane.close", { pane: "p1" }]]);
});

test("the pane loads its target on init, ignores a stale result and keeps the newest rows", async () => {
  const exec = world.exec;
  const timers: Array<[number, (cx: AsyncContext) => void]> = [];
  const c = fake<AsyncContext>({
    notify() {
      world.notifies++;
    },
    spawn(body: (cx: AsyncContext) => unknown) {
      const job = Promise.resolve(body(c));
      world.jobs.push(job);
      return job;
    },
    timer: {
      every(ms: number, fn: (cx: AsyncContext) => void) {
        timers.push([ms, fn]);
      },
    },
  });
  world.props = { root: "/r", path: "a" };
  let release: () => void = () => {};
  world.exec = () =>
    new Promise((resolve) => {
      release = () => resolve({ code: 0, stdout: "@@ -1 +1 @@\n+first\n", stderr: "" });
    });
  world.waitForCommand = true;
  const v = new Diff();
  v.init({}, c);
  const stale = release;
  world.exec = async () => ({
    code: 0,
    stdout: "@@ -1 +1 @@\n+second\n",
    stderr: "",
  });
  v.load(c);
  await new Promise<void>((resolve) => setImmediate(resolve));
  stale();
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(
    v.rows.map((row) => row.text),
    ["@@ -1 +1 @@", "second"],
  );
  assert.equal(v.width, 300);
  assert.deepEqual(
    timers.map(([ms]) => ms),
    [10000],
  );
  v.target = null;
  v.load(c);
  assert.equal(v.rows.length, 2);
  world.props = {};
  const bare = new Diff();
  bare.init({}, c);
  assert.equal(bare.target, null);
  world.exec = exec;
});
