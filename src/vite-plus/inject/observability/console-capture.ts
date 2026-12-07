import { previewText } from "@/vite-plus/inject/observability/value-preview";

export type ConsoleLevel = "log" | "info" | "warn" | "error";

export type ConsoleEntry = Readonly<{
  sequence: number;
  timestampMs: number;
  level: ConsoleLevel;
  text: string;
}>;

const CONSOLE_CAPACITY = 200;
const CONSOLE_LEVELS: readonly ConsoleLevel[] = ["log", "info", "warn", "error"];

let entries: readonly ConsoleEntry[] = Object.freeze([]);
let nextSequence = 1;
let installed = false;
const listeners = new Set<() => void>();

export function recordConsoleEntry(level: ConsoleLevel, values: readonly unknown[]): void {
  try {
    const entry = Object.freeze({
      sequence: nextSequence++,
      timestampMs: Date.now(),
      level,
      text: previewText(values),
    });
    entries = Object.freeze([...entries, entry].slice(-CONSOLE_CAPACITY));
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

export function recordConsoleError(label: string, error: unknown): void {
  const stack =
    error instanceof Error && typeof error.stack === "string"
      ? error.stack.split("\n").slice(0, 4).join("\n")
      : "";
  const message = error instanceof Error ? error.message : String(error);
  recordConsoleEntry("error", [`${label}: ${message}${stack ? `\n${stack}` : ""}`]);
}

export function installConsoleCapture(): void {
  if (installed || typeof console !== "object" || console === null) return;
  installed = true;
  for (const level of CONSOLE_LEVELS) {
    const original: unknown = Reflect.get(console, level);
    if (typeof original !== "function") continue;
    Reflect.set(console, level, (...values: unknown[]) => {
      recordConsoleEntry(level, values);
      return Reflect.apply(original, console, values);
    });
  }
}

export function getConsoleEntries(): readonly ConsoleEntry[] {
  return entries;
}

export function subscribeConsoleEntries(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
