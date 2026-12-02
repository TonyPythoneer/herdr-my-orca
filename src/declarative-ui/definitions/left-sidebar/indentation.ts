import {
  SIDEBAR_TREE__INDENT_PX,
  EDGE_ALIGNED_CARD__CONTENT_INDENTATION_REDUCTION_PX,
  NEW_CARD_STYLE_STATUS_INDICATOR_COLUMN__EXTRA_INDENTATION_REDUCTION_PX,
  EDGE_ALIGNED_CARD__MIN_CONTENT_PADDING_PX,
  WORKTREE_CARD__SURFACE_MARGIN_PX,
  LEGACY_STATUS_LANE__WIDTH_PX,
  WORKTREE_CARD__BORDER_WIDTH_PX,
} from "../../../config/ui-settings/left-sidebar-indentation.js";

const PROJECT_WORKTREE_CARD_EXTRA_INDENT = 2;
const HEADER_ICON_SLOT = 16;
const HEADER_ICON_GAP = 6;
const CARD_ROW_GAP = 2;
export const WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP =
  SIDEBAR_TREE__INDENT_PX + PROJECT_WORKTREE_CARD_EXTRA_INDENT;
export const WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET =
  WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP -
  WORKTREE_CARD__SURFACE_MARGIN_PX -
  EDGE_ALIGNED_CARD__MIN_CONTENT_PADDING_PX;
const GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET =
  HEADER_ICON_SLOT +
  HEADER_ICON_GAP -
  (WORKTREE_CARD__SURFACE_MARGIN_PX +
    WORKTREE_CARD__BORDER_WIDTH_PX +
    LEGACY_STATUS_LANE__WIDTH_PX +
    CARD_ROW_GAP -
    EDGE_ALIGNED_CARD__CONTENT_INDENTATION_REDUCTION_PX);
export const PROJECT_GROUP_HEADER_BASE_PADDING = 10;
const PROJECT_GROUP_HEADER_INDENT = 10;
const MAX_PROJECT_GROUP_HEADER_DEPTH = 6;

export type RowDepths = {
  isGrouped?: boolean;
  groupDepth?: number;
  worktreeHierarchyDepth?: number;
};
export type FolderRowInput = {
  experimentalNewWorktreeCardStyle?: boolean;
  isFolderBackedWorkspaceChild?: boolean;
  isGrouped?: boolean;
  groupDepth?: number;
  worktreeHierarchyDepth?: number;
};

const clampDepth = (d: number | undefined): number =>
  Math.max(0, Math.floor(typeof d === "number" && Number.isFinite(d) ? d : 0));

export function getProjectGroupHeaderPaddingLeft(depth: number | undefined): number {
  return (
    PROJECT_GROUP_HEADER_BASE_PADDING +
    Math.min(clampDepth(depth), MAX_PROJECT_GROUP_HEADER_DEPTH) * PROJECT_GROUP_HEADER_INDENT
  );
}

export function getWorktreeCardContentIndent({
  isGrouped,
  groupDepth,
  worktreeHierarchyDepth,
}: RowDepths): number {
  const worktreeHierarchyIndent = clampDepth(worktreeHierarchyDepth) * SIDEBAR_TREE__INDENT_PX;
  return isGrouped
    ? getProjectGroupHeaderPaddingLeft(groupDepth) +
        GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET +
        worktreeHierarchyIndent
    : worktreeHierarchyIndent;
}

export function getFolderWorkspaceCardContentIndent({
  groupDepth,
}: {
  groupDepth?: number;
}): number {
  const parentGroupDepth = Math.max(0, clampDepth(groupDepth) - 1);
  return (
    getProjectGroupHeaderPaddingLeft(parentGroupDepth) + GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET
  );
}

export function getFolderWorkspaceCardSurfaceOffset({ isGrouped, groupDepth }: RowDepths): number {
  const contentAnchor = getFolderWorkspaceCardContentIndent({ groupDepth });
  const maxSurfaceOffset =
    contentAnchor - WORKTREE_CARD__SURFACE_MARGIN_PX - EDGE_ALIGNED_CARD__MIN_CONTENT_PADDING_PX;
  return Math.min(
    getWorktreeCardSurfaceOffset({ isGrouped, groupDepth }),
    Math.max(0, maxSurfaceOffset),
  );
}

export function getWorktreeCardSurfaceOffset({ isGrouped, groupDepth }: RowDepths): number {
  return isGrouped
    ? getProjectGroupHeaderPaddingLeft(groupDepth) - PROJECT_GROUP_HEADER_BASE_PADDING
    : 0;
}

export function getEdgeAlignedWorktreeCardPaddingLeft(
  contentIndent: number,
  applyNewCardStyleStatusIndicatorColumnOffset = false,
): number {
  const indentationReduction =
    EDGE_ALIGNED_CARD__CONTENT_INDENTATION_REDUCTION_PX +
    (applyNewCardStyleStatusIndicatorColumnOffset
      ? NEW_CARD_STYLE_STATUS_INDICATOR_COLUMN__EXTRA_INDENTATION_REDUCTION_PX
      : 0);
  return contentIndent > 0
    ? Math.max(EDGE_ALIGNED_CARD__MIN_CONTENT_PADDING_PX, contentIndent - indentationReduction)
    : EDGE_ALIGNED_CARD__MIN_CONTENT_PADDING_PX;
}

export function getFolderWorkspaceRowGeometry({
  experimentalNewWorktreeCardStyle,
  isFolderBackedWorkspaceChild,
  isGrouped,
  groupDepth,
  worktreeHierarchyDepth,
}: FolderRowInput): { surfaceOffset: number; cardContentIndent: number } {
  if (experimentalNewWorktreeCardStyle && isFolderBackedWorkspaceChild) {
    const parentGroupDepth = Math.max(0, clampDepth(groupDepth) - 1);
    const contentAnchor = getWorktreeCardContentIndent({
      isGrouped: true,
      groupDepth: parentGroupDepth,
      worktreeHierarchyDepth: 0,
    });
    const surfaceOffset = getWorktreeCardSurfaceOffset({
      isGrouped: true,
      groupDepth: parentGroupDepth,
    });
    return { surfaceOffset, cardContentIndent: Math.max(0, contentAnchor - surfaceOffset) };
  }

  const contentIndent = isFolderBackedWorkspaceChild
    ? getFolderWorkspaceCardContentIndent({ groupDepth })
    : getWorktreeCardContentIndent({ isGrouped, groupDepth, worktreeHierarchyDepth });
  const surfaceOffset = isFolderBackedWorkspaceChild
    ? getFolderWorkspaceCardSurfaceOffset({ isGrouped: true, groupDepth })
    : getWorktreeCardSurfaceOffset({ isGrouped, groupDepth });
  return { surfaceOffset, cardContentIndent: Math.max(0, contentIndent - surfaceOffset) };
}
