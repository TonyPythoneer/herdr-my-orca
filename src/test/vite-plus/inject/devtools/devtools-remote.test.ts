import { expect, test } from "vite-plus/test";
import type { ComponentTreeSnapshot } from "@/vite-plus/inject/observability/component-tree";
import { isRemoteDevtools, pickTracker } from "@/vite-plus/inject/devtools/devtools-remote";

const tree: ComponentTreeSnapshot = {
  revision: 1,
  views: [],
  droppedViews: 0,
  picker: { enabled: false, candidates: [], droppedCandidates: 0 },
};
const first = { seq: 3, reference: { runtimeInstanceId: 1, renderId: 2, nodeId: 3 } };
const second = { seq: 4, reference: { runtimeInstanceId: 1, renderId: 5, nodeId: 6 } };

test.for([
  {
    name: "the pick present when DevTools opens is ignored",
    picks: [first],
    consume: false,
    pinned: [],
  },
  {
    name: "a later pick becomes a pinned candidate",
    picks: [first, second],
    consume: false,
    pinned: [second.reference],
  },
  {
    name: "a repeated pick is not re-applied after it is consumed",
    picks: [first, second, second],
    consume: true,
    pinned: [],
  },
  {
    name: "an older pick never replaces a newer one",
    picks: [second, first],
    consume: false,
    pinned: [],
  },
  {
    name: "no pick at all leaves the picker alone",
    picks: [undefined, undefined],
    consume: false,
    pinned: [],
  },
])("$name", ({ picks, consume, pinned }) => {
  const tracker = pickTracker();
  for (const [index, pick] of picks.entries()) {
    tracker.update(pick);
    if (consume && index === picks.length - 2) tracker.consume();
  }
  expect(tracker.apply(tree).picker.candidates).toEqual(
    pinned.map((reference) => ({ reference, pinned: true })),
  );
});

test.for([
  { props: { remote: true }, expected: true },
  { props: { remote: "true" }, expected: false },
  { props: {}, expected: false },
  { props: undefined, expected: false },
])("isRemoteDevtools($props) is $expected", ({ props, expected }) => {
  expect(isRemoteDevtools(props)).toBe(expected);
});
