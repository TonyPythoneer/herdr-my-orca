import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { defineState } from "@/app/stores/shared-state";
import {
  inspectSharedStates,
  setSharedStateFromJson,
} from "@/vite-plus/inject/observability/shared-state-inspection";

const counter = defineState<number>("inspection.counter", {
  init: () => 7,
  parse: (raw) => (typeof raw === "number" ? raw : undefined),
});

function installHost(initial: unknown) {
  const values = new Map<string, unknown>([[counter.key, initial]]);
  vi.stubGlobal("__herdrShared", (key: string) => values.get(key));
  return values;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inspectSharedStates", () => {
  test.each([
    { name: "a valid value", raw: 3, value: "3", parsed: true },
    { name: "a corrupt value", raw: "oops", value: '"oops"', parsed: false },
    { name: "a missing value", raw: undefined, value: "undefined", parsed: false },
  ])("reports $name", ({ raw, value, parsed }) => {
    installHost(raw);
    const row = inspectSharedStates().find((entry) => entry.key === counter.key);
    expect(row).toEqual({ key: counter.key, value: { value }, parsed });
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
  ])("$name", ({ key, json, written }) => {
    const writes: unknown[][] = [];
    const reason = setSharedStateFromJson(key, json, (...args) => writes.push(args));
    expect(writes).toEqual(written === undefined ? [] : [[counter.key, written]]);
    expect(reason === undefined).toBe(written !== undefined);
  });
});
