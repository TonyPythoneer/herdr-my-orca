import { AGENT_STATUS_ORDER } from "../../../../src/config/definitions/agent-status.js";
import { describe, it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  agentGroupMembershipOf,
  agentGroupMembers,
  agentGroupSections,
  agentGroupSignature,
  paneAddressOf,
  paneIsGone,
  type TerminalInfo,
} from "../../../../src/composables/agent-group/agent-group-membership.js";

const term = (
  address: string,
  status: string | null,
  extra: Partial<TerminalInfo> = {},
): TerminalInfo => ({
  address,
  status,
  state: "live",
  report: { app: "omp" },
  program: { name: "omp" },
  ...extra,
});

const all: TerminalInfo[] = [
  term("t1", "idle"),
  term("t2", "working", { parent: "t1" }),
  term("t3", "blocked", { parent: "t1" }),
  term("t4", null, { parent: "t1" }),
  term("t5", "working", { parent: "t1", state: "finished" }),
  term("t9", "done"),
  term("w1", "working", { parent: "w0" }),
  term("w0", "idle"),
];

it("agentGroupMembershipOf collects live children with a status, and nothing else", () => {
  const agentGroup = agentGroupMembershipOf(all, "t1");
  assert.deepEqual(
    agentGroup.managing.map((t) => t.address),
    ["t2", "t3"],
  );
  assert.equal(agentGroup.managedBy, null);
});

it("agentGroupMembershipOf names the parent when the pane's own terminal is a child", () => {
  const agentGroup = agentGroupMembershipOf(all, "w1");
  assert.deepEqual(agentGroup.managing, []);
  assert.equal(agentGroup.managedBy?.address, "w0");
});

it("agentGroupMembershipOf with no terminal address is empty", () => {
  assert.deepEqual(agentGroupMembershipOf(all, null), { managing: [], managedBy: null });
});

it("agentGroupMembers dedupes and puts managing first", () => {
  const agentGroup = agentGroupMembershipOf(all, "t1");
  assert.deepEqual(
    agentGroupMembers(agentGroup).map((t) => t.address),
    ["t2", "t3"],
  );
  const worker = agentGroupMembershipOf(all, "w1");
  assert.deepEqual(
    agentGroupMembers(worker).map((t) => t.address),
    ["w0"],
  );
});

it("agentGroupSections follows AGENT_STATUS_ORDER and drops empty groups", () => {
  const agentGroup = agentGroupMembershipOf(all, "t1");
  assert.deepEqual(
    agentGroupSections(agentGroup).map((g) => g.status),
    ["blocked", "working"],
  );
  assert.equal(AGENT_STATUS_ORDER.join(","), "blocked,working,done,idle");
});

it("agentGroupSignature changes when a member's status changes", () => {
  const before = agentGroupSignature(agentGroupMembershipOf(all, "t1"));
  const after = agentGroupSignature(
    agentGroupMembershipOf(
      all.map((t) => (t.address === "t2" ? term("t2", "done", { parent: "t1" }) : t)),
      "t1",
    ),
  );
  assert.notEqual(before, after);
});

describe("pane resolution", () => {
  const paneList = [{ pane: "p", tab: "t", terminal: "tty" }] as never;
  const spaceList = (active: boolean) => [{ tabs: [{ id: "t", active }] }] as never;

  it("paneAddressOf returns the terminal or null", () => {
    assert.equal(paneAddressOf(paneList, "p"), "tty");
    assert.equal(paneAddressOf(paneList, "missing"), null);
    assert.equal(paneAddressOf(paneList, undefined), null);
  });

  it("paneIsGone is true for a missing pane, or one whose tab is not shown", () => {
    assert.equal(paneIsGone(paneList, spaceList(true), "p"), false);
    assert.equal(paneIsGone(paneList, spaceList(false), "p"), true);
    assert.equal(paneIsGone(paneList, [], "p"), true);
    assert.equal(paneIsGone(paneList, spaceList(true), "missing"), true);
  });
});
