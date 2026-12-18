import { shared } from "herdr";
import { currentTrace, traceCause } from "@/devtools/observability/recorder";
import type { ObservationTraceId } from "@/devtools/observability/contracts";
import { previewDeep } from "@/devtools/store/value-preview";

export type StateWrite = Readonly<{
  sequence: number;
  timestampMs: number;
  key: string;
  sourceId: string;
  traceId?: ObservationTraceId;
  cause?: string;
  callers?: string;
  changes: string;
}>;

export const STATE_WRITE_CAPACITY = 200;
export const STATE_WRITE_CHANGE_LIMIT = 20;
const CHANGE_SIDE_LIMIT = 160;
const CHANGE_DEPTH_LIMIT = 8;
const CALLER_LIMIT = 3;
const PLUMBING_FRAMES = new Set(["observeSharedWrite", "setShared", "set", "update"]);

let entries: readonly StateWrite[] = Object.freeze([]);
let nextSequence = 1;
const listeners = new Set<() => void>();

function jsonText(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return previewDeep(value);
  }
}

function clip(text: string): string {
  return text.length > CHANGE_SIDE_LIMIT ? `${text.slice(0, CHANGE_SIDE_LIMIT)}…` : text;
}

function isContainer(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function childPath(path: string, key: string, indexed: boolean): string {
  if (indexed) return `${path}[${key}]`;
  return path ? `${path}.${key}` : key;
}

function emptyLike(value: unknown): unknown {
  if (!isContainer(value) || Object.keys(value).length === 0) return undefined;
  return Array.isArray(value) ? [] : {};
}

function collectChanges(
  before: unknown,
  after: unknown,
  path: string,
  depth: number,
  lines: string[],
): void {
  if (lines.length > STATE_WRITE_CHANGE_LIMIT) return;
  const nested =
    depth < CHANGE_DEPTH_LIMIT &&
    isContainer(before) &&
    isContainer(after) &&
    Array.isArray(before) === Array.isArray(after);
  if (nested) {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const beforeChild: unknown = Reflect.get(before, key);
      const afterChild: unknown = Reflect.get(after, key);
      collectChanges(
        beforeChild ?? emptyLike(afterChild),
        afterChild ?? emptyLike(beforeChild),
        childPath(path, key, Array.isArray(after)),
        depth + 1,
        lines,
      );
    }
    return;
  }
  const beforeText = jsonText(before);
  const afterText = jsonText(after);
  if (beforeText === afterText) return;
  lines.push(`${path || "value"}: ${clip(beforeText)} → ${clip(afterText)}`);
}

export function describeChanges(before: unknown, after: unknown): string {
  const lines: string[] = [];
  collectChanges(before, after, "", 0, lines);
  return limitLines(lines);
}

function limitLines(lines: readonly string[]): string {
  if (lines.length <= STATE_WRITE_CHANGE_LIMIT) return lines.join("\n");
  return [...lines.slice(0, STATE_WRITE_CHANGE_LIMIT), "… more changes"].join("\n");
}

function readShared(key: string): unknown {
  try {
    return shared(key);
  } catch {
    return undefined;
  }
}

function frameName(line: string): string | undefined {
  const name = /^\s*at\s+(?:async\s+)?([^\s(]+)/.exec(line)?.[1] ?? /^([^@\s]+)@/.exec(line)?.[1];
  if (!name || /[<>/:]/.test(name)) return undefined;
  return (
    name
      .split(".")
      .at(-1)
      ?.replace(/\$\d+$/, "") || undefined
  );
}

export function callerChain(stack: string | undefined): string | undefined {
  const names = (stack ?? "")
    .split("\n")
    .map(frameName)
    .filter((name): name is string => name !== undefined);
  const start = names.findIndex((name) => !PLUMBING_FRAMES.has(name));
  if (start === -1) return undefined;
  return names.slice(start, start + CALLER_LIMIT).join(" ← ") || undefined;
}

function recordStateWrite(
  sourceId: string,
  key: string,
  before: unknown,
  after: unknown,
  stack: string | undefined,
): void {
  try {
    if (Object.is(before, after)) return;
    const changes = describeChanges(before, after);
    if (!changes) return;
    const traceId = currentTrace();
    const cause = traceCause(traceId);
    const callers = callerChain(stack);
    const entry: StateWrite = Object.freeze({
      sequence: nextSequence++,
      timestampMs: Date.now(),
      key,
      sourceId,
      ...(traceId ? { traceId } : {}),
      ...(cause ? { cause } : {}),
      ...(callers ? { callers } : {}),
      changes,
    });
    entries = Object.freeze([...entries, entry].slice(-STATE_WRITE_CAPACITY));
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        continue;
      }
    }
  } catch {
    return;
  }
}

export function observeSharedWrite(
  sourceId: string,
  write: (key: string, value: unknown) => null,
  key: string,
  value: unknown,
): null {
  const before = readShared(key);
  const result = write(key, value);
  recordStateWrite(sourceId, key, before, value, new Error().stack);
  return result;
}

export function getStateWrites(): readonly StateWrite[] {
  return entries;
}

export function subscribeStateWrites(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
