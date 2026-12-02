import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { test, vi } from "vite-plus/test";
import { duplicateRecordedIds } from "../recorded-ids.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import type { AsyncContext } from "gpui-kit";
import {
  HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID,
  HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID,
  HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX,
  HEADER__TAB_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX,
  HEADER__TAB_ACTIVE_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX,
  HEADER__TAB_HOVER_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX,
  HEADER__CLOSE_TAB_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX,
  HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX,
  HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX,
  HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID,
  HEADER__NEW_TAB_MENU_TRIGGER_ID,
  HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID,
  HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX,
} from "../../../../config/definitions/ui-ids/header-ids.js";
import { LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "../../../../config/definitions/ui-ids/left-sidebar-ids.js";
import { RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "../../../../config/definitions/ui-ids/right-sidebar-ids.js";
import Tabs from "../../../../declarative-ui/definitions/header/native-tab-bar.js";
import { hostState, nodeOf } from "../../../support/header-test-host.js";

vi.mock("gpui-kit", async () => (await import("../../../support/header-test-host.js")).gpuiKit());
vi.mock("gpui-base", async () => (await import("../../../support/header-test-host.js")).gpuiBase());
vi.mock("herdr", async () => (await import("../../../support/header-test-host.js")).herdr());

type Step = (t: Tabs, o: Opts) => void;
type Opts = {
  window?: unknown;
  panes?: unknown[];
  terminals?: unknown[];
  settings?: Record<string, unknown>;
  props?: Record<string, unknown>;
  initProps?: Record<string, unknown>;
  spaces?: unknown[];
  layout?: unknown;
  shared?: Record<string, unknown>;
  state?: Record<string, unknown>;
  steps?: Step[];
};
type Scenario = [string, Opts];

const THEME: Record<string, string> = Object.fromEntries(
  [
    "surface",
    "background",
    "foreground",
    "muted",
    "dim",
    "popover",
    "border",
    "solid",
    "solid_foreground",
    "input",
    "raised",
    "hover",
  ].map((key, i) => [
    key,
    `#${String(i + 1).padStart(2, "0")}${String(i + 1).padStart(2, "0")}${String(i + 1).padStart(2, "0")}`,
  ]),
);
const node = (id: string, extra: Record<string, unknown> = {}) => ({ id, ...extra });
const LAYOUT = ({
  sidebar = {},
  rightSidebar = {},
  main = { active: "terminal-page" },
  status = {},
  lights,
}: {
  sidebar?: Record<string, unknown>;
  rightSidebar?: Record<string, unknown>;
  main?: Record<string, unknown>;
  status?: Record<string, unknown>;
  lights?: number[];
} = {}) => ({
  id: "root",
  traffic_lights: lights,
  children: [
    node("left-sidebar", { size: { px: 259 }, ...sidebar }),
    node("main-content", {
      size: { px: 900 },
      ...main,
      children: [node("header-tab-bar", { size: { px: 36 } })],
    }),
    node("right-sidebar", { size: { px: 350 }, ...rightSidebar }),
    node("right-sidebar-content", { active: "right-sidebar-explorer" }),
    node("bottom-bar", { size: { px: 24 }, ...status }),
  ],
});
type Tab = {
  id: string;
  name?: string;
  status?: string;
  active?: boolean;
  named?: boolean;
  settled?: boolean;
  zoomed?: boolean;
};
const tab = (id: string, extra: Record<string, unknown> = {}): Tab => ({
  id,
  name: `Tab ${id}`,
  status: "idle",
  ...extra,
});
const SPACE = (tabs: unknown[], extra: Record<string, unknown> = {}) => ({
  id: "s1",
  active: true,
  name: "work",
  folder: "/proj",
  tabs,
  ...extra,
});
const pane = (id: string, tabId: string, extra: Record<string, unknown> = {}) => ({
  pane: id,
  tab: tabId,
  terminal: `tty-${id}`,
  title: `title ${id}`,
  ...extra,
});
const MAC = { platform: "macos", titlebar: "none", fullscreen: false };
const FOUR = [
  tab("a", { status: "working", active: true }),
  tab("b", { status: "done", named: true, name: "Named" }),
  tab("c", { status: "blocked", settled: true, zoomed: true }),
  tab("d", { status: "idle" }),
];
const AGENTS = [
  pane("p1", "a", {
    app: "codex",
    program: { agent: true, name: "Codex", icon: "x/codex.svg", tint: true },
    title: "✳ Codex task",
  }),
  pane("p2", "b", { app: "omp", program: { agent: true, name: "OMP" } }),
  pane("p3", "c", { app: "gemini", program: { agent: true } }),
  pane("p4", "d", { app: "aider", program: { agent: true } }),
];
const TERMINALS = [{ address: "tty-p4", argv: ["node", "/bin/freebuff"] }];

function makeCx(log: unknown[][]): AsyncContext {
  const cx: {
    notify: () => unknown;
    spawn: () => unknown;
    focus_handle: () => { focus: () => unknown };
    timer: { every: (ms: number) => unknown; after: (ms: number) => unknown };
  } = {
    notify: () => log.push(["notify"]),
    spawn: () => log.push(["spawn"]),
    focus_handle: () => ({ focus: () => log.push(["focus"]) }),
    timer: {
      every: (ms: number) => log.push(["every", ms]),
      after: (ms: number) => log.push(["after", ms]),
    },
  };
  return Object.assign({} as AsyncContext, cx);
}

function scenario(name: string, o: Opts = {}) {
  const log: unknown[][] = [];
  const stored = new Map<string, string>();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => log.push(["storage", k, v]),
    },
  });
  hostState.panes = () => o.panes ?? [];
  hostState.terminals = () => o.terminals ?? [];
  hostState.window = () => o.window;
  hostState.settings = () => o.settings ?? {};
  hostState.props = () => o.props ?? {};
  hostState.theme = () => THEME;
  hostState.spaces = () => o.spaces ?? [SPACE(FOUR)];
  hostState.layout = () => o.layout ?? LAYOUT();
  hostState.shared = (key: string) => (o.shared ?? {})[key];
  hostState.run = (command: string, args?: unknown) => {
    log.push(["run", command, args]);
  };
  hostState.closeOverlay = (id?: string) => log.push(["closeOverlay", id]);
  hostState.openOverlay = (spec: unknown) => {
    log.push(["openOverlay", spec]);
    return "overlay-1";
  };
  hostState.setShared = (key: string, value: unknown) => log.push(["setShared", key, value]);
  hostState.writeTextFile = async () => null;
  hostState.nextCommand = () => new Promise<string>(() => {});
  const tabs = new Tabs();
  const cx = makeCx(log);
  tabs.init(o.initProps ?? {}, cx);
  Object.assign(tabs, o.state);
  const trees = [];
  for (const step of o.steps ?? [() => {}]) {
    step(tabs, o);
    trees.push(nodeOf(tabs.render(cx)));
  }
  return { name, trees, log };
}

const overflow = {
  viewportWidth: 300,
  tabWidths: new Map(FOUR.map((c) => [c.id, 144])),
};
const SCENARIOS: Scenario[] = [
  ["mac four tabs", { window: MAC, panes: AGENTS, terminals: TERMINALS }],
  ["mac fullscreen", { window: { ...MAC, fullscreen: true }, panes: AGENTS }],
  ["mac titlebar visible", { window: { platform: "macos", titlebar: "native" }, panes: AGENTS }],
  [
    "mac traffic lights",
    { window: MAC, layout: LAYOUT({ lights: [14, 30] }), panes: AGENTS, settings: { zoom: 1.25 } },
  ],
  [
    "mac traffic lights, sidebar hidden",
    { window: MAC, layout: LAYOUT({ lights: [14, 30], sidebar: { hidden: true } }) },
  ],
  ["linux", { window: { platform: "linux" }, panes: AGENTS }],
  ["windows maximized", { window: { platform: "windows", maximized: true } }],
  ["no window yet", { panes: AGENTS }],
  ["no tabs", { spaces: [SPACE([])] }],
  ["no space", { spaces: [] }],
  [
    "single zoomed tab",
    { window: MAC, spaces: [SPACE([tab("a", { active: true, zoomed: true, status: "working" })])] },
  ],
  ["single plain tab", { window: MAC, spaces: [SPACE([tab("a", { active: true })])] }],
  [
    "sidebar hidden",
    { window: MAC, layout: LAYOUT({ sidebar: { hidden: true }, rightSidebar: { hidden: true } }) },
  ],
  [
    "sidebar hidden then shown",
    {
      window: MAC,
      layout: LAYOUT({ sidebar: { hidden: true } }),
      steps: [
        () => {},
        () => {
          hostState.layout = () => LAYOUT();
        },
        () => {
          hostState.layout = () => LAYOUT({ sidebar: { hidden: true, size: { px: 300 } } });
        },
      ],
    },
  ],
  [
    "sidebar shown then hidden, linux",
    {
      window: { platform: "linux" },
      state: {},
      steps: [
        () => {},
        () => {
          hostState.layout = () => LAYOUT({ sidebar: { hidden: true } });
        },
      ],
    },
  ],
  [
    "right sidebar hidden",
    {
      window: MAC,
      layout: LAYOUT({ rightSidebar: { hidden: true } }),
      shared: { "workspace.panels": ["files", "git"] },
    },
  ],
  [
    "welcome stack",
    { window: MAC, spaces: [SPACE([])], layout: LAYOUT({ main: { active: "welcome-page" } }) },
  ],
  [
    "remembered right sidebar",
    {
      window: MAC,
      state: { rightSidebarTools: { s1: "git" } },
      layout: LAYOUT({ rightSidebar: { hidden: true } }),
      shared: { "workspace.panels": ["files", "git"] },
    },
  ],
  [
    "remembered hide",
    {
      window: MAC,
      state: { rightSidebarTools: { s1: null } },
      shared: { "workspace.panels": ["files", "git"] },
    },
  ],
  [
    "sidebar hidden, right sidebar shown",
    { window: MAC, layout: LAYOUT({ sidebar: { hidden: true } }) },
  ],
  ["narrow sidebar", { window: MAC, layout: LAYOUT({ sidebar: { size: { px: 90 } } }) }],
  [
    "right sidebar hidden, zoom 2",
    { window: MAC, layout: LAYOUT({ rightSidebar: { hidden: true } }), settings: { zoom: 2 } },
  ],
  [
    "native pinned",
    {
      window: MAC,
      props: { motion: "native", pinSidebarTerminal: true },
      state: { nativeHeaderWidth: 1000 },
    },
  ],
  [
    "native clocks",
    {
      window: MAC,
      props: { motion: "native" },
      steps: [
        (t) => {
          t.visibilityControllers.sidebar.clockPx = 77;
          t.visibilityControllers.rightSidebar.clockPx = 55;
        },
      ],
    },
  ],
  [
    "busy sidebars",
    {
      window: MAC,
      steps: [
        (t) => {
          t.visibilityControllers.sidebar.busy = true;
          t.visibilityControllers.rightSidebar.busy = true;
        },
      ],
    },
  ],
  ["main already flexible", { window: MAC, layout: LAYOUT({ main: { size: undefined } }) }],
  ["pending toggles", { window: MAC, state: { wantToggle: 3, wantRightSidebarToggle: 2 } }],
  ["overflow", { window: MAC, state: overflow, panes: AGENTS }],
  ["overflow scrolled", { window: MAC, state: { ...overflow, scrollX: 100, activeTabId: "a" } }],
  [
    "overflow scrolled to end, active last",
    {
      window: MAC,
      spaces: [SPACE(FOUR.map((c) => ({ ...c, active: c.id === "d" })))],
      state: { ...overflow, scrollX: 500 },
    },
  ],
  [
    "overflow sliding",
    { window: MAC, state: { ...overflow, scrollX: 100, animatedUntil: Number.MAX_SAFE_INTEGER } },
  ],
  ["overflow, scrolled 50", { window: MAC, state: { ...overflow, scrollX: 50 } }],
  [
    "unmeasured widths",
    { window: MAC, state: { viewportWidth: 300, tabWidths: new Map([["a", 144]]) } },
  ],
  ["hovered tab", { window: MAC, state: { hoveredTabId: "b" } }],
  ["hovered active tab", { window: MAC, state: { hoveredTabId: "a" } }],
  [
    "dragging a tab",
    { window: MAC, state: { pressedTabIndex: 0, dropTargetTabId: "c", dropTargetSide: "left" } },
  ],
  [
    "dragging a tab, right side",
    { window: MAC, state: { pressedTabIndex: 3, dropTargetTabId: "b", dropTargetSide: "right" } },
  ],
  [
    "pressed on own tab",
    { window: MAC, state: { pressedTabIndex: 0, dropTargetTabId: "a", dropTargetSide: null } },
  ],
  [
    "pane drag over the tab bar",
    {
      window: MAC,
      shared: {
        [`${APP_PREFIX}-header.pane-drag`]: {
          active: true,
          inTabBar: true,
          pane: "p1",
          terminal: "tty-p1",
        },
      },
    },
  ],
  [
    "pane drag below the tab bar",
    {
      window: MAC,
      shared: { [`${APP_PREFIX}-header.pane-drag`]: { active: true, inTabBar: false } },
    },
  ],
  [
    "mixed apps",
    {
      window: MAC,
      panes: [
        pane("p1", "a", { app: "kilo", program: { agent: true } }),
        pane("p2", "b", { program: { icon: "own.png", tint: false } }),
        pane("p3", "c", { program: { icon: "own.svg", tint: true } }),
        pane("p4", "d", { app: "freebuff", program: {} }),
      ],
    },
  ],
  [
    "terminal unofficial and cursor",
    {
      window: MAC,
      panes: [
        pane("p1", "a", { app: "cursor", program: { agent: true } }),
        pane("p2", "b", { app: "grok" }),
        pane("p3", "c", { app: "qoder" }),
        pane("p4", "d", { app: "dsh-tui", program: { name: "dsh" } }),
      ],
      terminals: TERMINALS,
    },
  ],
  [
    "pane titles instead of tab names",
    {
      window: MAC,
      spaces: [
        SPACE([
          { id: "a", status: "idle", active: true },
          { id: "b", name: "x", status: "working" },
        ]),
      ],
      panes: [
        pane("p1", "a", { program: { name: "zsh" } }),
        pane("p2", "b", { title: "", program: { name: "bash" } }),
      ],
    },
  ],
  [
    "init dialog props",
    {
      window: MAC,
      initProps: { confirmClose: { kind: "pinned" } },
      props: {
        confirmClose: { kind: "pinned", tabId: "a", tabLabel: "Tab a" },
        overlay: "ov",
      },
    },
  ],
  [
    "init drop overlay props",
    {
      props: { drop: true, overlay: "ov" },
      shared: {
        [`${APP_PREFIX}-header.drop`]: {
          tab: "a",
          zone: "left",
          tabBar: { x: 0, y: 0, width: 900, height: 600, tabBarHeight: 36 },
        },
      },
    },
  ],
];

const DIALOGS = [
  {},
  { kind: "command", tabId: "a", tabLabel: "build" },
  { kind: "agent", tabId: "a", tabLabel: "claude" },
  { kind: "pinned", tabId: "a", tabLabel: "pin" },
  { kind: "bulk", scope: "others", tabIds: ["a", "b"] },
  { kind: "bulk", scope: "right", tabIds: ["a"] },
  { kind: "bulk", scope: "left", tabIds: [], detail: "3 tabs in 2 worktrees" },
  { kind: "bulk", tabIds: undefined },
  { kind: "bulk", scope: "weird", tabIds: ["x"] },
];
for (const cfg of DIALOGS) {
  for (const again of [false, true]) {
    SCENARIOS.push([
      `dialog ${JSON.stringify(cfg)} again=${again}`,
      {
        props: { confirmClose: cfg, overlay: "ov" },
        initProps: { confirmClose: cfg },
        state: { dontAskAgain: again },
      },
    ]);
  }
}
const TAB_BAR = { x: 100, y: 50, width: 800, height: 601, tabBarHeight: 36 };
for (const zone of [null, "up", "down", "left", "right"]) {
  SCENARIOS.push([
    `drop overlay ${zone}`,
    {
      props: { drop: true, overlay: "ov" },
      initProps: { drop: true },
      shared: { [`${APP_PREFIX}-header.drop`]: { tab: "a", zone, tabBar: TAB_BAR } },
    },
  ]);
}
SCENARIOS.push([
  "drop overlay without a record",
  { props: { drop: true, overlay: "ov" }, initProps: { drop: true } },
]);
SCENARIOS.push([
  "drop overlay own zone",
  {
    props: { drop: true, overlay: "ov" },
    initProps: { drop: true },
    state: { zone: "down" },
    shared: {
      [`${APP_PREFIX}-header.drop`]: {
        tab: "a",
        zone: "down",
        tabBar: { ...TAB_BAR, tabBarHeight: 0 },
      },
    },
  },
]);
SCENARIOS.push([
  "actions are consumed",
  {
    window: MAC,
    shared: { [`${APP_PREFIX}-header.action`]: { kind: "unsplit-to-tab", pane: "p1" } },
    panes: AGENTS,
  },
]);

const GOLDEN = "70be2291acfc57fc063e921b8b1ccc76a07ea194d2525a053676d1e139bb0a8a";
const HISTORICAL_ID_PREFIXES = new Map([
  [HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX, "header--edge-fillet-"],
]);
const STICKY_COPY_ID_PREFIXES = new Map([
  [HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX, HEADER__TAB_ID_PREFIX],
  [HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX, HEADER__TAB_ACTIVE_ID_PREFIX],
  [HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX, HEADER__TAB_HOVER_ID_PREFIX],
  [HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX, HEADER__CLOSE_TAB_ID_PREFIX],
  [HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX, HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX],
]);
const HISTORICAL_ID_VALUES = new Map([
  [HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, "sidebar-toggle"],
  [HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, "panel-toggle"],
  [LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID, "header--sidebar-native-clock"],
  [RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID, "header--panel-native-clock"],
  [HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID, "header--minimize-window-button"],
  [HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID, "header--maximize-window-button"],
  [HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID, "header--close-window-button"],
]);

test("golden render and commands over the state matrix", () => {
  const realNow = Date.now;
  Date.now = () => 1_700_000_000_000;
  let text: string;
  try {
    text = SCENARIOS.map(([name, options]) => {
      const recorded = scenario(name, options);
      for (const [index, tree] of recorded.trees.entries())
        assert.deepEqual(
          duplicateRecordedIds(JSON.parse(JSON.stringify(tree))),
          [],
          `duplicate ids in ${name} render ${index}: ${duplicateRecordedIds(JSON.parse(JSON.stringify(tree))).join(", ")}`,
        );
      return JSON.stringify(
        recorded,
        (_key, value) => (value instanceof Map ? [...value] : value),
        1,
      );
    }).join("\n");
  } finally {
    Date.now = realNow;
  }
  if (process.env.GOLDEN_DUMP) {
    mkdirSync(process.env.GOLDEN_DUMP, { recursive: true });
    writeFileSync(`${process.env.GOLDEN_DUMP}/${APP_PREFIX}-header-golden.json`, text);
  }
  const previousIds = [...HISTORICAL_ID_PREFIXES.values(), ...HISTORICAL_ID_VALUES.values()];
  assert.equal(new Set(previousIds).size, previousIds.length);
  const copyMappedRender = [...STICKY_COPY_ID_PREFIXES].reduce(
    (render, [current, previous]) =>
      render.replaceAll(new RegExp(`"${current}([^"]+)"`, "g"), `"${previous}$1-dock"`),
    [
      ['"name": "welcome stack"', '"name": "landing stack"'],
      ['"name": "right sidebar hidden"', '"name": "panel hidden"'],
      ['"name": "remembered right sidebar"', '"name": "remembered panel"'],
      ['"name": "sidebar hidden, right sidebar shown"', '"name": "sidebar hidden, panel shown"'],
      ['"name": "right sidebar hidden, zoom 2"', '"name": "panel hidden, zoom 2"'],
    ].reduce((render, [current, previous]) => render.replaceAll(current, previous), text),
  );
  const previousRender = [...HISTORICAL_ID_PREFIXES]
    .reduce((render, [current, previous]) => render.replaceAll(current, previous), copyMappedRender)
    .replaceAll(
      new RegExp(`"${HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX}[^"]+"`, "g"),
      '"titlebar-collapse"',
    );
  const mappedRender = [...HISTORICAL_ID_VALUES].reduce(
    (render, [current, previous]) => render.replaceAll(`"${current}"`, `"${previous}"`),
    previousRender,
  );
  const entry = (name: string, value: string) =>
    `\\n *\\[\\n *"${name}",\\n *\\[\\n *"${value}"\\n *\\]\\n *\\],`;
  const withoutAddedIds = mappedRender.replace(
    new RegExp(
      `${entry("id", HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID)}${entry("role", "check_box")}${entry("accessibility_label", "Don't ask again for (?:pinned tabs|running terminals)")}`,
      "g",
    ),
    "",
  );
  const withRemovedIdRestored = withoutAddedIds.replace(
    new RegExp(
      `(\\n( *)\\[\\n *"on_mouse_down",\\n *\\[\\n *"left",\\n *"fn"\\n *\\]\\n *\\],)(?=\\n *\\[\\n *"relative",\\n *\\[\\]\\n *\\])`,
      "g",
    ),
    (_, item: string, indent: string) =>
      `${item}\n${indent}[\n${indent} "id",\n${indent} [\n${indent}  "${HEADER__NEW_TAB_MENU_TRIGGER_ID}"\n${indent} ]\n${indent}],`,
  );
  const hash = createHash("sha256").update(withRemovedIdRestored).digest("hex");
  assert.equal(hash, GOLDEN);
});
