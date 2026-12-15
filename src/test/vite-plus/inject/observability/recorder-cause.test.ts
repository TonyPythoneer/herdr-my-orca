import { expect, test } from "vite-plus/test";
import {
  getObservationRecording,
  observeInvalidationRequest,
  observeStoreAction,
} from "@/vite-plus/inject/observability/recorder";

function lastInvalidationTarget(): unknown {
  return getObservationRecording()
    .events.filter((event) => event.kind === "invalidation.request")
    .at(-1)?.target;
}

test("an invalidation inside a store action records that action as its cause", () => {
  const context = {};
  observeStoreAction("src/app/stores/example.ts#save", () =>
    observeInvalidationRequest("src/app/example.ts#L1:C1", context, () => undefined),
  );
  expect(lastInvalidationTarget()).toEqual({
    kind: "invalidation-callsite",
    sourceId: "src/app/example.ts#L1:C1",
    causeActionId: "src/app/stores/example.ts#save",
  });

  observeInvalidationRequest("src/app/example.ts#L2:C1", context, () => undefined);
  expect(lastInvalidationTarget()).toEqual({
    kind: "invalidation-callsite",
    sourceId: "src/app/example.ts#L2:C1",
  });
});
