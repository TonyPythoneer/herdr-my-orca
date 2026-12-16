import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, beforeEach, it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { ScrollHandle } from "@/test/stubs/gpui-base";
import {
  nodeOf,
  nodeOrValue,
  resetHost,
  type RecordedNode,
} from "@/test/support/agent-config-test-host";
import {
  AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX,
  AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX,
} from "@/settings/definitions/ui-ids/agent-settings-ids";
import {
  agentListOwner,
  agentSettingsOpen,
  leftSidebarAgentList,
} from "@/app/components/left-sidebar/agent-list-host";
import AgentListItem from "@/app/components/left-sidebar/AgentListItem.herdr";
import type { AgentListOwner, AgentListTheme } from "@/app/components/left-sidebar/agent-list-view";
import type { AgentListRow } from "@/app/components/left-sidebar/agent-list";

vi.mock("@/test/stubs/gpui-base.ts", async (importOriginal) => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    ...(await importOriginal<typeof import("@/test/stubs/gpui-base")>()),
    ScrollHandle: { new: () => ({}) },
    Link: { new: (id: string) => recordedElement("Link", id) },
  };
});

type TestGlobal = typeof globalThis & {
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrLayout?: () => unknown;
};

const host = globalThis as TestGlobal;

const t: AgentListTheme = {
  accent: "#accent",
  blocked: "#blocked",
  border: "#border",
  dim: "#dim",
  done: "#done",
  foreground: "#foreground",
  hover: "#hover",
  muted: "#muted",
  raised: "#raised",
  ring: "#ring",
  surface: "#surface",
};

const inventory: { agents: AgentListRow[]; unofficial: AgentListRow[] } = {
  agents: [
    { key: "codex", name: "Codex", installed: false },
    { key: "claude", name: "Claude", installed: true, enabled: true },
  ],
  unofficial: [
    {
      key: "freebuff",
      name: "FreeBuff CLI",
      icon: `mods/${APP_PREFIX}/assets/freebuff--tab-dropdown.svg`,
      installed: true,
      enabled: false,
    },
  ],
};

const agentList = (over: Partial<AgentListOwner> = {}): AgentListOwner => ({
  hoveredAgentId: null,
  agentListSelection: "global",
  litellmEnabled: false,
  officialAgentListScroll: ScrollHandle.new(),
  unofficialAgentListScroll: ScrollHandle.new(),
  providerAgentListScroll: ScrollHandle.new(),
  selectAgentList: () => {},
  toggleEnabled: () => {},
  ...over,
});

const findById = (node: RecordedNode, id: string): RecordedNode | undefined => {
  if (node.c.some(([name, args]) => name === "id" && args[0] === id)) return node;
  for (const [, args] of node.c) {
    for (const arg of args) {
      const child = nodeOrValue(arg);
      if (typeof child !== "object" || child === null || !("c" in child)) continue;
      const found = findById(child as RecordedNode, id);
      if (found) return found;
    }
  }
  return undefined;
};

const draw = (values: Record<string, unknown>) => {
  host.__herdrShared = (key) => values[key];
  return JSON.stringify(nodeOf(leftSidebarAgentList({ agentList: agentListOwner() })));
};

beforeEach(() => {
  resetHost();
});

afterEach(() => {
  delete host.__herdrShared;
  delete host.__herdrSetShared;
  delete host.__herdrLayout;
});

it("the agent settings sidebar replaces Projects only while the agent settings page is the active main page", () => {
  const tree = (active: string | undefined) => ({
    children: [{ id: "left-sidebar" }, { id: "main-content", active }],
  });
  host.__herdrLayout = () => tree("agent-settings-page");
  assert.equal(agentSettingsOpen(), true);
  for (const other of ["terminal-page", "model-providers-page", "tasks-page", undefined]) {
    host.__herdrLayout = () => tree(other);
    assert.equal(agentSettingsOpen(), false, String(other));
  }
});

it("Projects stay in the regular sidebar frame while Search is fading", () => {
  const nav = { id: "left-sidebar-navigation", hidden: false };
  host.__herdrLayout = () => ({
    children: [nav, { id: "main-content", active: "agent-settings-page" }],
  });
  assert.equal(agentSettingsOpen(), false);
  nav.hidden = true;
  assert.equal(agentSettingsOpen(), true);
});

it("rows: Global first, installed agents before missing ones, a switch on installed rows and an install on missing ones", () => {
  const out = draw({ "agent-manager.inventory": inventory });
  const order = ["global", "claude", "codex", "freebuff"].map((key) =>
    out.indexOf(
      key === "global" ? "agent-settings--select-global" : `agent-settings--select-agent-${key}`,
    ),
  );
  assert.ok(
    order.every((at) => at > 0),
    "every row is drawn",
  );
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  assert.ok(
    out.includes("agent-settings--agent-enable-switch-claude") &&
      out.includes("agent-settings--agent-enable-switch-freebuff"),
  );
  assert.ok(
    out.includes("agent-settings--sidebar-install-agent-codex") &&
      !out.includes("agent-settings--agent-enable-switch-codex"),
  );
  assert.ok(out.includes("Official") && out.includes("Unofficial"));
});

it("until the agent settings has published, the agent list shows Global alone", () => {
  const out = draw({});
  assert.ok(out.includes("agent-settings--select-global"));
  assert.ok(!out.includes("agent-settings--select-agent-claude"));
});

it("the logo button and indicator keep their transitions across hover and selection", () => {
  const row = inventory.agents[1];
  for (const over of [{}, { hoveredAgentId: row.key }, { agentListSelection: row.key }]) {
    const root = nodeOf(AgentListItem({ owner: agentList(over), row }));
    const highlight = findById(root, `${AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX}${row.key}`);
    const bar = findById(root, `${AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX}${row.key}`);
    assert.ok(highlight?.c.some(([name, args]) => name === "transition" && args[0] === "opacity"));
    assert.ok(bar?.c.some(([name, args]) => name === "transition" && args[0] === "height"));
  }
});

it("Global uses robot and gear, and FreeBuff keeps its brand icon", () => {
  const render = (row: AgentListRow, selected = row.key) =>
    JSON.stringify(
      nodeOf(AgentListItem({ owner: agentList({ agentListSelection: selected }), row })),
    );
  const global = render({ key: "global" });
  assert.ok(global.includes(`mods/${APP_PREFIX}/assets/bot.svg`));
  assert.ok(global.includes(`mods/${APP_PREFIX}/assets/settings.svg`));
  assert.ok(global.includes("Global Agent Settings"));
  const [freebuff] = inventory.unofficial;
  assert.ok(render(freebuff).includes(freebuff.icon ?? ""));
  assert.ok(
    render({ ...freebuff, installed: false }).includes(
      "agent-settings--sidebar-install-agent-freebuff",
    ),
  );
  assert.ok(
    !render({ ...freebuff, installed: undefined }).includes(
      "agent-settings--sidebar-install-agent-freebuff",
    ),
  );
});

it("the agent list owner reads the manager's shared values and sends one-shot requests", () => {
  const values: Record<string, unknown> = {
    "agent-manager.litellm-enabled": true,
    "agent-manager.selected": { key: "claude" },
  };
  const sent: [string, unknown][] = [];
  host.__herdrShared = (key) => values[key];
  host.__herdrSetShared = (key, value) => {
    sent.push([key, value]);
  };
  const owner = agentListOwner();
  assert.equal(owner.litellmEnabled, true);
  assert.equal(owner.agentListSelection, "claude");
  assert.equal(owner.hoveredAgentId, null);
  assert.equal(owner.providerAgentListOpen, true);
  values["agent-manager.selected"] = undefined;
  assert.equal(owner.agentListSelection, "global");
  values["agent-manager.litellm-enabled"] = "yes";
  assert.equal(owner.litellmEnabled, false);
  owner.selectAgentList("codex");
  owner.toggleEnabled({ key: "claude" });
  assert.deepEqual(sent, [
    ["agent-manager.open-agent", { key: "codex" }],
    ["agent-manager.toggle-agent", { key: "claude" }],
  ]);
});
