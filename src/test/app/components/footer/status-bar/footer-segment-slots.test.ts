import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { hostState, resetHostState } from "@/test/support/header-test-host";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/support/header-test-host")).herdr(),
);

import {
  hideFooterSegment,
  resizeFooterSegment,
  showFooterSegment,
} from "@/app/components/footer/status-bar/footer-segment-slots";

afterEach(() => {
  resetHostState();
});

test("segment helpers address the named layout slot and ignore invalid sizes", () => {
  const calls: Array<[string, unknown]> = [];
  hostState.run = (name, args) => calls.push([name, args]);
  hideFooterSegment("bottom-ports");
  showFooterSegment("bottom-ports");
  resizeFooterSegment("bottom-ports", 44);
  resizeFooterSegment("bottom-ports", Number.NaN);
  resizeFooterSegment("bottom-ports", -1);
  assert.deepEqual(calls, [
    ["layout.hide", { id: "bottom-ports" }],
    ["layout.resize", { id: "right-region", px: 141 }],
    ["layout.show", { id: "bottom-ports" }],
    ["layout.resize", { id: "right-region", px: 186 }],
    ["layout.resize", { id: "bottom-ports", px: 44 }],
  ]);
});

test("hiding and showing a right slot resyncs the right region exactly once each", () => {
  const calls: Array<[string, unknown]> = [];
  hostState.run = (name, args) => calls.push([name, args]);
  hideFooterSegment("bottom-ports");
  hideFooterSegment("bottom-ports");
  showFooterSegment("bottom-ports");
  showFooterSegment("bottom-ports");
  assert.deepEqual(
    calls.filter(([, args]) => (args as { id?: string }).id === "right-region"),
    [
      ["layout.resize", { id: "right-region", px: 141 }],
      ["layout.resize", { id: "right-region", px: 186 }],
    ],
  );
});
