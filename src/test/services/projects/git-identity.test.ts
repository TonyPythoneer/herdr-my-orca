import assert from "node:assert/strict";
import { it, test } from "vite-plus/test";
import {
  reviewChecksStatusFromResponse,
  reviewFromPullRequests,
} from "../../../../src/services/projects/git-identity";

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

test.each([
  ["SUCCESS", "success"],
  ["FAILURE", "failure"],
  ["ERROR", "failure"],
  ["PENDING", "pending"],
  ["EXPECTED", "pending"],
  ["NEUTRAL", "unavailable"],
] as const)("maps GitHub check rollup %s", (state, expected) => {
  assert.equal(
    reviewChecksStatusFromResponse({
      data: { repository: { pullRequest: { statusCheckRollup: { state } } } },
    }),
    expected,
  );
});

it("distinguishes no checks from unavailable check data", () => {
  assert.equal(
    reviewChecksStatusFromResponse({
      data: { repository: { pullRequest: { statusCheckRollup: null } } },
    }),
    "none",
  );
  assert.equal(reviewChecksStatusFromResponse({ errors: [] }), "unavailable");
});
