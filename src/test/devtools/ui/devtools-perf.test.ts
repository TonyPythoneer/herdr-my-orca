import { expect, test } from "vite-plus/test";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";
import type {
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComponentTreeView,
} from "@/devtools/observability/component-tree";
import { getObservationRecording } from "@/devtools/observability/recorder";
import {
  buildDevtoolsModel,
  createDevtoolsModel,
  DevtoolsRows,
  expandableTreeKeys,
} from "@/devtools/ui/devtools-model";
import { aotLayoutTree } from "@/devtools/ui/layout-tree";
import { aotFixture } from "@/test/support/aot-tree-fixture";
import { previewFields } from "@/devtools/store/value-preview";

const SOURCE = "src/app/Perf.tsx#L1:C1";
const layout: LayoutConfigNode = {
  id: "root",
  type: "column",
  children: [
    { id: "header-slot", type: "block", content: { mod: "orca", props: { role: "orca-header" } } },
  ],
};

function wideView(roleId: string, runtimeInstanceId: number, count: number): ComponentTreeView {
  const nodes: ComponentTreeNode[] = [];
  const childIds: number[] = [];
  for (let nodeId = 2; nodeId <= count + 1; nodeId++) {
    childIds.push(nodeId);
    nodes.push({
      nodeId,
      kind: "div",
      sourceId: SOURCE,
      semanticId: `${roleId}-${nodeId}`,
      childIds: [],
      coverage: "observed",
      bounds: { x: nodeId % 800, y: nodeId % 600, width: 40, height: 20 },
    } as ComponentTreeNode);
  }
  nodes.unshift({
    nodeId: 1,
    kind: "div",
    sourceId: SOURCE,
    childIds,
    coverage: "observed",
    bounds: { x: 0, y: 0, width: 1200, height: 900 },
  } as ComponentTreeNode);
  return {
    roleId,
    runtimeInstanceId,
    renderId: 1,
    rootId: 1,
    nodes,
    jsxCallsites: childIds.map((nodeId, index) => ({
      instanceId: index + 1,
      nodeId,
      kind: "component" as const,
      sourceId: SOURCE,
      name: `Wide${nodeId}`,
    })),
    droppedNodes: 0,
    droppedAttachments: 0,
    droppedJsxCallsites: 0,
  } as ComponentTreeView;
}

function bigState() {
  const big = JSON.stringify(
    Array.from({ length: 3000 }, (_, index) => ({
      id: index,
      name: `item-${index}`,
      tags: ["a", "b"],
    })),
    null,
    2,
  );
  return Array.from({ length: 71 }, (_, index) => ({
    key: `workspace.store${index}`,
    value: { value: index < 2 ? big.slice(0, 4000) : `{"count":${index}}` },
    parsed: true,
    ...(index < 2 ? { full: big } : {}),
    group: "Workspace",
    source: "defineState registry",
    registered: true,
    summary: index < 2 ? "Array[3000]" : "Object",
  }));
}

function snapshot(): ComponentTreeSnapshot {
  return {
    revision: 1,
    droppedViews: 0,
    picker: {
      enabled: true,
      candidates: Array.from({ length: 32 }, (_, index) => ({
        reference: { runtimeInstanceId: 11, renderId: 1, nodeId: index + 2 },
        pinned: false,
      })),
      droppedCandidates: 0,
    },
    views: [
      wideView("orca-header", 11, 160),
      wideView("orca-body", 12, 160),
      wideView("orca-footer", 13, 80),
    ],
  } as unknown as ComponentTreeSnapshot;
}

function recording() {
  const base = getObservationRecording();
  const events = Array.from({ length: 512 }, (_, index) => ({
    sequence: index + 1,
    kind: "component.render",
    durationMs: 1,
    outcome: "ok",
    target: { kind: "view", runtimeInstanceId: 11 },
  }));
  return { ...base, events } as typeof base;
}

function input(mode: "components" | "builders" | "state" | "events") {
  return {
    snapshot: snapshot(),
    recording: recording(),
    mode,
    query: "",
    console: Array.from({ length: 200 }, (_, index) => ({
      sequence: index,
      level: "log" as const,
      text: `line ${index}`,
    })),
    state: bigState(),
    stateWrites: Array.from({ length: 200 }, (_, index) => ({
      key: `workspace.store${index % 71}`,
      sequence: index + 1,
      timestampMs: 1700000000000 + index,
      cause: "set",
      callers: "Perf",
      sourceId: SOURCE,
      changes: [],
    })),
    aot: aotFixture(layout, { [SOURCE]: "Perf" }),
    layout,
  };
}

function medianMs(run: () => void, rounds = 15): number {
  const samples: number[] = [];
  for (let round = 0; round < rounds; round++) {
    const start = performance.now();
    run();
    samples.push(performance.now() - start);
  }
  samples.sort((left, right) => left - right);
  return samples[Math.floor(samples.length / 2)] ?? 0;
}

test("devtools model perf budgets", () => {
  const cold = medianMs(() => createDevtoolsModel(input("components") as never));
  const warmInput = input("components");
  const aot = aotFixture(layout, { [SOURCE]: "Perf" });
  const rows = new DevtoolsRows(warmInput.snapshot, aotLayoutTree(aot, layout), aot.callsites);
  buildDevtoolsModel(warmInput as never, rows);
  const warm = medianMs(() => buildDevtoolsModel(warmInput as never, rows));
  const allKeys = new Set(expandableTreeKeys(rows.componentRows(false)));
  const expanded = medianMs(() =>
    buildDevtoolsModel({ ...warmInput, expanded: allKeys } as never, rows),
  );
  const builders = medianMs(() => createDevtoolsModel(input("builders") as never));
  const state = medianMs(() => createDevtoolsModel(input("state") as never));
  const empty = medianMs(() =>
    createDevtoolsModel({
      snapshot: {
        revision: 0,
        droppedViews: 0,
        picker: { enabled: false, candidates: [], droppedCandidates: 0 },
        views: [],
      },
      recording: getObservationRecording(),
      mode: "components",
      query: "",
      aot,
      layout,
    } as never),
  );
  const payload = JSON.stringify({ tree: warmInput.snapshot, state: warmInput.state });
  const stringify = medianMs(() =>
    JSON.stringify({ tree: warmInput.snapshot, state: warmInput.state }),
  );
  const parse = medianMs(() => JSON.parse(payload));
  console.log(
    `PERF cold=${cold.toFixed(2)}ms warm=${warm.toFixed(2)}ms expanded=${expanded.toFixed(2)}ms builders=${builders.toFixed(2)}ms state=${state.toFixed(2)}ms empty=${empty.toFixed(2)}ms payloadKB=${(payload.length / 1024).toFixed(0)} stringify=${stringify.toFixed(2)}ms parse=${parse.toFixed(2)}ms`,
  );
  const componentState = Object.fromEntries(
    Array.from({ length: 40 }, (_, index) => [
      `field${index}`,
      index % 4 === 0
        ? { nested: { items: Array.from({ length: 30 }, (_, item) => ({ item })) } }
        : index % 4 === 1
          ? Array.from({ length: 50 }, (_, item) => item)
          : index % 4 === 2
            ? `value-${index}`
            : index,
    ]),
  );
  const capture = medianMs(() => previewFields(componentState, new Set()));
  console.log(`PERF capturePreview=${capture.toFixed(2)}ms`);
  expect(capture).toBeLessThan(10);
  expect(cold).toBeLessThan(100);
  expect(warm).toBeLessThan(50);
  expect(state).toBeLessThan(100);
  expect(empty).toBeLessThan(20);
});
