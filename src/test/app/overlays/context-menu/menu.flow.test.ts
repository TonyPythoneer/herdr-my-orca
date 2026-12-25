import { APP_PREFIX } from "@/settings/definitions/app";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  contextOf,
  flush,
  host,
  resetHost,
  plain,
  cleanse,
} from "@/test/support/context-menu-test-host";
import type { MenuProps, Row } from "@/app/services/tabs/context-menu-types";
import { itemIdentity, section } from "@/app/overlays/context-menu/context-menu";
import { CONTEXT_MENU__COMMAND_ID_PREFIX } from "@/settings/definitions/ui-ids/context-menu-ids";
import { CONTEXT_MENU__COMMAND_ID } from "@/settings/ui-settings/context-menu";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { element } = await import("@/test/support/context-menu-test-host");
  return { View: class {}, div: element("div"), svg: element("svg") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/support/context-menu-test-host");
  return {
    h_flex: element("h_flex"),
    v_flex: element("v_flex"),
    HoverCard: { new: element("HoverCard") },
  };
});
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/support/context-menu-test-host")).herdrMock(),
);
vi.mock("@/app/apis/system/clipboard.ts", async () => {
  const { host } = await import("@/test/support/context-menu-test-host");
  return { copyText: (text: unknown, cx: unknown) => host.onCopy?.(text, cx) };
});
vi.mock("@/app/apis/agents/transcript.ts", () => ({
  buildBoundedSessionTranscript: () => null,
}));

import Menu, { menuIcon } from "@/app/overlays/context-menu/Menu.herdr";
import MenuRow from "@/app/overlays/context-menu/MenuRow.herdr";
import { items } from "@/app/overlays/context-menu/context-menu-items";

function fixture(tab: string): {
  menu: Menu;
  rows: Row[];
  icons: string[];
  breaks: string[];
  events: unknown[];
} {
  const state: MenuProps = {
    tab,
    overlay: "popup",
    target: { id: "a", pane: "p", terminal: "term", linked: true, path: "/repo" },
  };
  resetHost({
    props: state,
    spaces: [{ id: "a", folder: "/repo", tabs: [{ id: "a", named: true }, { id: "b" }] }],
    panes: [{ pane: "p", tab: "a", focused: true, terminal: "term" }],
    terminals: [{ address: "term", agent: true }],
    keys: [],
    theme: {},
    onExec: async () => ({ code: 0, stdout: "" }),
    onHc: async () => ({ code: 0 }),
    onRun: (...args: unknown[]) => host.effects.push(args),
    onCloseOverlay: (id: unknown) => host.effects.push(id),
    onOpenOverlay: (spec: unknown) => host.effects.push(spec),
  });
  const rows = items(state, null);
  const menu = new Menu();
  return {
    menu,
    rows,
    icons: rows.map((row) => menuIcon(row, false)),
    breaks: rows.filter((row, index) => section(state, rows, index)).map((row) => row[0]),
    events: host.effects,
  };
}

it("context rows keep command-specific icons and separators", () => {
  const expectations: Record<string, Array<[string, string, boolean?]>> = {
    pane: [
      ["Copy", "copy.svg"],
      ["Paste", "clipboard.svg"],
      ["Split Terminal Right", "panel-right-close--context-menu.svg", true],
      ["Split Terminal Down", "panel-bottom-close.svg"],
      ["Clear Pane Title", "x--context-menu.svg"],
      ["Expand Pane", "maximize-2.svg", true],
    ],
    tab: [
      ["Move Tab to Split", "columns-2.svg"],
      ["Split terminal", "terminal-square.svg"],
      ["Pin Tab", "pin.svg", true],
    ],
    group: [
      ["New worktree", "git-branch-plus--context-menu.svg"],
      ["Open worktree", "workflow--context-menu.svg"],
      ["Copy Path", "copy.svg", true],
    ],
    space: [
      ["Checkout branch", "git-fork.svg"],
      ["Remove worktree", "unlink.svg"],
      ["Mark Unread", "bell--context-menu.svg", true],
    ],
    global: [
      ["New space", "plus--agent-flyout.svg"],
      ["Keybinds", "terminal.svg", true],
      ["Theme: graphite", "settings.svg", true],
    ],
  };
  for (const [tab, descriptions] of Object.entries(expectations)) {
    const { rows, icons, breaks } = fixture(tab);
    for (const [label, icon, separator] of descriptions) {
      assert.equal(
        icons[rows.findIndex((row) => row[0] === label)],
        `mods/${APP_PREFIX}/assets/` + icon,
        label,
      );
      if (separator) assert.ok(breaks.includes(label), label);
    }
  }
});

it("rendered action IDs are unique and map one-to-one from the prior IDs", () => {
  for (const tab of ["pane", "tab", "group", "space", "global"]) {
    const { rows } = fixture(tab);
    const target = (host.props as MenuProps).target;
    const previous = rows.map(
      ([, command, args]) =>
        `${CONTEXT_MENU__COMMAND_ID_PREFIX}${encodeURIComponent(
          `${command}${args === undefined ? "" : JSON.stringify(Object.entries(args).sort(([a], [b]) => a.localeCompare(b)))}`,
        )}`,
    );
    const current = rows.map(
      ([, command, args]) =>
        `${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(command, args, target)}`,
    );
    const forward = new Map(previous.map((id, index) => [id, current[index]]));
    const reverse = new Map(current.map((id, index) => [id, previous[index]]));
    assert.equal(new Set(previous).size, rows.length, tab);
    assert.equal(new Set(current).size, rows.length, tab);
    assert.equal(forward.size, rows.length, tab);
    assert.equal(reverse.size, rows.length, tab);
  }
});

it("copy focuses its target and bulk deletion confirms before closing the overlay", () => {
  const pane = fixture("pane");
  pane.menu.choose(pane.rows[0], contextOf({}));
  assert.deepEqual(plain(pane.events), [
    ["pane.focus", { pane: "p" }],
    ["terminal.copy", {}],
    "popup",
  ]);
  const group = fixture("space");
  group.menu.choose(
    group.rows.find((row) => row[0] === "Delete all tabs"),
    contextOf({}),
  );
  const opened = plain<{ props: { confirmClose: unknown } }>(group.events[0]);
  assert.deepEqual(plain(opened.props.confirmClose), {
    kind: "bulk",
    scope: "all",
    tabIds: ["a", "b"],
  });
  assert.equal(group.events[1], "popup");
});

it("left/up context splits swap the original target explicitly", () => {
  for (const [label, direction] of [
    ["Split Terminal Left", "right"],
    ["Split Terminal Up", "down"],
  ] as const) {
    const { menu, rows, events } = fixture("pane");
    menu.choose(
      rows.find((row) => row[0] === label),
      contextOf({}),
    );
    assert.deepEqual(plain(events), [
      ["pane.focus", { pane: "p" }],
      ["pane.split", { direction, pane: "p" }],
      ["pane.swap", { direction, pane: "p" }],
      "popup",
    ]);
  }
});

it("Select All focuses the pane and copies only a non-empty terminal buffer", async () => {
  for (const [stdout, copied] of [
    ["buffer", true],
    ["  \n", false],
  ] as const) {
    const { menu, rows, events } = fixture("pane");
    host.onHc = async () => ({ code: 0, stdout });
    host.onCopy = (text) => events.push(["copyText", text]);
    menu.choose(
      rows.find((row) => row[1] === CONTEXT_MENU__COMMAND_ID.selectAll),
      contextOf({}),
    );
    await flush();
    assert.deepEqual(plain(events[0]), ["pane.focus", { pane: "p" }]);
    assert.equal(
      events.some((event) => Array.isArray(event) && event[0] === "copyText"),
      copied,
    );
    assert.ok(events.includes("popup"));
  }
});

it("running tab close opens confirmation without closing the tab", () => {
  const { menu, rows, events } = fixture("tab");
  const index = rows.findIndex((row) => row[1] === CONTEXT_MENU__COMMAND_ID.tabClose);
  assert.notEqual(index, -1);
  Object.assign(globalThis, { window: { appearance: () => "dark" } });
  host.handlers.length = 0;
  menu.render();
  const click = host.handlers.filter(([name]) => name === "on_click")[index][1];
  host.spaces = [{ id: "a", tabs: [{ id: "a", status: "working" }] }];
  host.panes = [{ pane: "p", tab: "a", focused: true, status: "working" }];
  Object.assign(globalThis, { localStorage: { getItem: () => "false" } });
  click({}, contextOf({}));
  assert.ok(events[0], JSON.stringify(events));
  const opened = plain<{ props: { confirmClose: unknown } }>(events[0]);
  assert.deepEqual(plain(opened.props.confirmClose), {
    kind: "agent",
    tabId: "a",
    tabLabel: "Terminal",
  });
  assert.equal(
    events.some((event) => Array.isArray(event) && event[0] === "tab.close"),
    false,
  );
  assert.equal(events[1], "popup");
});

it.each([
  {
    name: "terminal tab among several",
    tabs: [{ id: "a" }, { id: "b" }],
    pane: { pane: "p", tab: "a", focused: true, terminal: "t1wb" },
    labels: [
      "Move Tab to Split",
      "Split terminal",
      "Pin Tab",
      "Copy HC Send Command",
      "Close",
      "Close Others",
      "Close Tabs to the Right",
    ],
  },
  {
    name: "only tab",
    tabs: [{ id: "a" }],
    pane: { pane: "p", tab: "a", focused: true, terminal: "t1wb" },
    labels: ["Split terminal", "Pin Tab", "Copy HC Send Command", "Close"],
  },
  {
    name: "mod pane without a terminal",
    tabs: [{ id: "a" }, { id: "b" }],
    pane: { pane: "p", tab: "a", focused: true, terminal: null },
    labels: ["Move Tab to Split", "Pin Tab", "Close", "Close Others", "Close Tabs to the Right"],
  },
])("tab menu rows follow Orca: $name", ({ tabs, pane, labels }) => {
  resetHost({ spaces: [{ id: "s", tabs }], panes: [pane] });
  const rows = items({ tab: "tab", target: { id: "a", space: "s" } }, null);
  assert.deepEqual(
    rows.map((row) => row[0]),
    labels,
  );
});

it.each([
  { sub: "move", labels: ["Right", "Left", "Down", "Up"] },
  { sub: "split", labels: ["Split terminal right", "Split terminal down"] },
])("the $sub submenu lists its own rows without the tab header", ({ sub, labels }) => {
  const { menu } = fixture("tab");
  host.props = { tab: "tab", overlay: "child", parent: "popup", sub, target: { id: "a" } };
  assert.deepEqual(
    items(host.props as MenuProps, null).map((row) => row[0]),
    labels,
  );
  Object.assign(globalThis, { window: { appearance: () => "dark" } });
  assert.equal(JSON.stringify(cleanse(menu.render())).includes("hc id:"), false);
});

it.each([
  {
    replyTerminal: undefined,
    label: "Copy HC Send Command",
    terminal: {
      status: { app: "pi" },
      foreground: { argv: ["pi", "--provider", "herdr", "--model", "kilo-auto/free"] },
    },
    expected: 'Send: herdr-core send term "<message>"\nReceiver: 󰆍pi•󰚩 herdr/kilo-auto/free',
  },
  {
    replyTerminal: "t1y9",
    label: "Copy HC Send + Reply Commands",
    terminal: {
      status: { app: "codex" },
      foreground: { argv: ["codex", "-m", "gpt-6.2-sol", "-c", "model_reasoning_effort=high"] },
    },
    expected:
      'Send: herdr-core send term "<message>"\nReply: herdr-core send t1y9 "<reply>"\nReceiver: 󰆍codex•󰚩 gpt-6.2-sol•󰉿high',
  },
  {
    replyTerminal: "term",
    label: "Copy HC Send Command",
    terminal: null,
    expected: 'Send: herdr-core send term "<message>"',
  },
  {
    replyTerminal: undefined,
    label: "Copy HC Send Command",
    terminal: { argv: ["claude", "--model", "sonnet", "--effort", "high"] },
    expected: 'Send: herdr-core send term "<message>"\nReceiver: 󰆍claude•󰚩 sonnet•󰉿high',
  },
  {
    replyTerminal: undefined,
    label: "Copy HC Send Command",
    terminal: {
      status: { app: "bun" },
      foreground: {
        argv: [
          "bun",
          "--bun",
          "/home/pi/node_modules/.bin/pi",
          "--provider",
          "herdr",
          "--model",
          "kilo-auto/free",
        ],
      },
    },
    expected: 'Send: herdr-core send term "<message>"\nReceiver: 󰆍pi•󰚩 herdr/kilo-auto/free',
  },
  {
    replyTerminal: "t1y9",
    label: "Copy HC Send + Reply Commands",
    terminal: {
      argv: ["sh", "-c", 'zsh -lic "exec deepai-code chat"'],
      foreground: { argv: ["node", "/pnpm/node_modules/deepai-code/bin/deepai-code.js", "chat"] },
    },
    expected:
      'Send: herdr-core send term "<message>"\nReply (run this command yourself when done): herdr-core send t1y9 "<reply>"\nReceiver: 󰆍deepai-code•chat',
  },
  {
    replyTerminal: "t1y9",
    label: "Copy HC Send + Reply Commands",
    terminal: {
      argv: ["zsh", "-lic", "exec deepai-code chat"],
      foreground: { argv: ["claude"] },
    },
    expected:
      'Send: herdr-core send term "<message>"\nReply: herdr-core send t1y9 "<reply>"\nReceiver: 󰆍claude',
  },
  {
    replyTerminal: undefined,
    label: "Copy HC Send Command",
    terminal: { argv: ["zsh", "-lic", "exec deepai-code chat"] },
    expected:
      'Send: herdr-core send term "<message>"\nNote: it will not reply by itself. For a reply, use "Copy HC Send + Reply Commands", or check herdr-core read term\nReceiver: 󰆍deepai-code•chat',
  },
])(
  "copies $label immediately (reply $replyTerminal)",
  ({ replyTerminal, label, terminal, expected }) => {
    const { menu } = fixture("tab");
    const props = { tab: "tab", target: { id: "a", replyTerminal } };
    host.props = props;
    Object.assign(globalThis, { window: { appearance: () => "dark" } });
    const rendered = JSON.stringify(cleanse(menu.render()));
    assert.ok(rendered.includes('"hc id: term"'));
    const rows = items(props, null);
    assert.equal(
      rows.some((row) => row[1] === CONTEXT_MENU__COMMAND_ID.copyHcSendReply),
      replyTerminal === "t1y9",
    );
    const copied: unknown[] = [];
    host.terminals = terminal ? [{ address: "term", ...terminal }] : [];
    host.onCopy = (text, cx) => copied.push({ text, cx });
    menu.choose(
      rows.find((row) => row[0] === label),
      contextOf({}),
    );
    assert.equal(copied.length, 1);
    assert.equal((copied[0] as { text: string }).text, expected);
    assert.ok((copied[0] as { cx: unknown }).cx);
    assert.deepEqual(
      copied.map((copy) => ({
        text: (copy as { text: string }).text,
        hasContext: Boolean((copy as { cx: unknown }).cx),
      })),
      [{ text: expected, hasContext: true }],
    );
  },
);

it("shows the speech bubble only while the measured label is clipped", () => {
  const { menu, rows } = fixture("tab");
  const selected = rows.find((row) => row[1] === CONTEXT_MENU__COMMAND_ID.copyHcSend);
  assert.ok(selected);
  const cx = contextOf({ notify: () => {} });
  const draw = () =>
    JSON.stringify(
      cleanse(
        MenuRow({
          item: menu.rowItem({ tab: "tab" }, [selected], 0, {
            t: { foreground: "", popover: "", selected: "", muted: "", border: "" },
            bad: "",
            zoomed: false,
          }),
        }),
      ),
    );
  assert.equal(draw().includes("HoverCard"), false);
  const [available, intrinsic] = host.handlers.filter(([name]) => name === "on_size_change");
  available[1]({ width: 200 }, cx);
  intrinsic[1]({ width: 200 }, cx);
  assert.equal(draw().includes("HoverCard"), false);
  intrinsic[1]({ width: 201 }, cx);
  const clipped = draw();
  assert.ok(clipped.includes("HoverCard"));
  assert.ok(clipped.includes(selected[0]));
  available[1]({ width: 215 }, cx);
  assert.equal(draw().includes("HoverCard"), false);
});

it("a submenu trigger opens a child popup and keeps the parent open", () => {
  const { menu, rows, events } = fixture("tab");
  Object.assign(globalThis, { window: { appearance: () => "dark" } });
  menu.choose(
    rows.find((row) => row[0] === "Split terminal"),
    contextOf({}),
  );
  const opened = plain<{ props: MenuProps }>(events[0]);
  assert.deepEqual(opened.props, {
    tab: "tab",
    target: { id: "a", pane: "p", terminal: "term", linked: true, path: "/repo" },
    sub: "split",
    parent: "popup",
    focus: true,
  });
  assert.equal(events.includes("popup"), false);
});

it("choosing a submenu row closes the child and its parent", () => {
  const { menu } = fixture("tab");
  host.props = { tab: "tab", overlay: "child", parent: "popup", sub: "move", target: { id: "a" } };
  menu.choose(items(host.props as MenuProps, null)[0], contextOf({}));
  assert.deepEqual(host.effects.slice(-2), ["popup", "child"]);
});

it("hovering a trigger opens one child beside the row, even after the child starts", () => {
  const { menu, events } = fixture("tab");
  Object.assign(globalThis, {
    window: { appearance: () => "dark", viewport_size: () => ({ width: 1200, height: 800 }) },
  });
  const parent = host.props;
  host.handlers.length = 0;
  menu.render();
  const moves = host.handlers.filter(([name]) => name === "on_mouse_move").map(([, fn]) => fn);
  const hover = moves[1];
  const move = {
    position: { x: 120, y: 60 },
    local_position: { x: 20, y: 10 },
    bounds: { width: 264 },
  };
  hover(move);
  const opened = plain<{ at: unknown; props: MenuProps }>(events[0]);
  assert.deepEqual(opened.at, { x: 368, y: 46 });
  assert.equal(opened.props.focus, false);
  host.props = { ...opened.props, overlay: "child" };
  host.shared[Object.keys(host.shared)[0]] = { id: "child", kind: "split" };
  new Menu().init({}, contextOf({ focus_handle: () => ({ focus: () => {} }) }));
  host.props = parent;
  hover(move);
  assert.equal(events.filter((e) => typeof e === "object" && !Array.isArray(e)).length, 1);
});

it.each([
  { key: "escape", closed: ["popup", "child"] },
  { key: "left", closed: ["child"] },
])("$key inside a submenu closes $closed", ({ key, closed }) => {
  const { menu } = fixture("tab");
  host.props = { tab: "tab", overlay: "child", parent: "popup", sub: "move", target: { id: "a" } };
  Object.assign(globalThis, { window: { appearance: () => "dark" } });
  host.handlers.length = 0;
  host.effects.length = 0;
  menu.render();
  host.handlers.find(([name]) => name === "on_key_down")![1](
    { key },
    contextOf({ notify: () => {} }),
  );
  assert.deepEqual(host.effects, closed);
});
