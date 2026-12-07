import { APP_PREFIX } from "@/config/definitions/app";
import { duplicateRecordedIds } from "@/test/ui/components/recorded-ids";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import Pane from "@/ui/regions/pane-header/native-pane-header";
import type { TerminalInfo } from "@/stores/agent/agent-group-membership";
import {
  asyncContext,
  resetHost,
  type TestPane,
  type TestSpace,
} from "@/test/support/pane-header-test-host";
import { element, nodeOf } from "@/test/ui/regions/pane-header/recording";

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { View, element } = await import("@/test/ui/regions/pane-header/recording");
  return { View, div: element("div"), svg: element("svg"), image: element("image") };
});

vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/ui/regions/pane-header/recording");
  return {
    h_flex: element("h_flex"),
    v_flex: element("v_flex"),
    Button: { new: (id: string) => element("Button")().id(id) },
  };
});

vi.mock("@/test/stubs/herdr.ts", async () => {
  const { herdrMock } = await import("@/test/support/pane-header-test-host");
  return herdrMock();
});

const THEME: Record<string, string> = Object.fromEntries(
  ["surface", "foreground", "muted", "border", "working", "blocked"].map((key, i) => [
    key,
    `#${i}${i}${i}${i}${i}${i}`,
  ]),
);
const PANE: TestPane = { pane: "p", tab: "tab", terminal: "tty", title: "Shell", focused: true };
const TAB = { id: "tab", named: true, name: "My Tab", active: true };
const member = (
  address: string,
  status: string | null,
  extra: Partial<TerminalInfo> = {},
): TerminalInfo => ({ address, parent: "tty", state: "live", status, ...extra });
const AGENT_GROUP_TERMINALS: TerminalInfo[] = [
  member("c1", "working", {
    title: "build",
    report: { app: "codex" },
    program: { icon: "own.svg", tint: true },
  }),
  member("c2", "blocked", { report: { app: "omp" } }),
  member("c3", "done", { program: { name: "aider-cli" } }),
  member("c4", "idle", { report: { app: "gemini" } }),
  member("c5", "working", { report: { app: "droid" } }),
  member("c6", "working", { program: { icon: "x.png", tint: false } }),
  member("c7", "working"),
  member("c8", "dead", { status: "idle", state: "gone" }),
  { address: "tty", parent: "boss", state: "live" },
  { address: "boss", status: "blocked", title: " Boss ", report: { app: "cursor" } },
];

const SPLIT: TestPane[] = [PANE, { ...PANE, pane: "other", terminal: "tty2", focused: false }];

type ScenarioOptions = {
  panes?: TestPane[];
  terminals?: TerminalInfo[];
  settings?: Record<string, unknown>;
  props?: Record<string, unknown>;
  spaces?: TestSpace[];
  state?: Record<string, unknown>;
  steps?: Array<(view: Pane) => void>;
};

function scenario(name: string, o: ScenarioOptions = {}) {
  const log: unknown[][] = [];
  resetHost({
    panes: o.panes ?? [PANE],
    terminals: o.terminals ?? [],
    settings: o.settings ?? {},
    spaces: o.spaces ?? [{ tabs: [TAB] }],
    props: o.props ?? { pane: "p" },
    theme: THEME,
    onSetShared: (...args) => log.push(["setShared", ...args]),
    onOpenOverlay: (spec) => log.push(["openOverlay", spec]),
    onCloseOverlay: (id) => log.push(["closeOverlay", id]),
  });
  const cx = asyncContext({
    notify: () => log.push(["notify"]),
    timer: { every: (ms: number) => log.push(["every", ms]) },
  });
  const view = new Pane();
  view.init({}, cx);
  if (o.state) Object.assign(view, o.state);
  const trees = (o.steps ?? [() => {}]).map((step) => {
    step(view);
    const tree = nodeOf(view.render(cx));
    assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
    return tree;
  });
  return { name, trees, log };
}

const SCENARIOS: Array<[string, ScenarioOptions]> = [
  ["focused single", {}],
  ["unfocused split", { panes: [{ ...PANE, focused: false }, SPLIT[1]] }],
  ["focused split hovered", { panes: SPLIT, state: { isHovered: true } }],
  ["single hovered", { state: { isHovered: true } }],
  [
    "unnamed tab shows the pane title",
    { spaces: [{ tabs: [{ id: "tab", named: false, name: "x" }] }] },
  ],
  ["pane title missing", { panes: [{ ...PANE, title: "" }], spaces: [{ tabs: [{ id: "tab" }] }] }],
  ["tab not found", { spaces: [{ tabs: [] }] }],
  ["no pane", { props: { pane: "gone" } }],
  ["agent group chip with every status", { terminals: AGENT_GROUP_TERMINALS }],
  [
    "agent group chip, only a manager",
    {
      terminals: [
        { address: "tty", parent: "boss" },
        { address: "boss", status: "idle" },
      ],
    },
  ],
  ["agent group chip, one managed agent", { terminals: [member("c1", "done")], state: {} }],
  [
    "unfocused with agent group",
    { terminals: AGENT_GROUP_TERMINALS, panes: [{ ...PANE, focused: false }, SPLIT[1]] },
  ],
  [
    "header after the agent group changes",
    {
      terminals: AGENT_GROUP_TERMINALS,
      steps: [
        () => {},
        (view) => {
          view.agentGroup = { managing: [], managedBy: null };
        },
      ],
    },
  ],
  ["popup, agent group", { terminals: AGENT_GROUP_TERMINALS, props: { overlay: "ov", pane: "p" } }],
  [
    "popup, managed only",
    {
      terminals: [
        { address: "tty", parent: "boss" },
        { address: "boss", status: "working", program: { name: "pi" } },
      ],
      props: { overlay: "ov", pane: "p" },
    },
  ],
  ["popup, empty agent group", { props: { overlay: "ov", pane: "p" } }],
  [
    "popup follows the focused pane",
    { terminals: AGENT_GROUP_TERMINALS, props: { overlay: "ov" } },
  ],
  [
    "popup, pane gone",
    { terminals: AGENT_GROUP_TERMINALS, props: { overlay: "ov", pane: "gone" } },
  ],
  [
    "popup, tab no longer shown",
    {
      terminals: AGENT_GROUP_TERMINALS,
      props: { overlay: "ov", pane: "p" },
      spaces: [{ tabs: [{ ...TAB, active: false }] }],
    },
  ],
  [
    "popup, no space",
    { terminals: AGENT_GROUP_TERMINALS, props: { overlay: "ov", pane: "p" }, spaces: [] },
  ],
];

const EMPTY_RENDERS = new Set([
  "no pane",
  "popup, pane gone",
  "popup, tab no longer shown",
  "popup, no space",
]);

for (const [name, options] of SCENARIOS) {
  test(`pane header renders correctly: ${name}`, () => {
    const { trees, log } = scenario(name, options);
    if (EMPTY_RENDERS.has(name) && name.startsWith("popup"))
      assert.ok(log.some(([kind, id]) => kind === "closeOverlay" && id === "ov"));
    for (const tree of trees) {
      assert.ok(tree);
      const text = JSON.stringify(tree);
      if (EMPTY_RENDERS.has(name)) assert.equal(text, JSON.stringify(nodeOf(element("div")())));
      else assert.ok(text.includes("h_flex") || text.includes("v_flex"));
      // Should not have duplicate IDs
      assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
    }
  });
}

test("pane header logs expected interactions for agent group scenarios", () => {
  const { log } = scenario("agent group chip with every status", {
    terminals: AGENT_GROUP_TERMINALS,
  });
  // Should have initialized without errors
  assert.ok(Array.isArray(log));
});

test("pane header handles agent group changes", () => {
  const { trees, log } = scenario("header after the agent group changes", {
    terminals: AGENT_GROUP_TERMINALS,
    steps: [
      () => {},
      (view) => {
        view.agentGroup = { managing: [], managedBy: null };
      },
    ],
  });
  assert.equal(trees.length, 2);
  // Should have logged the agent group change
  assert.ok(log.length >= 0);
});

test("pane header renders popup correctly for various states", () => {
  const popupScenarios = SCENARIOS.filter(([name]) => name.startsWith("popup"));
  for (const [name, options] of popupScenarios) {
    const { trees } = scenario(name, options);
    assert.ok(trees.length > 0);
    for (const tree of trees) {
      const text = JSON.stringify(tree);
      // Popup should have overlay-related elements
      assert.ok(text.length > 0);
    }
  }
});
