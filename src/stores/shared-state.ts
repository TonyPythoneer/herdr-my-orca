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
  const state: SharedState<T> = {
    key,
    accepts(value: unknown): boolean {
      return options.parse(value) !== undefined;
    },
    get(): T {
      const parsed = options.parse(shared(key));
      return parsed === undefined ? options.init() : parsed;
    },
    set(value: T): void {
      setShared(key, value);
    },
    update(change: (previous: T) => T): void {
      setShared(key, change(state.get()));
    },
  };
  if (!registry.has(key)) SHARED_STATES.push(state as unknown as SharedState<unknown>);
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

export function sharedStates(): readonly SharedState<unknown>[] {
  return SHARED_STATES;
}

export function sharedStateByKey(key: string): SharedState<unknown> | undefined {
  return registry.get(key);
}
