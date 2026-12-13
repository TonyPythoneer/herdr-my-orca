import { shared } from "herdr";
import { SHARED_STATES, sharedStateByKey } from "@/app/stores/shared-state";
import { previewDeep, type ValuePreview } from "@/vite-plus/inject/observability/value-preview";

export type StateInspection = { key: string; value: ValuePreview; parsed: boolean }[];

export function inspectSharedStates(): StateInspection {
  return SHARED_STATES.map((state) => {
    const raw = shared(state.key);
    const parsed = state.accepts(raw);
    return {
      key: state.key,
      value: Object.freeze({ value: previewDeep(parsed ? state.get() : raw) }),
      parsed,
    };
  });
}

export function setSharedStateFromJson(
  key: string,
  json: string,
  write: (key: string, value: unknown) => void,
): string | undefined {
  const state = sharedStateByKey(key);
  if (!state || !SHARED_STATES.includes(state)) return `Unknown shared state key: ${key}`;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return `Not valid JSON for ${key}: ${json}`;
  }
  if (!state.accepts(value)) return `Value rejected by the parser of ${key}: ${json}`;
  write(key, value);
  return undefined;
}
