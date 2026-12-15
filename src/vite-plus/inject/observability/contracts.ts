import type { BuildProfile } from "@/vite-plus/inject/observability/profile";

declare const observationTraceIdBrand: unique symbol;

export type ObservationTraceId = string & { readonly [observationTraceIdBrand]: true };

export function isObservationTraceId(value: unknown): value is ObservationTraceId {
  return typeof value === "string" && /^[a-z0-9-]+:t[1-9]\d*$/.test(value);
}

export function createObservationTraceId(runtimeId: string, sequence: number): ObservationTraceId {
  if (!Number.isSafeInteger(sequence) || sequence < 1)
    throw new Error("observation trace sequence must be a positive safe integer");
  const value = `${runtimeId}:t${sequence}`;
  if (!isObservationTraceId(value)) throw new Error("observation runtime id is invalid");
  return value;
}

export const RECORDING_SCHEMA_VERSION = 5;

export const VIEW_EVENT_KINDS = ["view.init", "view.update", "view.render", "view.close"] as const;

export type ViewEventKind = (typeof VIEW_EVENT_KINDS)[number];

export const OBSERVATION_EVENT_KINDS = [
  ...VIEW_EVENT_KINDS,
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
] as const;

export type ObservationEventKind = (typeof OBSERVATION_EVENT_KINDS)[number];
export type EventOutcome = "success" | "error";

export type ObservationTarget =
  | { kind: "view"; roleId: string; runtimeInstanceId: number }
  | {
      kind: "component";
      symbolId: string;
      callId: number;
      ownerView?: { roleId: string; runtimeInstanceId: number };
    }
  | { kind: "store-action"; actionId: string }
  | {
      kind: "user-action";
      actionId: string;
      ownerView?: { roleId: string; runtimeInstanceId: number };
    }
  | { kind: "api-call"; apiId: "herdr.exec" | "herdr.run"; sourceId: string }
  | { kind: "task"; taskId: number; sourceId: string }
  | { kind: "storage-operation"; operationId: string }
  | { kind: "invalidation-callsite"; sourceId: string; causeActionId?: string };

type ObservationEventBase = {
  sequence: number;
  timestampMs: number;
  durationMs: number;
  outcome: EventOutcome;
  traceId?: ObservationTraceId;
};

export type ObservationEvent =
  | (ObservationEventBase & {
      kind: ViewEventKind;
      target: Extract<ObservationTarget, { kind: "view" }>;
      nodeCount?: number;
    })
  | (ObservationEventBase & {
      kind: "component.render";
      target: Extract<ObservationTarget, { kind: "component" }>;
    })
  | (ObservationEventBase & {
      kind: "store.action";
      target: Extract<ObservationTarget, { kind: "store-action" }>;
    })
  | (ObservationEventBase & {
      kind: "user.action";
      target: Extract<ObservationTarget, { kind: "user-action" }>;
    })
  | (ObservationEventBase & {
      kind: "api.call";
      target: Extract<ObservationTarget, { kind: "api-call" }>;
    })
  | (ObservationEventBase & {
      kind: "task.create" | "task.start" | "task.complete" | "task.error" | "task.cancel.request";
      target: Extract<ObservationTarget, { kind: "task" }>;
    })
  | (ObservationEventBase & {
      kind: "invalidation.request";
      target: Extract<ObservationTarget, { kind: "invalidation-callsite" }>;
    })
  | (ObservationEventBase & {
      kind: "storage.read" | "storage.write";
      target: Extract<ObservationTarget, { kind: "storage-operation" }>;
    });

export type ObservationRecording = {
  schemaVersion: typeof RECORDING_SCHEMA_VERSION;
  buildId: string;
  profile: Exclude<BuildProfile, "production">;
  runtimeId: string;
  clock: "wall-clock-epoch-ms";
  startedAtMs: number;
  droppedEvents: number;
  events: ObservationEvent[];
};
