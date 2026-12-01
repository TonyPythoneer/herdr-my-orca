import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { worktreeFacts } from "../../../../src/services/worktrees/worktree-context-menu.js";

it("worktree availability keeps explicit link state and otherwise follows Git classification", () => {
  assert.deepEqual(worktreeFacts({ linked: true }, null), { linked: true, repo: true });
  assert.deepEqual(worktreeFacts({ linked: false }, "main"), { linked: false, repo: true });
  assert.deepEqual(worktreeFacts({}, "linked"), { linked: true, repo: true });
  assert.deepEqual(worktreeFacts({}, "main"), { linked: false, repo: true });
  assert.deepEqual(worktreeFacts({}, null), { linked: false, repo: false });
});
