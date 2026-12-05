import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { hostState, resetHostState } from "../../../support/header-test-host.js";

vi.mock("../../../stubs/herdr.ts", async () =>
  (await import("../../../support/header-test-host.js")).herdr(),
);

import {
  hideFooterSegment,
  resizeFooterSegment,
  showFooterSegment,
} from "../../../../ui/regions/bottom-status-bar/footer-segment-slots.js";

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
    ["layout.show", { id: "bottom-ports" }],
    ["layout.resize", { id: "bottom-ports", px: 44 }],
  ]);
});
