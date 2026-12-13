import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import { MOD__CORE_ID, MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { buildId } from "@/vite-plus/config/build-id";
import { buildIndex } from "@/vite-plus/tasks/discovery/ui-index";
import {
  formatRecordingReport,
  linkRecordingSources,
  parseRecording,
  recordingReport,
} from "@/vite-plus/tasks/discovery/recording-report";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const INDEX = await buildIndex(ROOT);
const RECORDING = {
  schemaVersion: 3,
  buildId: buildId(ROOT, "debug"),
  profile: "debug",
  runtimeId: "runtime-1",
  clock: "wall-clock-epoch-ms",
  startedAtMs: 1000,
  droppedEvents: 2,
  events: [
    {
      sequence: 1,
      timestampMs: 1001,
      kind: "view.init",
      target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
      durationMs: 1,
      outcome: "success",
    },
    {
      sequence: 2,
      timestampMs: 1002,
      kind: "view.render",
      target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
      durationMs: 50,
      outcome: "error",
    },
    {
      sequence: 3,
      timestampMs: 1003,
      kind: "view.render",
      target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
      durationMs: 20,
      outcome: "success",
    },
    {
      sequence: 4,
      timestampMs: 1004,
      kind: "component.render",
      target: {
        kind: "component",
        symbolId: "src/app/components/left-sidebar/project-folder-review-view.tsx#L89:C5",
        callId: 1,
      },
      durationMs: 16,
      outcome: "success",
    },
    {
      sequence: 5,
      timestampMs: 1005,
      kind: "store.action",
      target: {
        kind: "store-action",
        actionId: "src/app/stores/workspace/options.ts#writeOptions",
      },
      durationMs: 2,
      outcome: "success",
    },
    {
      sequence: 6,
      timestampMs: 1006,
      kind: "invalidation.request",
      target: {
        kind: "invalidation-callsite",
        sourceId: "src/app/components/left-sidebar/WorkspaceSettings.herdr#L899:C7",
      },
      durationMs: 1,
      outcome: "success",
    },
    {
      sequence: 7,
      timestampMs: 1007,
      kind: "storage.write",
      target: {
        kind: "storage-operation",
        operationId: "src/app/storage/disk/agent-settings.ts#writeSettingsText",
      },
      durationMs: 5,
      outcome: "success",
    },
  ],
} as const;

async function withRecording(
  recording: unknown,
  body: (path: string) => Promise<void>,
): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "recording-report-"));
  const path = join(dir, "recording.json");
  try {
    await writeFile(path, JSON.stringify(recording));
    await body(path);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test.concurrent("reports view lifecycle events by role and source entry", async ({ expect }) => {
  await withRecording(RECORDING, async (path) => {
    const report = recordingReport(path, ROOT, { kind: "view.render", role: MOD__HEADER_ID });
    const linked = linkRecordingSources(INDEX, report);

    expect(linked.events.map((event) => event.durationMs)).toEqual([50, 20]);
    expect(linked.counts).toEqual({ "view.render": 2 });
    expect(linked.durations).toEqual({
      "view.render": { count: 2, medianMs: 35, p95Ms: 50, maxMs: 50 },
    });
    expect(linked.errors).toBe(1);
    expect(linked.recording.droppedEvents).toBe(2);
    expect(linked.coverageNotes).toContain(
      "herdr.exec and herdr.run calls are counted; other host APIs and task cancellation completion state are not observed.",
    );
    expect(linked.sources[`role:${MOD__HEADER_ID}`]).toEqual({
      file: "src/app/components/header/Tabs.herdr",
      output: `mods/${MOD__CORE_ID}/main.js`,
    });
    expect(formatRecordingReport(linked)).toContain(
      `role:${MOD__HEADER_ID}  src/app/components/header/Tabs.herdr`,
    );
    expect(formatRecordingReport(linked)).toContain(
      "view.render: n=2 median=35.00 ms p95=50.00 ms max=50.00 ms",
    );
    expect(formatRecordingReport(linked)).toContain(
      `#2  1002 ms  view.render  role ${MOD__HEADER_ID} #1  50.00 ms  error`,
    );
    expect(formatRecordingReport(linked)).toContain("coverage notes:");
  });
});

test.concurrent("reports node count and latency summaries for each view", async ({ expect }) => {
  const recording = {
    ...RECORDING,
    schemaVersion: 5,
    events: [
      {
        sequence: 1,
        timestampMs: 1001,
        kind: "view.render",
        target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
        durationMs: 2,
        outcome: "success",
        nodeCount: 5,
      },
      {
        sequence: 2,
        timestampMs: 1002,
        kind: "view.render",
        target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
        durationMs: 4,
        outcome: "success",
        nodeCount: 7,
      },
    ],
  };
  await withRecording(recording, async (path) => {
    const report = recordingReport(path, ROOT);
    expect(report.viewRenders[MOD__HEADER_ID]).toEqual({
      renderCount: 2,
      nodeCountMedian: 6,
      nodeCountMax: 7,
      renderP50Ms: 2,
      renderP95Ms: 4,
    });
    const text = formatRecordingReport(linkRecordingSources(INDEX, report));
    expect(text).toContain("view renders (node count and render latency):");
    expect(text).toContain(
      `${MOD__HEADER_ID}: renders=2 nodeCount median=6 max=7 render p50=2.00 ms p95=4.00 ms`,
    );
  });
});

test.concurrent("links compiler symbols and named store actions to source files", async ({
  expect,
}) => {
  await withRecording(RECORDING, async (path) => {
    const symbolId = "src/app/components/left-sidebar/project-folder-review-view.tsx#L89:C5";
    const componentReport = linkRecordingSources(
      INDEX,
      recordingReport(path, ROOT, { symbol: symbolId }),
    );
    const actionId = "src/app/stores/workspace/options.ts#writeOptions";
    const actionReport = linkRecordingSources(
      INDEX,
      recordingReport(path, ROOT, { action: actionId }),
    );

    expect(componentReport.sources[`symbol:${symbolId}`]).toEqual({
      file: "src/app/components/left-sidebar/project-folder-review-view.tsx",
      line: 89,
      column: 5,
      output: `mods/${MOD__CORE_ID}/main.js`,
    });
    expect(actionReport.sources[`action:${actionId}`]).toEqual({
      file: "src/app/stores/workspace/options.ts",
      output: `mods/${MOD__CORE_ID}/main.js`,
    });
  });
});

test.concurrent("links invalidation requests to their compiled source callsites", async ({
  expect,
}) => {
  await withRecording(RECORDING, async (path) => {
    const sourceId = "src/app/components/left-sidebar/WorkspaceSettings.herdr#L899:C7";
    const report = linkRecordingSources(INDEX, recordingReport(path, ROOT, { symbol: sourceId }));

    expect(report.events).toHaveLength(1);
    expect(report.sources[`invalidation:${sourceId}`]).toEqual({
      file: "src/app/components/left-sidebar/WorkspaceSettings.herdr",
      line: 899,
      column: 7,
      output: `mods/${MOD__CORE_ID}/main.js`,
    });
    expect(formatRecordingReport(report)).toContain(`notify ${sourceId}`);
  });
});

test.concurrent("links storage operations to their boundary source", async ({ expect }) => {
  await withRecording(RECORDING, async (path) => {
    const operationId = "src/app/storage/disk/agent-settings.ts#writeSettingsText";
    const report = linkRecordingSources(
      INDEX,
      recordingReport(path, ROOT, { kind: "storage.write" }),
    );

    expect(report.events).toHaveLength(1);
    expect(report.sources[`storage:${operationId}`]).toEqual({
      file: "src/app/storage/disk/agent-settings.ts",
      output: `mods/${MOD__CORE_ID}/main.js`,
    });
    expect(formatRecordingReport(report)).toContain(`storage ${operationId}`);
  });
});

test.concurrent("filters a linked action trace without treating time order as causality", async ({
  expect,
}) => {
  const traceId = "runtime-1:t9";
  const actionId = "src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled";
  const recording = {
    ...RECORDING,
    schemaVersion: 4,
    events: [
      {
        sequence: 1,
        timestampMs: 1001,
        kind: "user.action",
        target: {
          kind: "user-action",
          actionId,
          ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 7 },
        },
        durationMs: 0,
        outcome: "success",
        traceId,
      },
      {
        sequence: 2,
        timestampMs: 1002,
        kind: "task.create",
        target: {
          kind: "task",
          taskId: 4,
          sourceId: "src/app/pages/agent-settings/AgentSettings.herdr#L1033:C5",
        },
        durationMs: 1,
        outcome: "success",
        traceId,
      },
      {
        sequence: 3,
        timestampMs: 1003,
        kind: "api.call",
        target: {
          kind: "api-call",
          apiId: "herdr.run",
          sourceId: "src/app/apis/native/herdr/core-routing.ts#herdr.run",
        },
        durationMs: 2,
        outcome: "success",
        traceId,
      },
      {
        sequence: 4,
        timestampMs: 1004,
        kind: "task.complete",
        target: {
          kind: "task",
          taskId: 4,
          sourceId: "src/app/pages/agent-settings/AgentSettings.herdr#L1033:C5",
        },
        durationMs: 3,
        outcome: "success",
        traceId,
      },
      {
        sequence: 5,
        timestampMs: 1005,
        kind: "view.render",
        target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 7 },
        durationMs: 4,
        outcome: "success",
      },
    ],
  };
  await withRecording(recording, async (path) => {
    const report = linkRecordingSources(INDEX, recordingReport(path, ROOT, { trace: traceId }));
    const actionReport = recordingReport(path, ROOT, { action: actionId });

    expect(report.events.map((event) => event.kind)).toEqual([
      "user.action",
      "task.create",
      "api.call",
      "task.complete",
    ]);
    expect(report.events.every((event) => event.traceId === traceId)).toBe(true);
    expect(report.ownerViewRenders.map((event) => event.kind)).toEqual(["view.render"]);
    expect(report.sources[`user-action:${actionId}`]).toMatchObject({
      file: "src/app/pages/agent-settings/AgentSettings.herdr",
      output: expect.stringMatching(/^mods\/.+\/main\.js$/),
    });
    expect(
      report.sources["api:herdr.run:src/app/apis/native/herdr/core-routing.ts#herdr.run"],
    ).toMatchObject({
      file: "src/app/apis/native/herdr/core-routing.ts",
      output: expect.stringMatching(/^mods\/.+\/main\.js$/),
    });
    expect(actionReport.events.map((event) => event.kind)).toEqual(["user.action"]);
    expect(formatRecordingReport(report)).toContain(`trace ${traceId}`);
    expect(formatRecordingReport(report)).toContain(
      "owner View renders (same runtime identity; no causal link)",
    );
    expect(formatRecordingReport(report)).toContain("do not prove that a later View render");
  });
});

test.concurrent("role filters include component events owned by the matching view", async ({
  expect,
}) => {
  const component = RECORDING.events[3];
  if (component.target.kind !== "component") throw new Error("fixture component event missing");
  await withRecording(
    {
      ...RECORDING,
      events: [
        {
          ...component,
          target: {
            ...component.target,
            ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 7 },
          },
        },
      ],
    },
    async (path) => {
      const report = recordingReport(path, ROOT, { role: MOD__HEADER_ID });
      expect(report.events).toHaveLength(1);
      expect(report.events[0]?.target).toMatchObject({
        ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 7 },
      });
    },
  );
});

const schemaFive = (events: unknown[], overrides: Record<string, unknown> = {}) => ({
  ...RECORDING,
  schemaVersion: 5,
  events,
  ...overrides,
});

const renderEvent = (overrides: Record<string, unknown> = {}) => ({
  sequence: 1,
  timestampMs: 1001,
  kind: "view.render",
  target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
  durationMs: 1,
  outcome: "success",
  ...overrides,
});

const invalidRecordings: ReadonlyArray<readonly [string, unknown, RegExp]> = [
  ["a non-object recording", "text", /must be a JSON object/],
  ["an unsupported schema", { ...RECORDING, schemaVersion: 7 }, /metadata is invalid/],
  ["an empty build id", { ...RECORDING, buildId: "" }, /metadata is invalid/],
  ["an unknown profile", { ...RECORDING, profile: "release" }, /metadata is invalid/],
  ["an empty runtime id", { ...RECORDING, runtimeId: "" }, /metadata is invalid/],
  ["an unknown clock", { ...RECORDING, clock: "monotonic" }, /metadata is invalid/],
  ["a non-finite start time", { ...RECORDING, startedAtMs: "soon" }, /metadata is invalid/],
  ["a negative dropped count", { ...RECORDING, droppedEvents: -1 }, /metadata is invalid/],
  ["a non-array event list", { ...RECORDING, events: {} }, /metadata is invalid/],
  ["a non-object event", schemaFive(["nope"]), /event must be an object/],
  ["a zero sequence", schemaFive([renderEvent({ sequence: 0 })]), /event has invalid fields/],
  [
    "an unknown event kind",
    schemaFive([renderEvent({ kind: "view.paint" })]),
    /event has invalid fields/,
  ],
  ["a missing target", schemaFive([renderEvent({ target: "view" })]), /invalid target/],

  [
    "a view target without a role",
    schemaFive([renderEvent({ target: { kind: "view", roleId: "", runtimeInstanceId: 1 } })]),
    /view target has invalid fields/,
  ],
  [
    "a view target without an instance",
    schemaFive([
      renderEvent({ target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 0 } }),
    ]),
    /view target has invalid fields/,
  ],
  [
    "a component target without a call id",
    schemaFive([
      renderEvent({
        kind: "component.render",
        target: { kind: "component", symbolId: "src/a.ts#L1:C1", callId: 0 },
      }),
    ]),
    /component target has invalid fields/,
  ],
  [
    "a component owner view that is not an object",
    schemaFive([
      renderEvent({
        kind: "component.render",
        target: { kind: "component", symbolId: "src/a.ts#L1:C1", callId: 1, ownerView: "x" },
      }),
    ]),
    /owner view has invalid fields/,
  ],
  [
    "a component owner view without a role",
    schemaFive([
      renderEvent({
        kind: "component.render",
        target: {
          kind: "component",
          symbolId: "src/a.ts#L1:C1",
          callId: 1,
          ownerView: { roleId: "", runtimeInstanceId: 1 },
        },
      }),
    ]),
    /owner view has invalid fields/,
  ],
  [
    "a store action without an action id",
    schemaFive([
      renderEvent({ kind: "store.action", target: { kind: "store-action", actionId: "" } }),
    ]),
    /store action target has invalid fields/,
  ],
  [
    "a user action without an action id",
    schemaFive([
      renderEvent({ kind: "user.action", target: { kind: "user-action", actionId: "" } }),
    ]),
    /user action target has invalid fields/,
  ],
  [
    "an API call outside the observed host APIs",
    schemaFive([
      renderEvent({
        kind: "api.call",
        target: { kind: "api-call", apiId: "herdr.notify", sourceId: "src/a.ts#herdr.run" },
      }),
    ]),
    /API call target has invalid fields/,
  ],
  [
    "an API call without a source",
    schemaFive([
      renderEvent({
        kind: "api.call",
        target: { kind: "api-call", apiId: "herdr.run", sourceId: "" },
      }),
    ]),
    /API call target has invalid fields/,
  ],
  [
    "a task without an id",
    schemaFive([
      renderEvent({
        kind: "task.create",
        target: { kind: "task", taskId: 0, sourceId: "src/a.ts#L1:C1" },
      }),
    ]),
    /task target has invalid fields/,
  ],
  [
    "a task without a source",
    schemaFive([
      renderEvent({ kind: "task.create", target: { kind: "task", taskId: 1, sourceId: "" } }),
    ]),
    /task target has invalid fields/,
  ],
  [
    "an invalidation without a source",
    schemaFive([
      renderEvent({
        kind: "invalidation.request",
        target: { kind: "invalidation-callsite", sourceId: "" },
      }),
    ]),
    /invalidation target has invalid fields/,
  ],
  [
    "a storage operation without an id",
    schemaFive([
      renderEvent({
        kind: "storage.read",
        target: { kind: "storage-operation", operationId: "" },
      }),
    ]),
    /storage target has invalid fields/,
  ],
  [
    "a negative node count",
    schemaFive([renderEvent({ nodeCount: -1 })]),
    /node count has invalid fields/,
  ],
  [
    "an invalid trace id",
    schemaFive([renderEvent({ traceId: "nope" })]),
    /trace id has invalid fields/,
  ],
  [
    "a legacy event without a symbol",
    {
      ...RECORDING,
      schemaVersion: 1,
      events: [
        {
          sequence: 1,
          timestampMs: 1001,
          kind: "view.render",
          symbolId: "",
          instanceId: 1,
          durationMs: 1,
          outcome: "success",
        },
      ],
    },
    /event has invalid fields/,
  ],
];

test.for(invalidRecordings)("rejects %s", ([, recording, message]) => {
  assert.throws(() => parseRecording(recording), message);
});

test.concurrent("accepts optional owner views, node counts and trace ids", async ({ expect }) => {
  const parsed = parseRecording(
    schemaFive([
      renderEvent({
        kind: "component.render",
        target: {
          kind: "component",
          symbolId: "src/a.ts#L1:C1",
          callId: 1,
          ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 2 },
        },
        nodeCount: 0,
        traceId: "runtime-1:t1",
      }),
      renderEvent({
        sequence: 2,
        kind: "user.action",
        target: { kind: "user-action", actionId: "src/a.ts#save" },
      }),
    ]),
  );

  expect(parsed.events[0]).toMatchObject({ nodeCount: 0, traceId: "runtime-1:t1" });
  expect(parsed.events[1]).toMatchObject({
    target: { kind: "user-action", actionId: "src/a.ts#save" },
  });
  expect((parsed.events[1]!.target as { ownerView?: unknown }).ownerView).toBeUndefined();
});

test.concurrent("rejects an unknown event kind filter and an unreadable file", async ({
  expect,
}) => {
  await withRecording(RECORDING, async (path) => {
    expect(() => recordingReport(path, ROOT, { kind: "view.paint" })).toThrow(/unknown event kind/);
  });
  expect(() => recordingReport(join(tmpdir(), "missing-recording.json"), ROOT)).toThrow(
    /cannot read recording/,
  );
});

test.concurrent("formats every target kind, odd node counts and an empty report", async ({
  expect,
}) => {
  const events = [
    renderEvent({ sequence: 1, durationMs: 1, nodeCount: 7 }),
    {
      sequence: 2,
      timestampMs: 1002,
      kind: "store.action",
      target: {
        kind: "store-action",
        actionId: "src/app/stores/workspace/options.ts#writeOptions",
      },
      durationMs: 2,
      outcome: "success",
    },
    {
      sequence: 3,
      timestampMs: 1003,
      kind: "user.action",
      target: {
        kind: "user-action",
        actionId: "src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled",
        ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
      },
      durationMs: 3,
      outcome: "success",
    },
    {
      sequence: 4,
      timestampMs: 1004,
      kind: "component.render",
      target: {
        kind: "component",
        symbolId: "src/app/pages/agent-settings/AgentSettings.herdr#L1:C1",
        callId: 1,
        ownerView: { roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
      },
      durationMs: 4,
      outcome: "success",
    },
    {
      sequence: 5,
      timestampMs: 1005,
      kind: "storage.write",
      target: {
        kind: "storage-operation",
        operationId: "src/app/storage/disk/agent-settings.ts#missing",
      },
      durationMs: 5,
      outcome: "success",
    },
    {
      sequence: 6,
      timestampMs: 1006,
      kind: "api.call",
      target: { kind: "api-call", apiId: "herdr.exec", sourceId: "src/missing/file.ts#herdr.exec" },
      durationMs: 6,
      outcome: "success",
    },
  ];
  await withRecording(schemaFive(events), async (path) => {
    const report = linkRecordingSources(INDEX, recordingReport(path, ROOT));
    const text = formatRecordingReport(report);

    expect(report.viewRenders[MOD__HEADER_ID]?.nodeCountMedian).toBe(7);
    expect(text).toContain(`role ${MOD__HEADER_ID} #1`);
    expect(text).toContain("action src/app/stores/workspace/options.ts#writeOptions");
    expect(text).toContain(
      "user action src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled",
    );
    expect(text).toContain("owner " + MOD__HEADER_ID + " #1");
    expect(text).toContain("storage src/app/storage/disk/agent-settings.ts#missing");
    expect(text).toContain("herdr.exec src/missing/file.ts#herdr.exec");
    expect(text).toContain("  api:herdr.exec:src/missing/file.ts#herdr.exec  unresolved");
    expect(text).toContain(
      "  storage:src/app/storage/disk/agent-settings.ts#missing  src/app/storage/disk/agent-settings.ts → mods/orca/main.js",
    );
  });

  await withRecording(schemaFive([]), async (path) => {
    const text = formatRecordingReport(linkRecordingSources(INDEX, recordingReport(path, ROOT)));

    expect(text).toContain("durations (wall-clock milliseconds):\n  none");
    expect(text).toContain("view renders (node count and render latency):\n  none");
    expect(text).toContain(
      "event timeline (sequence and clock time; no causal links inferred):\n  none",
    );
    expect(text).toContain("owner View renders (same runtime identity; no causal link):\n  none");
    expect(text).toContain("source links:\n  none");
    expect(text).toContain("slowest observed calls:\n  none");
  });
});

test.concurrent("filters non-view events out of a role query and omits older timeline events", async ({
  expect,
}) => {
  const other = [
    {
      sequence: 1,
      timestampMs: 1001,
      kind: "store.action",
      target: {
        kind: "store-action",
        actionId: "src/app/stores/workspace/options.ts#writeOptions",
      },
      durationMs: 1,
      outcome: "success",
    },
    {
      sequence: 2,
      timestampMs: 1002,
      kind: "api.call",
      target: {
        kind: "api-call",
        apiId: "herdr.run",
        sourceId: "src/app/apis/native/herdr/core-routing.ts#herdr.run",
      },
      durationMs: 2,
      outcome: "success",
    },
    {
      sequence: 3,
      timestampMs: 1003,
      kind: "task.create",
      target: {
        kind: "task",
        taskId: 1,
        sourceId: "src/app/apis/native/herdr/core-routing.ts#L1:C1",
      },
      durationMs: 3,
      outcome: "success",
    },
    {
      sequence: 4,
      timestampMs: 1004,
      kind: "invalidation.request",
      target: {
        kind: "invalidation-callsite",
        sourceId: "src/app/apis/native/herdr/core-routing.ts#L1:C1",
      },
      durationMs: 4,
      outcome: "success",
    },
    {
      sequence: 5,
      timestampMs: 1005,
      kind: "storage.read",
      target: {
        kind: "storage-operation",
        operationId: "src/app/storage/disk/agent-settings.ts#readSettingsFile",
      },
      durationMs: 5,
      outcome: "success",
    },
    renderEvent({ sequence: 6, durationMs: 6 }),
  ];
  await withRecording(schemaFive(other), async (path) => {
    const report = recordingReport(path, ROOT, { role: MOD__HEADER_ID });

    expect(report.events.map((event) => event.kind)).toEqual(["view.render"]);
  });

  const many = Array.from({ length: 51 }, (_unused, index) =>
    renderEvent({ sequence: index + 1, timestampMs: 1000 + index, durationMs: index }),
  );
  await withRecording(schemaFive(many), async (path) => {
    const text = formatRecordingReport(linkRecordingSources(INDEX, recordingReport(path, ROOT)));

    expect(text).toContain("1 older events omitted; use --json to inspect all");
    expect(text.split("\n").filter((line) => /^  #\d+  \d+ ms  /.test(line))).toHaveLength(50);
  });
});

test.concurrent("rejects unsupported schemas and recordings from another build", async ({
  expect,
}) => {
  expect(() => parseRecording({ ...RECORDING, schemaVersion: 6 })).toThrow(/unsupported schema/);
  expect(parseRecording({ ...RECORDING, schemaVersion: 4 }).schemaVersion).toBe(5);
  const schemaTwo = parseRecording({
    ...RECORDING,
    schemaVersion: 2,
    events: RECORDING.events.filter(
      (event) => !["invalidation.request", "storage.read", "storage.write"].includes(event.kind),
    ),
  });
  expect(schemaTwo.events).toHaveLength(5);
  expect(() =>
    parseRecording({ ...RECORDING, schemaVersion: 2, events: RECORDING.events }),
  ).toThrow(/invalid fields/);
  const legacy = parseRecording({
    ...RECORDING,
    schemaVersion: 1,
    events: [
      {
        sequence: 1,
        timestampMs: 1001,
        kind: "view.render",
        symbolId: MOD__HEADER_ID,
        instanceId: 1,
        durationMs: 12,
        outcome: "success",
      },
    ],
  });
  expect(legacy.events[0]).toMatchObject({
    kind: "view.render",
    target: { kind: "view", roleId: MOD__HEADER_ID, runtimeInstanceId: 1 },
  });
  await withRecording({ ...RECORDING, buildId: "another-build" }, async (path) => {
    expect(() => recordingReport(path, ROOT)).toThrow(/does not match this checkout/);
  });
});
