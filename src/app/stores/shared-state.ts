import { setShared, shared } from "herdr";

export type SharedState<T> = {
  readonly key: string;
  accepts(value: unknown): boolean;
  get(): T;
  set(value: T): void;
  update(change: (previous: T) => T): void;
};

export type SharedStateOptions<T> = {
  init: () => T;
  parse: (raw: unknown) => T | undefined;
};

const registry = new Map<string, SharedState<unknown>>();

export const SHARED_STATES: SharedState<unknown>[] = [];

export function defineState<T>(key: string, options: SharedStateOptions<T>): SharedState<T> {
  const existing = registry.get(key);
  if (existing) return existing as unknown as SharedState<T>;
  let cached: { raw: unknown; value: T } | undefined;
  const state: SharedState<T> = {
    key,
    accepts(value: unknown): boolean {
      return options.parse(value) !== undefined;
    },
    get(): T {
      const raw = shared(key);
      if (cached && Object.is(cached.raw, raw)) return cached.value;
      const parsed = options.parse(raw);
      if (parsed === undefined) return options.init();
      cached = { raw, value: parsed };
      return parsed;
    },
    set(value: T): void {
      setShared(key, value);
      cached = { raw: value, value };
    },
    update(change: (previous: T) => T): void {
      const next = change(state.get());
      setShared(key, next);
      cached = { raw: next, value: next };
    },
  };
  SHARED_STATES.push(state as unknown as SharedState<unknown>);
  registry.set(key, state as unknown as SharedState<unknown>);
  return state;
}

const dynamicStates = new Map<string, SharedState<unknown>>();

export function sharedStateFor(key: string): SharedState<unknown> {
  const existing = dynamicStates.get(key) ?? sharedStateByKey(key);
  if (existing) return existing;
  const state: SharedState<unknown> = defineState(key, {
    init: () => undefined,
    parse: (raw) => raw,
  });
  dynamicStates.set(key, state);
  return state;
}

export function sharedStateByKey(key: string): SharedState<unknown> | undefined {
  return registry.get(key);
}
