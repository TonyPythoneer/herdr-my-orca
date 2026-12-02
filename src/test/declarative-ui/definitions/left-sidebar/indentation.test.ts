import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET,
  WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP,
  PROJECT_GROUP_HEADER_BASE_PADDING,
  getEdgeAlignedWorktreeCardPaddingLeft,
  getFolderWorkspaceCardContentIndent,
  getFolderWorkspaceCardSurfaceOffset,
  getFolderWorkspaceRowGeometry,
  getProjectGroupHeaderPaddingLeft,
  getWorktreeCardContentIndent,
  getWorktreeCardSurfaceOffset,
} from "../../../../declarative-ui/definitions/left-sidebar/indentation.js";

test("worktree hierarchy constants derive from the tree indent and card surface offset", () => {
  assert.equal(WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP, 20);
  assert.equal(WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET, 14);
  assert.equal(PROJECT_GROUP_HEADER_BASE_PADDING, 10);
});

test("project group header padding steps per depth and clamps to six levels", () => {
  assert.equal(getProjectGroupHeaderPaddingLeft(0), 10);
  assert.equal(getProjectGroupHeaderPaddingLeft(2), 30);
  assert.equal(getProjectGroupHeaderPaddingLeft(2.7), 30);
  assert.equal(getProjectGroupHeaderPaddingLeft(9), 70);
  assert.equal(getProjectGroupHeaderPaddingLeft(-3), 10);
  assert.equal(getProjectGroupHeaderPaddingLeft(Number.NaN), 10);
  assert.equal(getProjectGroupHeaderPaddingLeft(undefined), 10);
});

test("worktree card content indent adds worktree hierarchy and the grouped title anchor", () => {
  assert.equal(getWorktreeCardContentIndent({ isGrouped: false, worktreeHierarchyDepth: 2 }), 36);
  assert.equal(getWorktreeCardContentIndent({ isGrouped: false }), 0);
  assert.equal(
    getWorktreeCardContentIndent({ isGrouped: true, groupDepth: 1, worktreeHierarchyDepth: 1 }),
    20 + 3 + 18,
  );
});

test("folder workspace content aligns to the parent group label, never below depth zero", () => {
  assert.equal(getFolderWorkspaceCardContentIndent({ groupDepth: 2 }), 23);
  assert.equal(getFolderWorkspaceCardContentIndent({ groupDepth: 0 }), 13);
  assert.equal(getFolderWorkspaceCardContentIndent({}), 13);
});

test("worktree surface offset steps with grouped depth only", () => {
  assert.equal(getWorktreeCardSurfaceOffset({ isGrouped: true, groupDepth: 2 }), 20);
  assert.equal(getWorktreeCardSurfaceOffset({ isGrouped: false, groupDepth: 2 }), 0);
});

test("folder surface offset is capped so the edge-aligned card keeps its minimum content padding", () => {
  assert.equal(getFolderWorkspaceCardSurfaceOffset({ isGrouped: true, groupDepth: 2 }), 17);
  assert.equal(getFolderWorkspaceCardSurfaceOffset({ isGrouped: true, groupDepth: 0 }), 0);
});

test("edge-aligned card padding is reduced by the status indicator column and never drops below the minimum padding", () => {
  assert.equal(getEdgeAlignedWorktreeCardPaddingLeft(0), 2);
  assert.equal(getEdgeAlignedWorktreeCardPaddingLeft(20), 16);
  assert.equal(getEdgeAlignedWorktreeCardPaddingLeft(20, true), 8);
  assert.equal(getEdgeAlignedWorktreeCardPaddingLeft(5, true), 2);
});

test("folder workspace row geometry uses the compact anchor under the new card style", () => {
  assert.deepEqual(
    getFolderWorkspaceRowGeometry({
      experimentalNewWorktreeCardStyle: true,
      isFolderBackedWorkspaceChild: true,
      groupDepth: 2,
    }),
    { surfaceOffset: 10, cardContentIndent: 13 },
  );
});

test("folder workspace row geometry aligns to the folder label under the legacy card style", () => {
  assert.deepEqual(
    getFolderWorkspaceRowGeometry({
      isFolderBackedWorkspaceChild: true,
      groupDepth: 2,
    }),
    { surfaceOffset: 17, cardContentIndent: 6 },
  );
});

test("ordinary grouped rows subtract their surface offset from the content indent", () => {
  assert.deepEqual(
    getFolderWorkspaceRowGeometry({ isGrouped: true, groupDepth: 1, worktreeHierarchyDepth: 1 }),
    { surfaceOffset: 10, cardContentIndent: 31 },
  );
  assert.deepEqual(getFolderWorkspaceRowGeometry({}), { surfaceOffset: 0, cardContentIndent: 0 });
});
