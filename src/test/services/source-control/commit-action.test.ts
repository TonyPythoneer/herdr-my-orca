import { expect, it } from "vite-plus/test";
import type { Entry } from "../../../../src/services/source-control/change-status.js";
import { commitActionFor } from "../../../../src/services/source-control/commit-action.js";

const file = (section: Entry["section"]): Entry => ({
  path: "a",
  section,
  status: "M",
  fresh: false,
  add: 0,
  del: 0,
});
const base = { message: "", busy: false, busyReason: null };

it("conflicts block committing before anything else except a running operation", () => {
  expect(
    commitActionFor({ ...base, files: [file("conflicts"), file("staged")], message: "m" }),
  ).toMatchObject({
    disabled: true,
    reason: "Resolve conflicts before committing",
  });
  expect(
    commitActionFor({ ...base, files: [], busy: true, busyReason: "Push in progress…" }),
  ).toMatchObject({
    reason: "Push in progress…",
  });
});

it("staged files need a message and unstaged files offer Stage All", () => {
  expect(commitActionFor({ ...base, files: [file("staged")], message: " m " })).toMatchObject({
    kind: "commit",
    disabled: false,
  });
  expect(commitActionFor({ ...base, files: [file("staged")] }).reason).toBe(
    "Enter a commit message to commit",
  );
  expect(commitActionFor({ ...base, files: [file("changes")] })).toMatchObject({
    kind: "stage",
    label: "Stage All",
    disabled: false,
  });
  expect(commitActionFor({ ...base, files: [] }).reason).toBe("Stage at least one file to commit");
});
