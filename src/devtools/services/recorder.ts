import { DEVTOOLS_OUTPUT_FOLDER } from "@/devtools/services/devtools-bridge";
import { writeTextFile } from "herdr";
import { APP_PREFIX } from "@/settings/definitions/app";
import {
  RECORDING_SCHEMA_VERSION,
  createObservationTraceId,
  type EventOutcome,
  type ObservationEvent,
  type ObservationEventKind,
  type ObservationRecording,
  type ObservationTraceId,
  type ObservationTarget,
  type ViewEventKind,
} from "@/devtools/models/contracts";
import { BUILD_ID, BUILD_PROFILE } from "@/devtools/runtime/profile";

export type ObservationRecordingSnapshot = Readonly<
  Omit<ObservationRecording, "events"> & { events: readonly ObservationEvent[] }
>;

const EVENT_CAPACITY = 2048;
const EXPORT_EVENT_INTERVAL = 256;
const startedAtMs = Date.now();
const runtimeId = `${startedAtMs.toString(36)}-${Math.random().toString(36).slice(2)}`;
const events: (ObservationEvent | undefined)[] = Array.from({ length: EVENT_CAPACITY });
let head = 0;
let size = 0;
let nextSequence = 1;
let nextViewRuntimeInstanceId = 1;
let nextComponentCallId = 1;
let nextTaskId = 1;
let nextTraceId = 1;
let currentViewRender: { roleId: string; runtimeInstanceId: number } | undefined;
let activeTraceId: ObservationTraceId | undefined;
let activeStoreActionId: string | undefined;
let droppedEvents = 0;
let exportQueue: Promise<void> = Promise.resolve();
let lastExport: string | null = null;
let recordingFile: string | undefined;
let observationSuppressionDepth = 0;
const viewOwners = new WeakMap<object, { roleId: string; runtimeInstanceId: number }>();
const taskContextTraces = new WeakMap<object, ObservationTraceId>();
const taskIdentities = new WeakMap<
  object,
  { taskId: number; sourceId: string; traceId?: ObservationTraceId }
>();
const recordingListeners = new Set<() => void>();
const TRACE_CAUSE_CAPACITY = 256;
const traceCauses = new Map<ObservationTraceId, string>();

function optionalEventDetails(details?: { traceId?: ObservationTraceId; nodeCount?: number }): {
  traceId?: ObservationTraceId;
  nodeCount?: number;
} {
  return {
    ...(details?.traceId ? { traceId: details.traceId } : {}),
    ...(details?.nodeCount === undefined ? {} : { nodeCount: details.nodeCount }),
  };
}

function saveEvent(
  kind: ObservationEventKind,
  target: ObservationTarget,
  durationMs: number,
  outcome: EventOutcome,
  details?: { traceId?: ObservationTraceId; nodeCount?: number },
): void {
  if (observationSuppressionDepth > 0) return;
  try {
    const event = {
      sequence: nextSequence++,
      timestampMs: Date.now(),
      kind,
      target,
      durationMs,
      outcome,
      ...optionalEventDetails(details),
    } as ObservationEvent;
    if ("ownerView" in target && target.ownerView) Object.freeze(target.ownerView);
    Object.freeze(target);
    Object.freeze(event);
    const index = (head + size) % EVENT_CAPACITY;
    if (size === EVENT_CAPACITY) {
      events[head] = event;
      head = (head + 1) % EVENT_CAPACITY;
      droppedEvents++;
    } else {
      events[index] = event;
      size++;
    }
    for (const listener of [...recordingListeners]) {
      try {
        listener();
      } catch {
        continue;
      }
    }
    if ((nextSequence - 1) % EXPORT_EVENT_INTERVAL === 0) void exportRecording();
  } catch {
    return;
  }
}

function snapshot(): ObservationRecording {
  return {
    schemaVersion: RECORDING_SCHEMA_VERSION,
    buildId: BUILD_ID,
    profile: BUILD_PROFILE as ObservationRecording["profile"],
    runtimeId,
    clock: "wall-clock-epoch-ms",
    startedAtMs,
    droppedEvents,
    events: Array.from({ length: size }, (_, index) => events[(head + index) % EVENT_CAPACITY]!),
  };
}

export function exportRecording(): Promise<void> {
  exportQueue = exportQueue
    .then(async () => {
      if (!size) return;
      const text = `${JSON.stringify(snapshot(), null, 2)}\n`;
      if (text === lastExport) return;
      try {
        recordingFile ??= `${DEVTOOLS_OUTPUT_FOLDER}/${APP_PREFIX}-recording-${runtimeId}.json`;
        await writeTextFile(recordingFile, text, lastExport);
        lastExport = text;
        console.info(`Orca DevTools recording saved: ${recordingFile}`);
      } catch {
        console.error("Orca DevTools could not save the local recording");
      }
    })
    .catch(() => console.error("Orca DevTools could not save the local recording"));
  return exportQueue;
}

let recordingCache: { sequence: number; value: ObservationRecordingSnapshot } | undefined;

export function getObservationRecording(): ObservationRecordingSnapshot {
  if (recordingCache?.sequence === nextSequence) return recordingCache.value;
  const current = snapshot();
  const value = Object.freeze({ ...current, events: Object.freeze(current.events) });
  recordingCache = { sequence: nextSequence, value };
  return value;
}

export function subscribeObservationRecording(listener: () => void): () => void {
  recordingListeners.add(listener);
  return () => recordingListeners.delete(listener);
}

export function withoutObservation<T>(operation: () => T): T {
  observationSuppressionDepth++;
  try {
    return operation();
  } finally {
    observationSuppressionDepth--;
  }
}

export function nextViewInstanceId(): number {
  return nextViewRuntimeInstanceId++;
}

function elapsedMs(started: number): number {
  return Math.max(0, Date.now() - started);
}

function measure<T>(kind: ObservationEventKind, target: ObservationTarget, operation: () => T): T {
  const started = Date.now();
  try {
    const result = operation();
    saveEvent(kind, target, elapsedMs(started), "success");
    return result;
  } catch (error) {
    saveEvent(kind, target, elapsedMs(started), "error");
    throw error;
  }
}

function optionalTraceId(traceId?: ObservationTraceId): ObservationTraceId | undefined {
  return traceId ?? activeTraceId;
}

export function currentTrace(): ObservationTraceId | undefined {
  return activeTraceId;
}

export function withTrace<T>(traceId: ObservationTraceId, operation: () => T): T {
  const previous = activeTraceId;
  activeTraceId = traceId;
  try {
    return operation();
  } finally {
    activeTraceId = previous;
  }
}

export function observeAwait<T>(value: T): Promise<Awaited<T>> {
  const traceId = currentTrace();
  if (!traceId) return Promise.resolve(value).then((result) => result);
  return new Promise<Awaited<T>>((resolve, reject) => {
    Promise.resolve(value).then(
      (result) => {
        const previous = activeTraceId;
        activeTraceId = traceId;
        resolve(result);
        queueMicrotask(() => {
          activeTraceId = previous;
        });
      },
      (error: unknown) => {
        const previous = activeTraceId;
        activeTraceId = traceId;
        reject(error);
        queueMicrotask(() => {
          activeTraceId = previous;
        });
      },
    );
  });
}

function taskTarget(
  taskId: number,
  sourceId: string,
): Extract<ObservationTarget, { kind: "task" }> {
  return { kind: "task", taskId, sourceId };
}

function eventObject(value: unknown): value is object {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

function recordTask(
  kind: "task.create" | "task.start" | "task.complete" | "task.error" | "task.cancel.request",
  target: Extract<ObservationTarget, { kind: "task" }>,
  durationMs: number,
  outcome: EventOutcome,
  traceId?: ObservationTraceId,
): void {
  saveEvent(kind, target, durationMs, outcome, { traceId });
}

function observeSettlement<T>(result: T, finish: (outcome: EventOutcome) => void): T {
  if (!eventObject(result)) {
    finish("success");
    return result;
  }
  let then: unknown;
  try {
    then = (result as { then?: unknown }).then;
  } catch {
    return result;
  }
  if (typeof then !== "function") {
    finish("success");
    return result;
  }
  let finished = false;
  const complete = (outcome: EventOutcome) => {
    if (finished) return;
    finished = true;
    finish(outcome);
  };
  try {
    then.call(
      result,
      () => complete("success"),
      () => complete("error"),
    );
  } catch {
    return result;
  }
  return result;
}

export function registerViewOwner(
  roleInstance: object,
  roleId: string,
  runtimeInstanceId: number,
): void {
  viewOwners.set(roleInstance, { roleId, runtimeInstanceId });
}

export function unregisterViewOwner(roleInstance: object | undefined): void {
  if (roleInstance) viewOwners.delete(roleInstance);
}

export function traceCause(traceId: ObservationTraceId | undefined): string | undefined {
  return traceId ? traceCauses.get(traceId) : undefined;
}

function rememberTraceCause(traceId: ObservationTraceId, actionId: string, roleId?: string): void {
  traceCauses.set(traceId, roleId ? `${actionId} · ${roleId}` : actionId);
  const oldest = traceCauses.keys().next().value;
  if (oldest && traceCauses.size > TRACE_CAUSE_CAPACITY) traceCauses.delete(oldest);
}

export function startUserAction(actionId: string, owner: object): ObservationTraceId {
  const traceId = createObservationTraceId(runtimeId, nextTraceId++);
  const ownerView = viewOwners.get(owner);
  rememberTraceCause(traceId, actionId, ownerView?.roleId);
  const target: ObservationTarget = {
    kind: "user-action",
    actionId,
    ...(ownerView ? { ownerView } : {}),
  };
  saveEvent("user.action", target, 0, "success", { traceId });
  return traceId;
}

export function observeUserAction<T>(actionId: string, owner: object, operation: () => T): T {
  const traceId = startUserAction(actionId, owner);
  return withTrace(traceId, operation);
}

export function observeTaskSpawn<T>(
  sourceId: string,
  context: unknown,
  operation: (taskId: number, traceId?: ObservationTraceId) => T,
  optional = false,
): T {
  if (optional && (context === null || context === undefined)) return operation(0);
  const taskId = nextTaskId++;
  const contextTrace = eventObject(context) ? taskContextTraces.get(context) : undefined;
  const traceId = optionalTraceId(contextTrace);
  const started = Date.now();
  let result: T;
  try {
    result = operation(taskId, traceId);
  } catch (error) {
    recordTask("task.create", taskTarget(taskId, sourceId), elapsedMs(started), "error", traceId);
    throw error;
  }
  recordTask("task.create", taskTarget(taskId, sourceId), elapsedMs(started), "success", traceId);
  if (eventObject(result))
    taskIdentities.set(result, { taskId, sourceId, ...(traceId ? { traceId } : {}) });
  return result;
}

export function observeTaskCallback<T>(
  sourceId: string,
  taskId: number,
  traceId: ObservationTraceId | undefined,
  callback: T,
): T {
  if (typeof callback !== "function") return callback;
  return function (this: unknown, ...args: unknown[]) {
    if (traceId && eventObject(args[0])) taskContextTraces.set(args[0], traceId);
    const started = Date.now();
    recordTask("task.start", taskTarget(taskId, sourceId), 0, "success", traceId);
    let result: unknown;
    try {
      const invoke = () => Reflect.apply(callback, this, args);
      result = traceId ? withTrace(traceId, invoke) : invoke();
    } catch (error) {
      recordTask("task.error", taskTarget(taskId, sourceId), elapsedMs(started), "error", traceId);
      throw error;
    }
    return observeSettlement(result, (outcome) =>
      recordTask(
        outcome === "success" ? "task.complete" : "task.error",
        taskTarget(taskId, sourceId),
        elapsedMs(started),
        outcome,
        traceId,
      ),
    );
  } as T;
}

export function observeTaskCancellation<T>(sourceId: string, task: unknown, operation: () => T): T {
  const identity = eventObject(task) ? taskIdentities.get(task) : undefined;
  if (!identity) return operation();
  const started = Date.now();
  try {
    const result = operation();
    recordTask(
      "task.cancel.request",
      taskTarget(identity.taskId, identity.sourceId || sourceId),
      elapsedMs(started),
      "success",
      identity.traceId,
    );
    return result;
  } catch (error) {
    recordTask(
      "task.cancel.request",
      taskTarget(identity.taskId, identity.sourceId || sourceId),
      elapsedMs(started),
      "error",
      identity.traceId,
    );
    throw error;
  }
}

export function observeApiCall<T>(
  apiId: "herdr.exec" | "herdr.run",
  sourceId: string,
  operation: () => T,
): T {
  return observeOperation(
    "api.call",
    { kind: "api-call", apiId, sourceId },
    operation,
    optionalTraceId(),
  );
}

export function observeLifecycle<T>(
  kind: Exclude<ViewEventKind, "view.close">,
  roleId: string,
  runtimeInstanceId: number,
  operation: () => T,
): T {
  return measure(kind, { kind: "view", roleId, runtimeInstanceId }, operation);
}

export function observeComponentRender<T>(symbolId: string, operation: () => T): T {
  const target: ObservationTarget = {
    kind: "component",
    symbolId,
    callId: nextComponentCallId++,
    ...(currentViewRender ? { ownerView: currentViewRender } : {}),
  };
  return measure("component.render", target, operation);
}

export function observeViewRender<T>(
  roleId: string,
  runtimeInstanceId: number,
  operation: () => T,
  nodeCount?: () => number | undefined,
): T {
  const previous = currentViewRender;
  currentViewRender = { roleId, runtimeInstanceId };
  const started = Date.now();
  try {
    const result = operation();
    saveEvent(
      "view.render",
      { kind: "view", roleId, runtimeInstanceId },
      elapsedMs(started),
      "success",
      { nodeCount: nodeCount?.() },
    );
    return result;
  } catch (error) {
    saveEvent(
      "view.render",
      { kind: "view", roleId, runtimeInstanceId },
      elapsedMs(started),
      "error",
    );
    throw error;
  } finally {
    currentViewRender = previous;
  }
}

function observeOperation<T>(
  kind: "store.action" | "user.action" | "api.call" | "storage.read" | "storage.write",
  target: ObservationTarget,
  operation: () => T,
  traceId?: ObservationTraceId,
): T {
  const started = Date.now();
  let result: T;
  try {
    result = operation();
  } catch (error) {
    saveEvent(kind, target, elapsedMs(started), "error", { traceId });
    throw error;
  }
  return observeSettlement(result, (outcome) =>
    saveEvent(kind, target, elapsedMs(started), outcome, { traceId }),
  );
}

export function observeStoreAction<T>(actionId: string, operation: () => T): T {
  const previous = activeStoreActionId;
  activeStoreActionId = actionId;
  try {
    return observeOperation(
      "store.action",
      { kind: "store-action", actionId },
      operation,
      currentTrace(),
    );
  } finally {
    activeStoreActionId = previous;
  }
}

export function observeStorageOperation<T>(
  kind: "storage.read" | "storage.write",
  operationId: string,
  operation: () => T,
  traceId?: ObservationTraceId,
): T {
  return observeOperation(
    kind,
    { kind: "storage-operation", operationId },
    operation,
    optionalTraceId(traceId),
  );
}

export function observeInvalidationRequest<T>(
  sourceId: string,
  context: unknown,
  operation: () => T,
  optional = false,
): T {
  if (optional && (context === null || context === undefined)) return operation();
  const traceId = eventObject(context) ? taskContextTraces.get(context) : undefined;
  const target: ObservationTarget = {
    kind: "invalidation-callsite",
    sourceId,
    ...(activeStoreActionId ? { causeActionId: activeStoreActionId } : {}),
  };
  const started = Date.now();
  try {
    const result = operation();
    saveEvent("invalidation.request", target, elapsedMs(started), "success", { traceId });
    return result;
  } catch (error) {
    saveEvent("invalidation.request", target, elapsedMs(started), "error", { traceId });
    throw error;
  }
}

export function observeClose<T extends void | Promise<void>>(
  roleId: string,
  runtimeInstanceId: number,
  operation: () => T,
): T {
  const started = Date.now();
  const finish = (outcome: EventOutcome) => {
    saveEvent(
      "view.close",
      { kind: "view", roleId, runtimeInstanceId },
      elapsedMs(started),
      outcome,
    );
    void exportRecording();
  };
  let result: T;
  try {
    result = operation();
  } catch (error) {
    saveEvent(
      "view.close",
      { kind: "view", roleId, runtimeInstanceId },
      elapsedMs(started),
      "error",
    );
    void exportRecording();
    throw error;
  }
  if (result && typeof result.then === "function")
    void result.then(
      () => {
        saveEvent(
          "view.close",
          { kind: "view", roleId, runtimeInstanceId },
          elapsedMs(started),
          "success",
        );
        void exportRecording();
      },
      () => {
        saveEvent(
          "view.close",
          { kind: "view", roleId, runtimeInstanceId },
          elapsedMs(started),
          "error",
        );
        void exportRecording();
      },
    );
  else {
    finish("success");
  }
  return result;
}
