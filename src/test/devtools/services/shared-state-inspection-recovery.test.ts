import { afterEach, expect, test, vi } from "vite-plus/test";
import { defineState } from "@/app/stores/shared-state";
import { inspectSharedStates } from "@/devtools/services/shared-state-inspection";

const good = defineState<number>("inspection-recovery.good", {
  init: () => 1,
  parse: (raw) => (typeof raw === "number" ? raw : undefined),
});
const bad = defineState<number>("inspection-recovery.bad", {
  init: () => 2,
  parse: () => {
    throw new Error("parse exploded");
  },
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([{ name: "a throwing parser" }, { name: "a throwing host read" }])(
  "one bad store does not poison the rest ($name)",
  ({ name }) => {
    vi.stubGlobal("__herdrShared", (key: string) => {
      if (name === "a throwing host read" && key === bad.key) throw new Error("read exploded");
      if (key === good.key) return 5;
      if (key === bad.key) return 6;
      return undefined;
    });
    const rows = inspectSharedStates();
    const goodRow = rows.find((entry) => entry.key === good.key);
    const badRow = rows.find((entry) => entry.key === bad.key);
    expect(goodRow?.summary).toBe("5");
    expect(goodRow?.parsed).toBe(true);
    expect(badRow?.parsed).toBe(false);
    expect(badRow?.summary).toBe("error");
    expect(badRow?.value.value).toContain("exploded");
    expect(rows.length).toBeGreaterThan(2);
  },
);
