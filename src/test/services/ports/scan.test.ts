import { describe, it } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  buildPorts,
  canStopPort,
  knownSpaces,
  portsSignature,
  sections,
  type Port,
  type PortListener,
} from "../../../services/workspace/ports.ts";

describe("scan source behavior", () => {
  it("attributes a pane folder only when the pane's tab belongs to the space, including an empty tab id", () => {
    const spaces = knownSpaces(
      [{ id: "s1", name: "Alpha", folder: "/work/alpha/", tabs: [{ id: "" }, { id: "t2" }] }],
      [
        { tab: "", cwd: "/work/alpha/api/" },
        { tab: "t2", cwd: "/work/alpha/web" },
        { tab: "t9", cwd: "/work/alpha/other" },
        { tab: "t2", cwd: "" },
        { tab: null, cwd: "/work/alpha/none" },
      ],
    );
    assert.deepEqual(spaces, [
      { id: "s1", name: "Alpha", folders: ["/work/alpha", "/work/alpha/api", "/work/alpha/web"] },
    ]);
  });

  it("reads the cwd of a listener with a null pid as absent, so it stays external", () => {
    const listeners: PortListener[] = [
      { pid: null, processName: null, bindHost: "*", connectHost: "localhost", port: 5173 },
    ];
    const cwds = new Map<number, string | null>([[1, "/work/alpha"]]);
    const known = [{ id: "s1", name: "Alpha", folders: ["/work/alpha"] }];
    const ports = buildPorts(listeners, cwds, known);
    assert.equal(ports[0]?.kind, "external");
    assert.equal(ports[0]?.owner, undefined);
    assert.equal(ports[0]?.id, "localhost:5173:unknown");
  });

  it("orders workspace groups by display name and then by their first port", () => {
    const workspacePort = (number: number, spaceId: string, displayName: string): Port => ({
      bindHost: "127.0.0.1",
      connectHost: "127.0.0.1",
      pid: number,
      processName: "node",
      port: number,
      id: `127.0.0.1:${number}:${number}`,
      protocol: "unknown",
      kind: "workspace",
      owner: { spaceId, displayName },
    });
    const view = sections([
      workspacePort(4000, "b", "Beta"),
      workspacePort(3000, "a", "Alpha"),
      workspacePort(3500, "b", "Beta"),
      workspacePort(5000, "c", "Alpha"),
    ]);
    assert.deepEqual(
      view.groups.map((group) => [group.spaceId, group.ports.map((p) => p.port)]),
      [
        ["a", [3000]],
        ["c", [5000]],
        ["b", [3500, 4000]],
      ],
    );
  });
});

describe("port identity and stop guard", () => {
  const listener = (port: number, pid: number): PortListener => ({
    pid,
    processName: "node",
    bindHost: "127.0.0.1",
    connectHost: "127.0.0.1",
    port,
  });
  const known = [{ id: "s1", name: "Alpha", folders: ["/work/alpha"] }];
  const cwds = new Map([
    [1, "/work/alpha"],
    [2, "/work/alpha"],
  ]);

  it("keeps each port id when the scan order changes or ports are filtered out", () => {
    const first = buildPorts([listener(3000, 1), listener(4000, 2)], cwds, known);
    const reordered = buildPorts([listener(4000, 2), listener(3000, 1)], cwds, known);
    const filtered = buildPorts([listener(4000, 2)], cwds, known);
    const idOf = (ports: Port[], port: number) => ports.find((item) => item.port === port)?.id;
    assert.equal(idOf(first, 3000), idOf(reordered, 3000));
    assert.equal(idOf(first, 4000), idOf(filtered, 4000));
    assert.notEqual(idOf(first, 3000), idOf(first, 4000));
    assert.equal(portsSignature(first).split("|").length, 2);
  });

  it("stops only workspace ports that have a pid and are not Electron", () => {
    const [workspace] = buildPorts([listener(3000, 1)], cwds, known);
    assert.equal(canStopPort(workspace), true);
    assert.equal(canStopPort({ ...workspace, kind: "external" }), false);
    assert.equal(canStopPort({ ...workspace, pid: null }), false);
    assert.equal(canStopPort({ ...workspace, processName: "Electron" }), false);
  });
});
