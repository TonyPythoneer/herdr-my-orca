const SIDEBAR_TREE_INDENT = 18;
const FLUSH_CARD_CONTENT_PULLBACK = 4;
const NEW_CARD_STYLE_STATUS_LANE_EXTRA_PULLBACK = 8;
const FLUSH_CARD_MIN_CONTENT_INSET = 2;
const WORKTREE_CARD_SURFACE_MARGIN = 4;
const LEGACY_STATUS_LANE_WIDTH = 16;
const WORKTREE_CARD_BORDER_WIDTH = 1;
const LINEAGE_IMMEDIATE_PARENT_STEP = 20;
const LINEAGE_CHILDREN_INLINE_OFFSET = 14;
const GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET = 3;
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
function getFolderWorkspaceCardSurfaceInset({ isGrouped, groupDepth }) {
	const maxSurfaceInset = getFolderWorkspaceCardContentIndent({ groupDepth }) - 4 - 2;
	return Math.min(getWorktreeCardSurfaceInset({
		isGrouped,
		groupDepth
	}), Math.max(0, maxSurfaceInset));
}
function getWorktreeCardSurfaceInset({ isGrouped, groupDepth }) {
	return isGrouped ? getProjectGroupHeaderPaddingLeft(groupDepth) - 10 : 0;
}
function getFlushWorktreeCardPaddingLeft(contentIndent, applyNewCardStyleStatusLaneOffset = false) {
	return contentIndent > 0 ? Math.max(2, contentIndent - (4 + (applyNewCardStyleStatusLaneOffset ? 8 : 0))) : 2;
}
function getFolderWorkspaceRowGeometry({ experimentalNewWorktreeCardStyle, isFolderBackedWorkspaceChild, isGrouped, groupDepth, lineageDepth }) {
	if (experimentalNewWorktreeCardStyle && isFolderBackedWorkspaceChild) {
		const parentGroupDepth = Math.max(0, clampDepth(groupDepth) - 1);
		const contentAnchor = getWorktreeCardContentIndent({
			isGrouped: true,
			groupDepth: parentGroupDepth,
			lineageDepth: 0
		});
		const surfaceInset = getWorktreeCardSurfaceInset({
			isGrouped: true,
			groupDepth: parentGroupDepth
		});
		return {
			surfaceInset,
			cardContentIndent: Math.max(0, contentAnchor - surfaceInset)
		};
	}
	const contentIndent = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardContentIndent({ groupDepth }) : getWorktreeCardContentIndent({
		isGrouped,
		groupDepth,
		lineageDepth
	});
	const surfaceInset = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardSurfaceInset({
		isGrouped: true,
		groupDepth
	}) : getWorktreeCardSurfaceInset({
		isGrouped,
		groupDepth
	});
	return {
		surfaceInset,
		cardContentIndent: Math.max(0, contentIndent - surfaceInset)
	};
}

export { FLUSH_CARD_CONTENT_PULLBACK, FLUSH_CARD_MIN_CONTENT_INSET, LEGACY_STATUS_LANE_WIDTH, LINEAGE_CHILDREN_INLINE_OFFSET, LINEAGE_IMMEDIATE_PARENT_STEP, NEW_CARD_STYLE_STATUS_LANE_EXTRA_PULLBACK, PROJECT_GROUP_HEADER_BASE_PADDING, SIDEBAR_TREE_INDENT, WORKTREE_CARD_BORDER_WIDTH, WORKTREE_CARD_SURFACE_MARGIN, getFlushWorktreeCardPaddingLeft, getFolderWorkspaceCardContentIndent, getFolderWorkspaceCardSurfaceInset, getFolderWorkspaceRowGeometry, getProjectGroupHeaderPaddingLeft, getWorktreeCardContentIndent, getWorktreeCardSurfaceInset };
