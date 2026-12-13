import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildId } from "@/vite-plus/config/build-id";
import {
  RECORDING_SCHEMA_VERSION,
  isObservationTraceId,
  type ObservationEvent,
  type ObservationEventKind,
  type ObservationRecording,
  type ObservationTraceId,
  type ObservationTarget,
  type ViewEventKind,
} from "@/vite-plus/inject/observability/contracts";
import { canonicalModEntry, type LinkedIndex } from "@/vite-plus/tasks/discovery/ui-index";

const EVENT_KINDS = new Set<ObservationEventKind>([
  "view.init",
  "view.update",
  "view.render",
  "view.close",
  "component.render",
  "store.action",
  "user.action",
  "api.call",
  "task.create",
  "task.start",
  "task.complete",
  "task.error",
  "task.cancel.request",
  "invalidation.request",
  "storage.read",
  "storage.write",
]);
const SCHEMA_THREE_EVENT_KINDS = new Set<ObservationEventKind>([
  "view.init",
  "view.update",
  "view.render",
  "view.close",
  "component.render",
  "store.action",
  "invalidation.request",
  "storage.read",
  "storage.write",
]);
const SCHEMA_TWO_EVENT_KINDS = new Set<ObservationEventKind>([
  "view.init",
  "view.update",
  "view.render",
  "view.close",
  "component.render",
  "store.action",
]);
const COVERAGE_NOTES = [
  "Context invalidation identity is a source callsite; the host Entity is unavailable.",
  "herdr.exec and herdr.run calls are counted; other host APIs and task cancellation completion state are not observed.",
  "Traces link recorded action, task, storage and context events; they do not prove that a later View render was caused by an invalidation.",
  "Tasks canceled before their callback starts have no observed completion event; only cancellation requests for tracked Task values are recorded.",
  "Durations use wall-clock JavaScript time and exclude native layout, paint, GPU, heap, and Rust allocation work.",
];
const LEGACY_VIEW_KINDS = new Set<ViewEventKind>(["view.init", "view.render", "view.close"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseLegacyEvent(value: Record<string, unknown>): ObservationEvent {
  const { sequence, timestampMs, kind, symbolId, instanceId, durationMs, outcome } = value;
  if (
    !validEventFields(sequence, timestampMs, durationMs, outcome) ||
    typeof kind !== "string" ||
    !LEGACY_VIEW_KINDS.has(kind as ViewEventKind) ||
    typeof symbolId !== "string" ||
    !symbolId ||
    !Number.isInteger(instanceId) ||
    (instanceId as number) < 1
  )
    throw new Error("recording event has invalid fields");
  return {
    sequence: sequence as number,
    timestampMs: timestampMs as number,
    kind: kind as ViewEventKind,
    target: { kind: "view", roleId: symbolId, runtimeInstanceId: instanceId as number },
    durationMs: durationMs as number,
    outcome,
  };
}

function validEventFields(
  sequence: unknown,
  timestampMs: unknown,
  durationMs: unknown,
  outcome: unknown,
): outcome is "success" | "error" {
  return (
    Number.isInteger(sequence) &&
    (sequence as number) > 0 &&
    Number.isFinite(timestampMs) &&
    Number.isFinite(durationMs) &&
    (durationMs as number) >= 0 &&
    (outcome === "success" || outcome === "error")
  );
}

function parseViewTarget(target: Record<string, unknown>): ObservationTarget {
  const { roleId, runtimeInstanceId } = target;
  if (
    target.kind !== "view" ||
    typeof roleId !== "string" ||
    !roleId ||
    !Number.isInteger(runtimeInstanceId) ||
    (runtimeInstanceId as number) < 1
  )
    throw new Error("recording view target has invalid fields");
  return { kind: "view", roleId, runtimeInstanceId: runtimeInstanceId as number };
}

function parseComponentTarget(target: Record<string, unknown>): ObservationTarget {
  const { symbolId, callId } = target;
  if (
    target.kind !== "component" ||
    typeof symbolId !== "string" ||
    !symbolId ||
    !Number.isInteger(callId) ||
    (callId as number) < 1
  )
    throw new Error("recording component target has invalid fields");
  const ownerView = parseOwnerView(target.ownerView);
  return ownerView
    ? { kind: "component", symbolId, callId: callId as number, ownerView }
    : { kind: "component", symbolId, callId: callId as number };
}

function parseOwnerView(value: unknown): { roleId: string; runtimeInstanceId: number } | undefined {
  if (value === undefined) return;
  if (!isRecord(value)) throw new Error("recording component owner view has invalid fields");
  const { roleId, runtimeInstanceId } = value;
  if (
    typeof roleId !== "string" ||
    !roleId ||
    !Number.isInteger(runtimeInstanceId) ||
    (runtimeInstanceId as number) < 1
  )
    throw new Error("recording component owner view has invalid fields");
  return { roleId, runtimeInstanceId: runtimeInstanceId as number };
}

function parseActionTarget(target: Record<string, unknown>): ObservationTarget {
  if (target.kind !== "store-action" || typeof target.actionId !== "string" || !target.actionId)
    throw new Error("recording store action target has invalid fields");
  return { kind: "store-action", actionId: target.actionId };
}

function parseStorageTarget(target: Record<string, unknown>): ObservationTarget {
  if (
    target.kind !== "storage-operation" ||
    typeof target.operationId !== "string" ||
    !target.operationId
  )
    throw new Error("recording storage target has invalid fields");
  return { kind: "storage-operation", operationId: target.operationId };
}

function parseUserActionTarget(target: Record<string, unknown>): ObservationTarget {
  if (target.kind !== "user-action" || typeof target.actionId !== "string" || !target.actionId)
    throw new Error("recording user action target has invalid fields");
  const ownerView = parseOwnerView(target.ownerView);
  return ownerView
    ? { kind: "user-action", actionId: target.actionId, ownerView }
    : { kind: "user-action", actionId: target.actionId };
}

function parseApiCallTarget(target: Record<string, unknown>): ObservationTarget {
  if (
    target.kind !== "api-call" ||
    (target.apiId !== "herdr.exec" && target.apiId !== "herdr.run") ||
    typeof target.sourceId !== "string" ||
    !target.sourceId
  )
    throw new Error("recording API call target has invalid fields");
  return { kind: "api-call", apiId: target.apiId, sourceId: target.sourceId };
}

function parseTaskTarget(target: Record<string, unknown>): ObservationTarget {
  if (
    target.kind !== "task" ||
    !Number.isInteger(target.taskId) ||
    (target.taskId as number) < 1 ||
    typeof target.sourceId !== "string" ||
    !target.sourceId
  )
    throw new Error("recording task target has invalid fields");
  return { kind: "task", taskId: target.taskId as number, sourceId: target.sourceId };
}

function parseInvalidationTarget(target: Record<string, unknown>): ObservationTarget {
  if (
    target.kind !== "invalidation-callsite" ||
    typeof target.sourceId !== "string" ||
    !target.sourceId
  )
    throw new Error("recording invalidation target has invalid fields");
  return { kind: "invalidation-callsite", sourceId: target.sourceId };
}

const targetParsers: Record<
  ObservationEventKind,
  (value: Record<string, unknown>) => ObservationTarget
> = {
  "view.init": parseViewTarget,
  "view.update": parseViewTarget,
  "view.render": parseViewTarget,
  "view.close": parseViewTarget,
  "component.render": parseComponentTarget,
  "store.action": parseActionTarget,
  "user.action": parseUserActionTarget,
  "api.call": parseApiCallTarget,
  "task.create": parseTaskTarget,
  "task.start": parseTaskTarget,
  "task.complete": parseTaskTarget,
  "task.error": parseTaskTarget,
  "task.cancel.request": parseTaskTarget,
  "invalidation.request": parseInvalidationTarget,
  "storage.read": parseStorageTarget,
  "storage.write": parseStorageTarget,
};

function parseTarget(kind: ObservationEventKind, value: unknown): ObservationTarget {
  if (!isRecord(value)) throw new Error("recording event has invalid target");
  return targetParsers[kind](value);
}

function isKnownEventKind(kind: string, schemaVersion: number): kind is ObservationEventKind {
  let kinds = EVENT_KINDS;
  if (schemaVersion === 2) kinds = SCHEMA_TWO_EVENT_KINDS;
  else if (schemaVersion === 3) kinds = SCHEMA_THREE_EVENT_KINDS;
  return kinds.has(kind as ObservationEventKind);
}

const eventTargetKinds: Record<ObservationEventKind, ObservationTarget["kind"]> = {
  "view.init": "view",
  "view.update": "view",
  "view.render": "view",
  "view.close": "view",
  "component.render": "component",
  "store.action": "store-action",
  "user.action": "user-action",
  "api.call": "api-call",
  "task.create": "task",
  "task.start": "task",
  "task.complete": "task",
  "task.error": "task",
  "task.cancel.request": "task",
  "invalidation.request": "invalidation-callsite",
  "storage.read": "storage-operation",
  "storage.write": "storage-operation",
};

function targetMatchesEventKind(kind: ObservationEventKind, target: ObservationTarget): boolean {
  return target.kind === eventTargetKinds[kind];
}

function parseEvent(value: unknown, schemaVersion: number): ObservationEvent {
  if (!isRecord(value)) throw new Error("recording event must be an object");
  if (schemaVersion === 1) return parseLegacyEvent(value);
  const { sequence, timestampMs, kind, target, durationMs, outcome } = value;
  if (
    !validEventFields(sequence, timestampMs, durationMs, outcome) ||
    typeof kind !== "string" ||
    !isKnownEventKind(kind, schemaVersion)
  )
    throw new Error("recording event has invalid fields");
  const parsedTarget = parseTarget(kind, target);
  if (!targetMatchesEventKind(kind, parsedTarget))
    throw new Error("recording event kind does not match its target");
  const traceId = parseTraceId(value.traceId, schemaVersion);
  const nodeCount = parseNodeCount(value.nodeCount, schemaVersion);
  return {
    sequence: sequence as number,
    timestampMs: timestampMs as number,
    kind,
    target: parsedTarget,
    durationMs: durationMs as number,
    outcome,
    ...(traceId ? { traceId } : {}),
    ...(schemaVersion >= 5 && typeof nodeCount === "number" ? { nodeCount } : {}),
  } as ObservationEvent;
}

function parseNodeCount(value: unknown, schemaVersion: number): number | undefined {
  if (schemaVersion < 5 || value === undefined) return;
  if (!Number.isInteger(value) || (value as number) < 0)
    throw new Error("recording node count has invalid fields");
  return value as number;
}

function parseTraceId(value: unknown, schemaVersion: number): ObservationTraceId | undefined {
  if (value === undefined || schemaVersion < 4) return;
  if (!isObservationTraceId(value)) throw new Error("recording trace id has invalid fields");
  return value;
}

type RecordingMetadata = {
  schemaVersion: 1 | 2 | 3 | 4 | typeof RECORDING_SCHEMA_VERSION;
  buildId: string;
  profile: "debug" | "profiling";
  runtimeId: string;
  clock: "wall-clock-epoch-ms";
  startedAtMs: number;
  droppedEvents: number;
  events: unknown[];
};

function isSupportedSchemaVersion(value: unknown): value is RecordingMetadata["schemaVersion"] {
  return (
    value === 1 || value === 2 || value === 3 || value === 4 || value === RECORDING_SCHEMA_VERSION
  );
}

function hasRecordingIdentity(value: Record<string, unknown>): boolean {
  return (
    typeof value.buildId === "string" &&
    value.buildId.length > 0 &&
    (value.profile === "debug" || value.profile === "profiling") &&
    typeof value.runtimeId === "string" &&
    value.runtimeId.length > 0 &&
    value.clock === "wall-clock-epoch-ms"
  );
}

function hasRecordingCounters(value: Record<string, unknown>): boolean {
  return (
    Number.isFinite(value.startedAtMs) &&
    Number.isInteger(value.droppedEvents) &&
    (value.droppedEvents as number) >= 0 &&
    Array.isArray(value.events)
  );
}

function parseRecordingMetadata(value: Record<string, unknown>): RecordingMetadata {
  if (
    !isSupportedSchemaVersion(value.schemaVersion) ||
    !hasRecordingIdentity(value) ||
    !hasRecordingCounters(value)
  )
    throw new Error("recording metadata is invalid or from an unsupported schema");
  return {
    schemaVersion: value.schemaVersion,
    buildId: value.buildId as string,
    profile: value.profile as RecordingMetadata["profile"],
    runtimeId: value.runtimeId as string,
    clock: value.clock as RecordingMetadata["clock"],
    startedAtMs: value.startedAtMs as number,
    droppedEvents: value.droppedEvents as number,
    events: value.events as unknown[],
  };
}

export function parseRecording(value: unknown): ObservationRecording {
  if (!isRecord(value)) throw new Error("recording must be a JSON object");
  const metadata = parseRecordingMetadata(value);
  return {
    schemaVersion: RECORDING_SCHEMA_VERSION,
    buildId: metadata.buildId,
    profile: metadata.profile,
    runtimeId: metadata.runtimeId,
    clock: metadata.clock,
    startedAtMs: metadata.startedAtMs,
    droppedEvents: metadata.droppedEvents,
    events: metadata.events.map((event) => parseEvent(event, metadata.schemaVersion)),
  };
}

export type RecordingQuery = {
  kind?: string;
  role?: string;
  symbol?: string;
  action?: string;
  trace?: string;
};
type DurationSummary = { count: number; medianMs: number; p95Ms: number; maxMs: number };
type ViewRenderSummary = {
  renderCount: number;
  nodeCountMedian: number | null;
  nodeCountMax: number | null;
  renderP50Ms: number;
  renderP95Ms: number;
};

type SourceLocation = { file: string; line?: number; column?: number; output?: string };
type SourceKey =
  | `role:${string}`
  | `symbol:${string}`
  | `action:${string}`
  | `user-action:${string}`
  | `api:${string}`
  | `task:${string}`
  | `storage:${string}`
  | `invalidation:${string}`;
export type LinkedRecordingReport = ReturnType<typeof recordingReport> & {
  sources: Record<SourceKey, SourceLocation | null>;
};

function eventSourceKey(event: ObservationEvent): SourceKey {
  switch (event.target.kind) {
    case "view":
      return `role:${event.target.roleId}`;
    case "component":
      return `symbol:${event.target.symbolId}`;
    case "store-action":
      return `action:${event.target.actionId}`;
    case "user-action":
      return `user-action:${event.target.actionId}`;
    case "api-call":
      return `api:${event.target.apiId}:${event.target.sourceId}`;
    case "task":
      return `task:${event.target.taskId}`;
    case "invalidation-callsite":
      return `invalidation:${event.target.sourceId}`;
    case "storage-operation":
      return `storage:${event.target.operationId}`;
  }
}

function targetRole(target: ObservationTarget): string | undefined {
  switch (target.kind) {
    case "view":
      return target.roleId;
    case "component":
      return target.ownerView?.roleId;
    case "store-action":
      return;
    case "user-action":
      return target.ownerView?.roleId;
    case "api-call":
    case "task":
    case "invalidation-callsite":
    case "storage-operation":
      return;
  }
}

function matchesQuery(event: ObservationEvent, query: RecordingQuery): boolean {
  if (query.kind && event.kind !== query.kind) return false;
  if (query.trace && event.traceId !== query.trace) return false;
  if (query.role && targetRole(event.target) !== query.role) return false;
  if (query.symbol && !matchesSymbol(event.target, query.symbol)) return false;
  if (query.action && !matchesAction(event.target, query.action)) return false;
  return true;
}

function matchesAction(target: ObservationTarget, action: string): boolean {
  if (target.kind === "store-action" || target.kind === "user-action")
    return target.actionId === action;
  return false;
}

function matchesSymbol(target: ObservationTarget, symbol: string): boolean {
  return (
    (target.kind === "component" && target.symbolId === symbol) ||
    (target.kind === "invalidation-callsite" && target.sourceId === symbol) ||
    (target.kind === "task" && target.sourceId === symbol) ||
    (target.kind === "api-call" && target.sourceId === symbol)
  );
}

function durationSummaries(events: readonly ObservationEvent[]): Record<string, DurationSummary> {
  const durations: Record<string, number[]> = {};
  for (const event of events) (durations[event.kind] ??= []).push(event.durationMs);
  return Object.fromEntries(
    Object.entries(durations).map(([kind, values]) => {
      const ordered = [...values].sort((a, b) => a - b);
      const middle = Math.floor(ordered.length / 2);
      const medianMs =
        ordered.length % 2 === 0 ? (ordered[middle - 1]! + ordered[middle]!) / 2 : ordered[middle]!;
      const p95Index = Math.max(0, Math.ceil(ordered.length * 0.95) - 1);
      return [
        kind,
        {
          count: ordered.length,
          medianMs,
          p95Ms: ordered[p95Index]!,
          maxMs: ordered.at(-1)!,
        },
      ];
    }),
  );
}

function viewRenderSummaries(
  events: readonly ObservationEvent[],
): Record<string, ViewRenderSummary> {
  const views = new Map<string, ObservationEvent[]>();
  for (const event of events) {
    if (event.kind !== "view.render" || event.target.kind !== "view") continue;
    const renders = views.get(event.target.roleId) ?? [];
    renders.push(event);
    views.set(event.target.roleId, renders);
  }
  return Object.fromEntries(
    [...views].map(([roleId, renders]) => {
      const counts = renders
        .flatMap((event) =>
          event.kind === "view.render" && event.nodeCount !== undefined ? [event.nodeCount] : [],
        )
        .sort((a, b) => a - b);
      const durations = renders.map((event) => event.durationMs).sort((a, b) => a - b);
      const middle = Math.floor(counts.length / 2);
      let nodeCountMedian: number | null = null;
      if (counts.length > 0) {
        if (counts.length % 2 === 0) nodeCountMedian = (counts[middle - 1]! + counts[middle]!) / 2;
        else nodeCountMedian = counts[middle]!;
      }
      return [
        roleId,
        {
          renderCount: renders.length,
          nodeCountMedian,
          nodeCountMax: counts.at(-1) ?? null,
          renderP50Ms: durations[Math.max(0, Math.ceil(durations.length * 0.5) - 1)]!,
          renderP95Ms: durations[Math.max(0, Math.ceil(durations.length * 0.95) - 1)]!,
        },
      ];
    }),
  );
}

function ownerViewRenders(
  recording: ObservationRecording,
  events: readonly ObservationEvent[],
): ObservationEvent[] {
  const owners = new Set(
    events.flatMap((event) => {
      const owner = event.target.kind === "user-action" ? event.target.ownerView : undefined;
      return owner ? [`${owner.roleId}\0${owner.runtimeInstanceId}`] : [];
    }),
  );
  if (owners.size === 0) return [];
  return recording.events.filter(
    (event) =>
      event.kind === "view.render" &&
      event.target.kind === "view" &&
      owners.has(`${event.target.roleId}\0${event.target.runtimeInstanceId}`),
  );
}

export function recordingReport(
  path: string,
  root: string,
  query: RecordingQuery = {},
): {
  file: string;
  recording: ObservationRecording;
  events: ObservationEvent[];
  ownerViewRenders: ObservationEvent[];
  counts: Record<string, number>;
  durations: Record<string, DurationSummary>;
  viewRenders: Record<string, ViewRenderSummary>;
  coverageNotes: readonly string[];
  errors: number;
  slowest: ObservationEvent[];
} {
  if (query.kind && !EVENT_KINDS.has(query.kind as ObservationEventKind))
    throw new Error(`unknown event kind "${query.kind}"`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(
      `cannot read recording ${path}: ${error instanceof Error ? error.message : error}`,
    );
  }
  const recording = parseRecording(parsed);
  const expectedBuildId = buildId(root, recording.profile);
  if (recording.buildId !== expectedBuildId)
    throw new Error(
      `recording source does not match this checkout (recording ${recording.buildId}, current ${expectedBuildId})`,
    );
  const events = recording.events.filter((event) => matchesQuery(event, query));
  const counts: Record<string, number> = {};
  for (const event of events) counts[event.kind] = (counts[event.kind] ?? 0) + 1;
  return {
    file: path,
    recording,
    events,
    ownerViewRenders: ownerViewRenders(recording, events),
    counts,
    durations: durationSummaries(events),
    viewRenders: viewRenderSummaries(events),
    coverageNotes: COVERAGE_NOTES,
    errors: events.filter((event) => event.outcome === "error").length,
    slowest: [...events].sort((a, b) => b.durationMs - a.durationMs).slice(0, 10),
  };
}

function sourceLocation(file: string, root: string): SourceLocation | undefined {
  if (!file.startsWith("src/") || !existsSync(join(root, file))) return;
  return { file };
}

function codeSourceLocation(symbolId: string, root: string): SourceLocation | undefined {
  const match = /^(src\/.+\.(?:tsx?|herdr))#L(\d+):C(\d+)$/.exec(symbolId);
  if (!match) return moduleSourceLocation(symbolId, root);
  const source = sourceLocation(match[1], root);
  if (!source) return;
  return { ...source, line: Number(match[2]), column: Number(match[3]) };
}

function moduleSourceLocation(sourceId: string, root: string): SourceLocation | undefined {
  const match = /^(src\/.+\.(?:tsx?|herdr))#herdr\.(?:exec|run)$/.exec(sourceId);
  return match ? sourceLocation(match[1], root) : undefined;
}

function actionSourceLocation(actionId: string, root: string): SourceLocation | undefined {
  const match = /^(src\/.+\.(?:tsx?|herdr))#([A-Za-z_$][\w$]*)$/.exec(actionId);
  if (!match) return;
  return sourceLocation(match[1], root);
}

function deliveryOutput(indexed: LinkedIndex, file: string): string | undefined {
  return indexed.sourceRelations.delivery[file]?.[0];
}

function viewSourceLocation(
  indexed: LinkedIndex,
  target: Extract<ObservationTarget, { kind: "view" }>,
): SourceLocation | undefined {
  const mod = indexed.mods[target.roleId];
  const entry = mod ? canonicalModEntry(indexed.root, mod) : undefined;
  return entry ? { file: entry.source, output: entry.output } : undefined;
}

function sourceLocationForTarget(
  indexed: LinkedIndex,
  target: Exclude<ObservationTarget, { kind: "view" }>,
): SourceLocation | undefined {
  let source: SourceLocation | undefined;
  switch (target.kind) {
    case "component":
      source = codeSourceLocation(target.symbolId, indexed.root);
      break;
    case "store-action":
    case "user-action":
      source = actionSourceLocation(target.actionId, indexed.root);
      break;
    case "api-call":
      source = moduleSourceLocation(target.sourceId, indexed.root);
      break;
    case "task":
    case "invalidation-callsite":
      source = codeSourceLocation(target.sourceId, indexed.root);
      break;
    case "storage-operation":
      source = actionSourceLocation(target.operationId, indexed.root);
      break;
  }
  if (!source) return;
  const output = deliveryOutput(indexed, source.file);
  return output ? { ...source, output } : source;
}

function sourceForEvent(indexed: LinkedIndex, event: ObservationEvent): SourceLocation | null {
  if (event.target.kind === "view") return viewSourceLocation(indexed, event.target) ?? null;
  return sourceLocationForTarget(indexed, event.target) ?? null;
}

export function linkRecordingSources(
  indexed: LinkedIndex,
  report: ReturnType<typeof recordingReport>,
): LinkedRecordingReport {
  const events = [
    ...new Map(
      [...report.events, ...report.ownerViewRenders].map((event) => [eventSourceKey(event), event]),
    ).values(),
  ];
  const sources = Object.fromEntries(
    events.map((event) => {
      const key = eventSourceKey(event);
      return [key, sourceForEvent(indexed, event)];
    }),
  ) as Record<SourceKey, SourceLocation | null>;
  return { ...report, sources };
}

function sourceLabel(source: SourceLocation | null): string {
  if (!source) return "unresolved";
  const location = `${source.file}${source.line ? `:${source.line}:${source.column}` : ""}`;
  return source.output ? `${location} → ${source.output}` : location;
}

function targetLabel(target: ObservationTarget): string {
  switch (target.kind) {
    case "view":
      return `role ${target.roleId} #${target.runtimeInstanceId}`;
    case "component":
      return `symbol ${target.symbolId} @call ${target.callId}${
        target.ownerView
          ? `  owner ${target.ownerView.roleId} #${target.ownerView.runtimeInstanceId}`
          : ""
      }`;
    case "store-action":
      return `action ${target.actionId}`;
    case "user-action":
      return `user action ${target.actionId}${target.ownerView ? `  owner ${target.ownerView.roleId} #${target.ownerView.runtimeInstanceId}` : ""}`;
    case "api-call":
      return `${target.apiId} ${target.sourceId}`;
    case "task":
      return `task ${target.taskId} ${target.sourceId}`;
    case "invalidation-callsite":
      return `notify ${target.sourceId}`;
    case "storage-operation":
      return `storage ${target.operationId}`;
  }
}

export function formatRecordingReport(report: LinkedRecordingReport): string {
  const { recording, events } = report;
  const summary = Object.entries(report.counts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([kind, count]) => `${kind}: ${count}`);
  const durations = Object.entries(report.durations)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([kind, timing]) =>
        `  ${kind}: n=${timing.count} median=${timing.medianMs.toFixed(2)} ms p95=${timing.p95Ms.toFixed(2)} ms max=${timing.maxMs.toFixed(2)} ms`,
    );
  const viewRenders = Object.entries(report.viewRenders)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([roleId, viewSummary]) =>
        `  ${roleId}: renders=${viewSummary.renderCount} nodeCount median=${viewSummary.nodeCountMedian ?? "n/a"} max=${viewSummary.nodeCountMax ?? "n/a"} render p50=${viewSummary.renderP50Ms.toFixed(2)} ms p95=${viewSummary.renderP95Ms.toFixed(2)} ms`,
    );
  const slowest = report.slowest.map(
    (event) =>
      `  ${event.durationMs.toFixed(2)} ms  ${event.kind}  ${targetLabel(event.target)}  ${event.outcome}`,
  );
  const sources = Object.entries(report.sources).map(
    ([target, source]) => `  ${target}  ${sourceLabel(source)}`,
  );
  const timeline = events
    .slice(-50)
    .map(
      (event) =>
        `  #${event.sequence}  ${event.timestampMs} ms  ${event.kind}  ${targetLabel(event.target)}  ${event.durationMs.toFixed(2)} ms  ${event.outcome}${event.traceId ? `  trace ${event.traceId}` : ""}`,
    );
  const ownerViewTimeline = report.ownerViewRenders.map((event) => {
    if (event.target.kind !== "view") return "  unresolved owner View event";
    return `  #${event.sequence}  ${event.timestampMs} ms  role ${event.target.roleId} #${event.target.runtimeInstanceId}  ${event.durationMs.toFixed(2)} ms  ${event.outcome}`;
  });
  const omitted = Math.max(0, events.length - timeline.length);
  return [
    `${report.file}`,
    `profile ${recording.profile}  schema ${recording.schemaVersion}`,
    `build ${recording.buildId}`,
    `runtime ${recording.runtimeId}  clock ${recording.clock}`,
    `events ${events.length}  errors ${report.errors}  dropped ${recording.droppedEvents}`,
    ...summary,
    "durations (wall-clock milliseconds):",
    ...(durations.length ? durations : ["  none"]),
    "view renders (node count and render latency):",
    ...(viewRenders.length ? viewRenders : ["  none"]),
    "event timeline (sequence and clock time; no causal links inferred):",
    ...(omitted ? [`  ${omitted} older events omitted; use --json to inspect all`] : []),
    ...(timeline.length ? timeline : ["  none"]),
    "owner View renders (same runtime identity; no causal link):",
    ...(ownerViewTimeline.length ? ownerViewTimeline : ["  none"]),
    "coverage notes:",
    ...report.coverageNotes.map((note) => `  ${note}`),
    "source links:",
    ...(sources.length ? sources : ["  none"]),
    "slowest observed calls:",
    ...(slowest.length ? slowest : ["  none"]),
  ].join("\n");
}
