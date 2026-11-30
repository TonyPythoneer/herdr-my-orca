import { TAB_DRAG__EDGE_ZONE_RATIO } from "./tab-drag-policy.js";

                                        
function edgeZone(panel, point, tabBarHeight) {
	const tabBarBottom = panel.top + tabBarHeight;
	if (point.y < tabBarBottom) return null;
	const localX = point.x - panel.left;
	const horizontalEdge = panel.width * TAB_DRAG__EDGE_ZONE_RATIO;
	if (localX < horizontalEdge) return "left";
	if (localX > panel.width - horizontalEdge) return "right";
	const bodyHeight = Math.max(0, panel.height - tabBarHeight);
	if (bodyHeight <= 0) return null;
	const bodyLocalY = point.y - tabBarBottom;
	const verticalEdge = bodyHeight * TAB_DRAG__EDGE_ZONE_RATIO;
	if (bodyLocalY < verticalEdge) return "up";
	if (bodyLocalY > bodyHeight - verticalEdge) return "down";
	const toLeft = localX;
	const toRight = panel.width - localX;
	const toUp = bodyLocalY;
	const toDown = bodyHeight - bodyLocalY;
	if (Math.min(toLeft, toRight) <= Math.min(toUp, toDown)) return toLeft <= toRight ? "left" : "right";
	return toUp <= toDown ? "up" : "down";
}

export { edgeZone };
