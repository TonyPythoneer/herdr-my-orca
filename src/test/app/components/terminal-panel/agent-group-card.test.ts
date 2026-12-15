import { afterEach, beforeEach, test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Element } from "@/test/stubs/gpui-kit";
import AgentGroupCard from "@/app/components/terminal-panel/AgentGroupCard.herdr";
import AgentGroupChip from "@/app/components/terminal-panel/AgentGroupChip.herdr";
import type {
  AgentGroupPalette,
  AgentGroupTheme,
} from "@/app/components/terminal-panel/agent-group-card";
import type { TerminalInfo } from "@/app/stores/agent/agent-group-membership";
import {
  agentConfigRuntime,
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };
const nodeOf = (value: Element): Rec => (value as unknown as { __node: Rec }).__node;
const callsNamed = (node: Rec, name: string): unknown[][] =>
  node.c.filter(([call]) => call === name).map(([, args]) => args);

const T = {
  surface: "#s",
  foreground: "#f",
  border: "#b",
  muted: "#m",
  blocked: "#x",
  working: "#w",
  done: "#d",
  idle: "#i",
} as unknown as AgentGroupTheme;
const PALETTE: AgentGroupPalette = {
  ghost: "#g",
  chip: "#c",
  muted: "#m",
  white: "#ffffff",
  rowHover: "#h",
};
const member = (address: string, status: string): TerminalInfo =>
  ({ address, status, title: address }) as unknown as TerminalInfo;

beforeEach(() => {
  setAgentConfigRuntime({ key: "agent-group", argv: [] });
});
afterEach(() => {
  clearAgentConfigRuntime();
});

test("the chip is a stable per-pane button that opens the card through its callback", () => {
  let opened = 0;
  const chip = nodeOf(
    AgentGroupChip({
      pane: "p1",
      agentGroup: { managing: [member("a", "working")], managedBy: null },
      t: T,
      palette: PALETTE,
      onOpen: () => (opened += 1),
    }),
  );
  assert.deepEqual(callsNamed(chip, "id"), [["pane-header--show-pane-agent-group-p1"]]);
  assert.deepEqual(callsNamed(chip, "accessibility_label"), [["Show orchestration: 1 working"]]);
  const click = agentConfigRuntime()!.handlers.find(([name]) => name === "on_click")!;
  click[1]({}, { stop_propagation() {} });
  assert.equal(opened, 1);
});

test("the card lists only non-empty sections and reports the selected member address", () => {
  const picked: string[] = [];
  const card = nodeOf(
    AgentGroupCard({
      agentGroup: { managing: [member("a", "working"), member("b", "done")], managedBy: null },
      t: T,
      palette: PALETTE,
      onSelectMember: (address) => picked.push(address),
    }),
  );
  assert.deepEqual(callsNamed(card, "id"), [["pane-agent-group--popup"]]);
  const text = JSON.stringify(card);
  assert.ok(text.includes("MANAGING"));
  assert.ok(!text.includes("MANAGED BY"));
  const clicks = agentConfigRuntime()!.handlers.filter(([name]) => name === "on_click");
  assert.equal(clicks.length, 2);
  clicks[1][1]({}, { stop_propagation() {} });
  assert.deepEqual(picked, ["b"]);
});
