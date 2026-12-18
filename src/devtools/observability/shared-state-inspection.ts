import { shared } from "herdr";
import { SHARED_STATES, sharedStateByKey } from "@/app/stores/shared-state";
import { previewDeep, type ValuePreview } from "@/devtools/store/value-preview";

export type StateInspection = {
  key: string;
  value: ValuePreview;
  parsed: boolean;
  full?: string;
}[];

export const STATE_VALUE_LIMIT = 4000;
export const STATE_VALUE_LINES = 20;

function embeddedJson(value: unknown): unknown {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

function prettyText(value: unknown): string {
  const display = embeddedJson(value) ?? value;
  let text: string | undefined;
  try {
    text = JSON.stringify(display, null, 2);
  } catch {
    text = undefined;
  }
  return text ?? previewDeep(display);
}

function truncateStateValue(text: string): string {
  const lines = text.split("\n");
  const capped =
    lines.length > STATE_VALUE_LINES
      ? `${lines.slice(0, STATE_VALUE_LINES).join("\n")}\n… ${lines.length - STATE_VALUE_LINES} more lines`
      : text;
  return capped.length > STATE_VALUE_LIMIT ? `${capped.slice(0, STATE_VALUE_LIMIT)}\n…` : capped;
}

export function prettyStateValue(value: unknown): string {
  return truncateStateValue(prettyText(value));
}

export function inspectSharedStates(): StateInspection {
  return SHARED_STATES.map((state) => {
    const raw = shared(state.key);
    const parsed = state.accepts(raw);
    const text = prettyText(parsed ? state.get() : raw);
    const preview = truncateStateValue(text);
    return {
      key: state.key,
      value: Object.freeze({ value: preview }),
      parsed,
      ...(preview === text ? {} : { full: text }),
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
