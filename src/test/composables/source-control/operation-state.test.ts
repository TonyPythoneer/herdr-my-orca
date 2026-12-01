import { expect, it } from "vite-plus/test";
import {
  beginOperation,
  endOperation,
  type OperationState,
} from "../../../../src/composables/source-control/operation-state.js";

const idle = (): OperationState => ({ busy: false, busyReason: null, note: "old" });

it("beginning clears the note and only replaces the reason when one is given", () => {
  const state = idle();
  beginOperation(state, "Push in progress…");
  expect(state).toEqual({ busy: true, busyReason: "Push in progress…", note: null });
  state.note = "again";
  beginOperation(state);
  expect(state).toEqual({ busy: true, busyReason: "Push in progress…", note: null });
});

it("ending releases the busy flag and its reason", () => {
  const state = { busy: true, busyReason: "x", note: null };
  endOperation(state);
  expect(state).toEqual({ busy: false, busyReason: null, note: null });
});
