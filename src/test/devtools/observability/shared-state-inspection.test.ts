import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { defineState } from "@/app/stores/shared-state";
import {
  inspectSharedStates,
  prettyStateValue,
  setSharedStateFromJson,
  STATE_VALUE_LIMIT,
  STATE_VALUE_LINES,
} from "@/devtools/observability/shared-state-inspection";

const counter = defineState<number>("inspection.counter", {
  init: () => 7,
  parse: (raw) => (typeof raw === "number" ? raw : undefined),
});

const listInitial = Array.from({ length: 40 }, (_, index) => index);
const list = defineState<number[]>("inspection.list", {
  init: () => [...listInitial],
  parse: (raw) =>
    Array.isArray(raw) ? raw.filter((item): item is number => typeof item === "number") : undefined,
});

function installHost(initial: unknown) {
  const values = new Map<string, unknown>([
    [counter.key, initial],
    [list.key, listInitial],
  ]);
  vi.stubGlobal("__herdrShared", (key: string) => values.get(key));
  return values;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inspectSharedStates", () => {
  test.each([
    { name: "a valid value", raw: 3, value: "3", parsed: true, summary: "3" },
    { name: "a corrupt value", raw: "oops", value: '"oops"', parsed: false, summary: "invalid" },
    {
      name: "a missing value",
      raw: undefined,
      value: "undefined",
      parsed: false,
      summary: "invalid",
    },
  ])("reports $name", ({ raw, value, parsed, summary }) => {
    installHost(raw);
    const row = inspectSharedStates().find((entry) => entry.key === counter.key);
    expect(row).toEqual({
      key: counter.key,
      value: { value },
      parsed,
      group: "Workspace",
      source: "defineState registry",
      registered: true,
      summary,
    });
  });

  test("keeps the full text when the preview is truncated", () => {
    installHost(3);
    const row = inspectSharedStates().find((entry) => entry.key === list.key);
    const full = JSON.stringify(listInitial, null, 2);
    expect(row?.value.value).not.toBe(full);
    expect(row?.full).toBe(full);
  });
});

describe("setSharedStateFromJson", () => {
  test.each([
    { name: "accepts a value the parser accepts", key: counter.key, json: "5", written: 5 },
    {
      name: "rejects a value the parser refuses",
      key: counter.key,
      json: '"x"',
      written: undefined,
    },
    { name: "rejects text that is not JSON", key: counter.key, json: "{", written: undefined },
    { name: "rejects an unknown key", key: "inspection.unknown", json: "1", written: undefined },
    { name: "accepts a catalog key", key: "tasks.state", json: "{}", written: {} },
  ])("$name", ({ key, json, written }) => {
    const writes: unknown[][] = [];
    const reason = setSharedStateFromJson(key, json, (...args) => writes.push(args));
    expect(writes).toEqual(written === undefined ? [] : [[key, written]]);
    expect(reason === undefined).toBe(written !== undefined);
  });
});

describe("prettyStateValue", () => {
  test.each([
    {
      name: "an object",
      value: { open: true, ids: [1] },
      expected: '{\n  "open": true,\n  "ids": [\n    1\n  ]\n}',
    },
    { name: "a string", value: "pi", expected: '"pi"' },
    {
      name: "a JSON object string",
      value: '{"version":1,"rows":[[1,"a"]]}',
      expected: '{\n  "version": 1,\n  "rows": [\n    [\n      1,\n      "a"\n    ]\n  ]\n}',
    },
    {
      name: "an invalid JSON object string",
      value: '{"version":',
      expected: '"{\\"version\\":"',
    },
    { name: "undefined", value: undefined, expected: "undefined" },
    { name: "a function", value: () => 1, expected: "fn" },
  ])("formats $name", ({ value, expected }) => {
    expect(prettyStateValue(value)).toBe(expected);
  });

  test("caps a long value", () => {
    const text = prettyStateValue("x".repeat(STATE_VALUE_LIMIT * 2));
    expect(text).toHaveLength(STATE_VALUE_LIMIT + 2);
    expect(text.endsWith("\n…")).toBe(true);
  });

  test("shows only the first lines of a tall value", () => {
    const lines = prettyStateValue(Array.from({ length: 40 }, (_, index) => index)).split("\n");
    expect(lines).toHaveLength(STATE_VALUE_LINES + 1);
    expect(lines.at(-1)).toBe(`… ${42 - STATE_VALUE_LINES} more lines`);
  });

  test("falls back to a preview for a cyclic value", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(prettyStateValue(cyclic)).toContain("[Circular]");
  });
});
