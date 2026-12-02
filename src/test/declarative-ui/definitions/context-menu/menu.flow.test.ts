import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  contextOf,
  flush,
  host,
  resetHost,
  plain,
} from "../../../support/context-menu-test-host.js";
import type { MenuProps, Row } from "../../../../services/tabs/context-menu-types.js";
import {
  itemIdentity,
  section,
} from "../../../../declarative-ui/definitions/context-menu/context-menu.js";
import { CONTEXT_MENU__COMMAND_ID_PREFIX } from "../../../../config/definitions/ui-ids/context-menu-ids.js";
import { CONTEXT_MENU__COMMAND_ID } from "../../../../config/ui-settings/context-menu.js";

vi.mock("gpui-kit", async () => {
  const { element } = await import("../../../support/context-menu-test-host.js");
  return { View: class {}, div: element("div"), svg: element("svg") };
});
vi.mock("gpui-base", async () => {
  const { element } = await import("../../../support/context-menu-test-host.js");
  return { h_flex: element("h_flex"), v_flex: element("v_flex") };
});
vi.mock("herdr", async () =>
  (await import("../../../support/context-menu-test-host.js")).herdrMock(),
);
vi.mock("../../../../services/desktop/clip.ts", async () => {
  const { host } = await import("../../../support/context-menu-test-host.js");
  return { copyText: (text: unknown, cx: unknown) => host.onCopy?.(text, cx) };
});
vi.mock("../../../../services/agent-handoff/transcript.ts", () => ({
  buildBoundedSessionTranscript: () => null,
}));

import Menu, {
  menuIcon,
} from "../../../../declarative-ui/definitions/context-menu/native-context-menu.js";
import { items } from "../../../../declarative-ui/definitions/context-menu/context-menu-items.js";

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
    panes: [{ pane: "p", tab: "a", focused: true }],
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
      ["Move Tab to Split Left", "arrow-left.svg"],
      ["Pin Tab", "pin.svg", true],
      ["Change Title", "pencil--context-menu.svg", true],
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
        `mods/${APP_PREFIX}-assets/` + icon,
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
