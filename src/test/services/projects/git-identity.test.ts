import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { reviewFromPullRequests } from "../../../../src/services/projects/git-identity";

const pr = (over: Record<string, unknown>) => ({
  number: 1,
  title: "t",
  state: "open",
  head: { repo: { owner: { login: "Me" } } },
  ...over,
});

it("picks the open pull request of the head owner, case-insensitively", () => {
  const list = [pr({ number: 1, state: "closed" }), pr({ number: 2 }), pr({ number: 3 })];
  assert.deepEqual(reviewFromPullRequests(list, "me"), { number: 2, title: "t", state: "open" });
});

it("reports merged and draft states and the html url", () => {
  assert.equal(
    reviewFromPullRequests([pr({ merged_at: "x", state: "closed" })], "me")?.state,
    "merged",
  );
  assert.equal(reviewFromPullRequests([pr({ draft: true })], "me")?.state, "draft");
  assert.equal(reviewFromPullRequests([pr({ html_url: "u" })], "me")?.url, "u");
});

it("ignores other owners and numberless entries", () => {
  assert.equal(
    reviewFromPullRequests([pr({ head: { repo: { owner: { login: "x" } } } })], "me"),
    null,
  );
  assert.equal(reviewFromPullRequests([pr({ number: undefined })], "me"), null);
});
