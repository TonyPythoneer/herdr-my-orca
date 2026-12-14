import { APP_PREFIX } from "@/settings/definitions/app";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { AsyncContext } from "@/test/stubs/gpui-kit";
import Pane from "@/app/components/terminal-panel/PaneHeader.herdr";
import AgentLogoIcon from "@/app/components/terminal-panel/AgentLogoIcon.herdr";
import type { AgentTerm } from "@/app/components/terminal-panel/pane-status";
import type { TerminalInfo } from "@/app/stores/agent/agent-group-membership";
import {
  asyncContext,
  host,
  resetHost,
  setPointer,
  clearPointer,
  type TestPane,
} from "@/test/support/pane-header-test-host";
import { isHandler, nodeOf, type RecordedNode } from "@/test/support/recording";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { View, element } = await import("@/test/support/recording");
  return {
    View,
    div: element("div", true),
    svg: element("svg", true),
    image: element("image", true),
  };
});

vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return {
    h_flex: element("h_flex", true),
    v_flex: element("v_flex", true),
    Button: { new: (id: string) => element("Button", true)().id(id) },
  };
});

vi.mock("@/test/stubs/herdr.ts", async () => {
  const { herdrMock } = await import("@/test/support/pane-header-test-host");
  return herdrMock();
});

type Handler = (...args: unknown[]) => void;
type TestTimer = {
  ms: number;
  tick: (cx: AsyncContext) => void;
  cancelled?: boolean;
  cancel(): void;
};

function nth<T>(items: T[], index = -1): T {
  const item = index < 0 ? items.at(index) : items[index];
  if (item === undefined) throw new Error("missing item");
  return item;
}

function tree(view: Pane, cx: AsyncContext): RecordedNode {
  return nodeOf(view.render(cx));
}

function argsOf(entry: unknown): unknown[] {
  return Array.isArray(entry) ? entry : [];
}

const inTabBarOf = (value: unknown): unknown =>
  typeof value === "object" && value !== null && "inTabBar" in value ? value.inTabBar : undefined;

function nodes(root: RecordedNode): RecordedNode[] {
  const children = root.c.flatMap(([method, args]) => {
    if (method === "child") return argsOf(args);
    if (method === "children") return argsOf(argsOf(args)[0]);
    return [];
  });
  return [
    root,
    ...children
      .filter((child): child is RecordedNode =>
        Boolean(child && typeof child === "object" && "c" in child),
      )
      .flatMap(nodes),
  ];
}
const has = (node: RecordedNode, method: string, value: unknown): boolean =>
  node.c.some(([key, args]) => key === method && argsOf(args)[0] === value);
function event(node: RecordedNode | undefined, method: string, button?: string): Handler {
  const call = node?.c.find(
    ([key, args]) => key === method && (button === undefined || argsOf(args)[0] === button),
  );
  if (!call) throw new Error(`${method} not found`);
  const handler = argsOf(call[1]).at(-1);
  if (!isHandler(handler)) throw new Error(`${method} has no handler`);
  return handler;
}

function setup(agentGroup: TerminalInfo[] = [], zoom?: number) {
  const pane: TestPane = { pane: "p", tab: "tab", terminal: "tty", title: "Shell", focused: true };
  const visible: TestPane[] = [pane];
  const calls: unknown[][] = [];
  const ticks: TestTimer[] = [];
  resetHost({
    settings: zoom ? { zoom } : {},
    panes: visible,
    terminals: agentGroup,
    props: { pane: "p" },
    spaces: [{ tabs: [{ id: "tab", named: true, name: "My Tab", active: true }] }],
    theme: {},
    onSetShared: (...args) => calls.push(args),
    onOpenOverlay: (spec) => calls.push(["open", spec]),
    onRun: (...args) => calls.push(args),
  });
  const cx = asyncContext({
    notify() {},
    stop_propagation() {},
    timer: {
      every(ms: number, tick: (cx: AsyncContext) => void) {
        const timer: TestTimer = {
          ms,
          tick,
          cancel() {
            this.cancelled = true;
          },
        };
        ticks.push(timer);
        return timer;
      },
    },
  });
  const view = new Pane();
  view.init({}, cx);
  return { view, visible, pane, calls, cx, ticks };
}

it("header buttons focus, open the pane menu, split and close the correct target", () => {
  const { view, visible, pane, cx, calls } = setup();
  for (const split of [false, true]) {
    if (split) visible.push({ ...pane, pane: "other" });
    const root = nodes(tree(view, cx));
    const by = (key: string, value: unknown): RecordedNode | undefined =>
      root.find((n) => has(n, key, value));
    const menu = [
      "open",
      {
        mod: `${APP_PREFIX}-context-menu`,
        kind: "popup",
        width: 240,
        props: { tab: "pane", target: { pane: "p", terminal: "tty" } },
      },
    ];
    assert.ok(by("child", "My Tab"));
    assert.ok(by("id", split ? "pane-header--close-pane-p" : "pane-header--close-tab-from-pane-p"));
    assert.ok(
      by(
        "id",
        split ? "pane-header--close-pane-title-p" : "pane-header--close-tab-from-pane-title-p",
      ),
    );
    assert.ok(by("id", "pane-header--open-pane-commands-p"));
    assert.ok(by("id", "pane-header--split-pane-right-from-title-p"));
    assert.ok(by("accessibility_label", "Open pane commands"));
    assert.ok(by("accessibility_label", "Split terminal right"));
    const targets: Array<[RecordedNode | undefined, string, string?]> = [
      [root[0], "on_mouse_down", "right"],
      [by("tooltip", "Open pane commands"), "on_click"],
      [by("id", "pane-header--open-pane-actions-button-p"), "on_click"],
      [root.find((n) => has(n, "cursor_grab", undefined)), "on_mouse_down", "right"],
    ];
    for (const [node, method, button] of targets) {
      event(node, method, button)({}, cx);
      assert.deepEqual(calls.splice(0), [["pane.focus", { pane: "p" }], menu]);
    }
    for (const close of root.filter((n) => has(n, "tooltip", split ? "Close pane" : "Close tab"))) {
      event(close, "on_click")({}, cx);
      assert.deepEqual(
        calls.pop(),
        split ? ["pane.close", { pane: "p" }] : ["tab.close", { id: "tab" }],
      );
    }
    for (const direction of ["right", "down"]) {
      event(by("id", `pane-header--split-pane-${direction}-p`), "on_click")({}, cx);
      assert.deepEqual(calls.pop(), ["pane.split", { direction, pane: "p" }]);
    }
  }
});

it("drag starts at eight pixels and releases after fifteen stationary ticks", () => {
  const { view, cx, ticks, calls } = setup();
  let at = { x: 0, y: 48 };
  setPointer(() => at);
  const handle = nodes(tree(view, cx)).find((n) => has(n, "cursor_grab", undefined));
  const press = (): void => event(handle, "on_mouse_down", "left")({ position: at }, cx);
  press();
  event(handle, "on_mouse_up", "left")({ position: at }, cx);
  assert.ok(nth(ticks).cancelled);
  press();
  const timer = nth(ticks);
  assert.equal(timer.ms, 16);
  at = { x: 7, y: 48 };
  timer.tick(cx);
  assert.equal(calls.length, 0);
  at = { x: 8, y: 48 };
  timer.tick(cx);
  assert.deepEqual(calls[0], [
    `${APP_PREFIX}-header.pane-drag`,
    { active: true, pane: "p", terminal: "tty", ...at, inTabBar: true },
  ]);
  for (let i = 0; i < 14; i++) timer.tick(cx);
  assert.equal(timer.cancelled, undefined);
  timer.tick(cx);
  assert.equal(timer.cancelled, true);
  assert.deepEqual(calls.slice(-2), [
    [`${APP_PREFIX}-header.pane-drag`, null],
    [
      `${APP_PREFIX}-header.action`,
      { kind: "unsplit-to-tab", pane: "p", terminal: "tty", dropX: 8 },
    ],
  ]);
  press();
  at = { x: 17, y: 49 };
  nth(ticks).tick(cx);
  event(handle, "on_mouse_up", "left")({ position: at }, cx);
  assert.deepEqual(calls.at(-1), [`${APP_PREFIX}-header.pane-drag`, null]);
});

it("agent group polling updates only on signature change and an abandoned popup closes", () => {
  const { view, cx, ticks, visible } = setup();
  let notices = 0;
  cx.notify = () => notices++;
  host.terminals = [{ address: "child", parent: "tty", state: "live", status: "working" }];
  nth(ticks, 0).tick(cx);
  nth(ticks, 0).tick(cx);
  assert.equal(notices, 1);
  host.props = { pane: "p", overlay: "overlay" };
  let closed: string | undefined;
  host.onCloseOverlay = (id) => {
    closed = id;
  };
  view.init({}, cx);
  visible.length = 0;
  nth(ticks).tick(cx);
  assert.equal(closed, "overlay");
});

it("agent logo icons preserve source, size, tint and full-color rendering", async () => {
  resetHost({ theme: { muted: "grey" } });
  const program = { icon: "mine.svg", tint: true };
  const cases: Array<[AgentTerm | null | undefined, string | null, string?]> = [
    [null, null],
    [{ report: { app: "codex" } }, null],
    [{ report: { app: "codex" }, program }, "svg", "mine.svg"],
    [{ report: { app: "omp" } }, "image", `mods/${APP_PREFIX}/assets/omp.svg`],
    [{ report: { app: "gemini" } }, "image", `mods/${APP_PREFIX}/assets/gemini.svg`],
    [{ report: { app: "aider" } }, "svg", `mods/${APP_PREFIX}/assets/aider.svg`],
    [{ program }, "svg", "mine.svg"],
    [{ program: { ...program, tint: false } }, "image", "mine.svg"],
  ];
  for (const [term, expected, source] of cases) {
    const logoIcon = AgentLogoIcon({ term, sizePx: 15 });
    const node = logoIcon === null ? null : nodeOf(logoIcon);
    assert.equal(node?.n ?? null, expected);
    if (node) {
      assert.deepEqual(node.a, [source]);
      assert.deepEqual(
        node.c,
        expected === "svg"
          ? [
              ["size", [15]],
              ["flex_none", []],
              ["text_color", ["grey"]],
            ]
          : [
              ["w", [15]],
              ["h", [15]],
              ["flex_none", []],
            ],
      );
    }
  }
});

const member = (
  address: string,
  status: string,
  extra: Partial<TerminalInfo> = {},
): TerminalInfo => ({ address, parent: "tty", state: "live", status, ...extra });

it("the agent group chip opens its popup and a agent group row focuses that agent, closing the popup", () => {
  const { view, cx, calls } = setup([
    member("c1", "working", { title: "build" }),
    member("c2", "blocked"),
  ]);
  const chip = nodes(tree(view, cx)).find((n) =>
    has(n, "id", "pane-header--show-pane-agent-group-p"),
  );
  event(chip, "on_click")({}, cx);
  assert.deepEqual(calls.splice(0), [
    ["open", { mod: `${APP_PREFIX}-pane-header`, kind: "popup", width: 300, props: { pane: "p" } }],
  ]);
  assert.ok(chip && has(chip, "tooltip", "Orchestration: 1 need you, 1 working"));
  host.props = { pane: "p", overlay: "ov" };
  const popup = new Pane();
  popup.init({}, cx);
  const row = nodes(tree(popup, cx)).find((n) => has(n, "id", "pane-agent-group--member-item-c1"));
  let closed: string | undefined;
  host.onCloseOverlay = (id) => {
    closed = id;
  };
  event(row, "on_click")({}, cx);
  assert.deepEqual(calls.splice(0), [["agent.focus", { terminal: "c1" }]]);
  assert.equal(closed, "ov");
  assert.ok(row && has(row, "accessibility_label", "build - working"));
});

it("a popup whose pane is gone closes itself and renders nothing", () => {
  const { cx } = setup();
  host.props = { pane: "gone", overlay: "ov" };
  let closed: string | undefined;
  host.onCloseOverlay = (id) => {
    closed = id;
  };
  const popup = new Pane();
  popup.init({}, cx);
  assert.deepEqual(tree(popup, cx).c, []);
  assert.equal(closed, "ov");
});

it("hovering the header repaints it and a plain press on the handle only cancels the poll", () => {
  const { view, cx, ticks } = setup();
  let notices = 0;
  cx.notify = () => notices++;
  const header = nodes(tree(view, cx))[0];
  event(header, "on_hover")(true, cx);
  assert.equal(view.isHovered, true);
  assert.equal(notices, 1);
  setPointer({ x: 0, y: 48 });
  const handle = nodes(tree(view, cx)).find((n) => has(n, "cursor_grab", undefined));
  event(handle, "on_mouse_down", "left")({ position: { x: 0, y: 48 } }, cx);
  const timer = nth(ticks);
  event(handle, "on_mouse_up", "left")({ position: { x: 0, y: 48 } }, cx);
  assert.equal(timer.cancelled, true);
  assert.equal(view.drag.dragStart, null);
  timer.tick(cx);
  assert.equal(view.drag.pollTimer, null);
});

it("a drag that never reaches eight pixels or loses the pointer starts nothing", () => {
  const { view, cx, ticks, calls } = setup();
  clearPointer();
  view.drag.start({ x: 0, y: 48 }, "p", "tty", cx);
  nth(ticks).tick(cx);
  assert.equal(calls.length, 0, "no window, no pointer");
  setPointer(null);
  nth(ticks).tick(cx);
  assert.equal(calls.length, 0);
  setPointer({ x: 7, y: 48 });
  nth(ticks).tick(cx);
  assert.deepEqual([view.drag.isDragging, calls.length], [false, 0]);
});

it("a drag released below the tabBar clears the broadcast without unsplitting, and zoom scales the tabBar", () => {
  const { view, cx, ticks, calls } = setup([], 2);
  let at = { x: 0, y: 120 };
  setPointer(() => at);
  view.drag.start({ x: 0, y: 120 }, "p", "tty", cx);
  at = { x: 20, y: 120 };
  nth(ticks).tick(cx);
  assert.deepEqual(calls[0], [
    `${APP_PREFIX}-header.pane-drag`,
    { active: true, pane: "p", terminal: "tty", x: 20, y: 120, inTabBar: false },
  ]);
  at = { x: 20, y: 96 };
  nth(ticks).tick(cx);
  assert.equal(inTabBarOf(calls[1][1]), true, "48 times the zoom is still inside the tabBar");
  for (let i = 0; i < 15; i++) nth(ticks).tick(cx);
  assert.deepEqual(calls.at(-2), [`${APP_PREFIX}-header.pane-drag`, null]);
  assert.deepEqual(calls.at(-1), [
    `${APP_PREFIX}-header.action`,
    { kind: "unsplit-to-tab", terminal: "tty", pane: "p", dropX: 20 },
  ]);
  view.drag.start({ x: 0, y: 200 }, "p", "tty", cx);
  view.drag.finish({ x: 0, y: 200 }, cx);
  assert.deepEqual(
    calls.at(-1),
    [`${APP_PREFIX}-header.pane-drag`, null],
    "released below the tabBar",
  );
  view.drag.finish({ x: 0, y: 0 }, cx);
  assert.deepEqual(
    calls.at(-1),
    [`${APP_PREFIX}-header.pane-drag`, null],
    "nothing was being dragged",
  );
});

it("ending a drag that never started does nothing and one that did not travel opens the menu", () => {
  const { view, cx, calls } = setup();
  clearPointer();
  view.endPaneDrag({ x: 1, y: 2 }, "p", "tty", cx);
  assert.deepEqual(calls, []);
  view.drag.start({ x: 1, y: 200 }, "p", "tty", cx);
  view.endPaneDrag({ x: 1, y: 200 }, "p", "tty", cx);
  assert.deepEqual(calls, [
    [`${APP_PREFIX}-header.pane-drag`, null],
    [
      "open",
      {
        mod: `${APP_PREFIX}-context-menu`,
        kind: "popup",
        width: 240,
        props: { tab: "pane", target: { pane: "p", terminal: "tty" } },
      },
    ],
  ]);
});

it("a popup polls its own pane and a header without a pane renders empty", () => {
  const { view, cx, visible } = setup();
  assert.deepEqual(view.me()?.pane, "p");
  visible.length = 0;
  assert.deepEqual(tree(view, cx).c, []);
});

it("a second press cancels the first poll, a poll with no drag stops itself and the plus splits right", () => {
  const { view, cx, ticks, calls } = setup();
  setPointer({ x: 0, y: 48 });
  view.drag.start({ x: 0, y: 48 }, "p", "tty", cx);
  const first = nth(ticks);
  view.drag.start({ x: 0, y: 48 }, "p", "tty", cx);
  assert.equal(first.cancelled, true);
  const second = nth(ticks);
  view.drag.dragStart = null;
  second.tick(cx);
  assert.equal(second.cancelled, true);
  assert.equal(view.drag.pollTimer, null);
  const plus = nodes(tree(view, cx)).find(
    (n) =>
      has(n, "tooltip", "Split terminal right") && !has(n, "id", "pane-header--split-pane-right-p"),
  );
  event(plus, "on_click")({}, cx);
  assert.deepEqual(calls.at(-1), ["pane.split", { direction: "right", pane: "p" }]);
});

it("a terminal without an address still counts as agentGroup, as before", () => {
  const { view, cx } = setup();
  host.terminals = [{ parent: "tty", state: "live", status: "working" }];
  view.init({}, cx);
  assert.equal(view.agentGroup.managing.length, 1);
});

it("a header without props renders empty, as before", () => {
  const { cx } = setup();
  host.props = undefined;
  const bare = new Pane();
  bare.init({}, cx);
  assert.deepEqual(tree(bare, cx).c, []);
});

it("pane props pass through unchecked, as before", () => {
  const { view } = setup();
  host.props = { pane: 5 };
  assert.equal(view.agentGroupPaneId(), 5);
});

it("zoom is coerced in the tabBar height, as before", () => {
  const { view, cx, ticks, calls } = setup();
  host.settings = { zoom: "2" };
  let at = { x: 0, y: 96 };
  setPointer(() => at);
  view.drag.start({ x: 0, y: 96 }, "p", "tty", cx);
  at = { x: 20, y: 96 };
  nth(ticks).tick(cx);
  assert.deepEqual(calls[0], [
    `${APP_PREFIX}-header.pane-drag`,
    { active: true, pane: "p", terminal: "tty", x: 20, y: 96, inTabBar: true },
  ]);
  clearPointer();
});

it("a window without a pointer read throws, as before", () => {
  const { view, cx, ticks } = setup();
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  view.drag.start({ x: 0, y: 48 }, "p", "tty", cx);
  assert.throws(() => nth(ticks).tick(cx), TypeError);
  clearPointer();
});

it("theme tokens pass through unchanged, as before", () => {
  const { cx } = setup();
  host.theme = { surface: "grey" };
  host.props = { pane: "p", overlay: "ov" };
  const popup = new Pane();
  popup.init({}, cx);
  assert.ok(has(tree(popup, cx), "bg", "grey"));
});

it("every nested header action stops propagation so the header focus handler never fires", () => {
  const { view, visible, pane, calls } = setup();
  visible.push({ ...pane, pane: "other" });
  let stopped = 0;
  const cx = asyncContext({ notify() {}, stop_propagation: () => stopped++ });
  const root = nodes(tree(view, cx));
  const ids = [
    "pane-header--close-pane-title-p",
    "pane-header--split-pane-right-from-title-p",
    "pane-header--open-pane-commands-p",
    "pane-header--open-pane-actions-button-p",
    "pane-header--split-pane-right-p",
    "pane-header--split-pane-down-p",
    "pane-header--close-pane-p",
  ];
  for (const id of ids) {
    stopped = 0;
    calls.length = 0;
    event(
      root.find((n) => has(n, "id", id)),
      "on_click",
    )({}, cx);
    assert.equal(stopped, 1, id);
    assert.equal(
      calls.some(
        (call) =>
          call[0] === "pane.focus" &&
          id !== "pane-header--open-pane-commands-p" &&
          id !== "pane-header--open-pane-actions-button-p",
      ),
      false,
      id,
    );
  }
});
