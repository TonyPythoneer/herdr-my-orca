const PROJECT_WORKTREE_CARD_EXTRA_INDENT = 2;
const CARD_ROW_GAP = 2;
const WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP = 18 + PROJECT_WORKTREE_CARD_EXTRA_INDENT;
const WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET = WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP - 4 - 2;
const GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET = 22 - (4 + 1 + 16 + CARD_ROW_GAP - 4);
const PROJECT_GROUP_HEADER_BASE_PADDING = 10;
const PROJECT_GROUP_HEADER_INDENT = 10;
const MAX_PROJECT_GROUP_HEADER_DEPTH = 6;
const clampDepth = (d) => Math.max(0, Math.floor(typeof d === "number" && Number.isFinite(d) ? d : 0));
function getProjectGroupHeaderPaddingLeft(depth) {
	return 10 + Math.min(clampDepth(depth), MAX_PROJECT_GROUP_HEADER_DEPTH) * PROJECT_GROUP_HEADER_INDENT;
}
function getWorktreeCardContentIndent({ isGrouped, groupDepth, lineageDepth }) {
	const lineageIndent = clampDepth(lineageDepth) * 18;
	return isGrouped ? getProjectGroupHeaderPaddingLeft(groupDepth) + GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET + lineageIndent : lineageIndent;
}
function getFolderWorkspaceCardContentIndent({ groupDepth }) {
	return getProjectGroupHeaderPaddingLeft(Math.max(0, clampDepth(groupDepth) - 1)) + GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET;
}
function getFolderWorkspaceCardSurfaceOffset({ isGrouped, groupDepth }) {
	const maxSurfaceOffset = getFolderWorkspaceCardContentIndent({ groupDepth }) - 4 - 2;
	return Math.min(getWorktreeCardSurfaceOffset({
		isGrouped,
		groupDepth
	}), Math.max(0, maxSurfaceOffset));
}
function getWorktreeCardSurfaceOffset({ isGrouped, groupDepth }) {
	return isGrouped ? getProjectGroupHeaderPaddingLeft(groupDepth) - 10 : 0;
}
function getEdgeAlignedWorktreeCardPaddingLeft(contentIndent, applyNewCardStyleStatusLaneOffset = false) {
	const pullback = 4 + (applyNewCardStyleStatusLaneOffset ? 8 : 0);
	return contentIndent > 0 ? Math.max(2, contentIndent - pullback) : 2;
}
function getFolderWorkspaceRowGeometry({ experimentalNewWorktreeCardStyle, isFolderBackedWorkspaceChild, isGrouped, groupDepth, lineageDepth }) {
	if (experimentalNewWorktreeCardStyle && isFolderBackedWorkspaceChild) {
		const parentGroupDepth = Math.max(0, clampDepth(groupDepth) - 1);
		const contentAnchor = getWorktreeCardContentIndent({
			isGrouped: true,
			groupDepth: parentGroupDepth,
			lineageDepth: 0
		});
		const surfaceOffset = getWorktreeCardSurfaceOffset({
			isGrouped: true,
			groupDepth: parentGroupDepth
		});
		return {
			surfaceOffset,
			cardContentIndent: Math.max(0, contentAnchor - surfaceOffset)
		};
	}
	const contentIndent = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardContentIndent({ groupDepth }) : getWorktreeCardContentIndent({
		isGrouped,
		groupDepth,
		lineageDepth
	});
	const surfaceOffset = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardSurfaceOffset({
		isGrouped: true,
		groupDepth
	}) : getWorktreeCardSurfaceOffset({
		isGrouped,
		groupDepth
	});
	return {
		surfaceOffset,
		cardContentIndent: Math.max(0, contentIndent - surfaceOffset)
	};
}

export { PROJECT_GROUP_HEADER_BASE_PADDING, WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET, WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP, getEdgeAlignedWorktreeCardPaddingLeft, getFolderWorkspaceCardContentIndent, getFolderWorkspaceCardSurfaceOffset, getFolderWorkspaceRowGeometry, getProjectGroupHeaderPaddingLeft, getWorktreeCardContentIndent, getWorktreeCardSurfaceOffset };
