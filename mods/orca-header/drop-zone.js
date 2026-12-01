import { TAB_DRAG__EDGE_ZONE_RATIO } from "./tab-drag-policy.js";

                                        
function edgeZone(tabBarBox, point, tabBarHeight) {
	const tabBarBottom = tabBarBox.top + tabBarHeight;
	if (point.y < tabBarBottom) return null;
	const localX = point.x - tabBarBox.left;
	const horizontalEdge = tabBarBox.width * TAB_DRAG__EDGE_ZONE_RATIO;
	if (localX < horizontalEdge) return "left";
	if (localX > tabBarBox.width - horizontalEdge) return "right";
	const bodyHeight = Math.max(0, tabBarBox.height - tabBarHeight);
	if (bodyHeight <= 0) return null;
	const bodyLocalY = point.y - tabBarBottom;
	const verticalEdge = bodyHeight * TAB_DRAG__EDGE_ZONE_RATIO;
	if (bodyLocalY < verticalEdge) return "up";
	if (bodyLocalY > bodyHeight - verticalEdge) return "down";
	const toLeft = localX;
	const toRight = tabBarBox.width - localX;
	const toUp = bodyLocalY;
	const toDown = bodyHeight - bodyLocalY;
	if (Math.min(toLeft, toRight) <= Math.min(toUp, toDown)) return toLeft <= toRight ? "left" : "right";
	return toUp <= toDown ? "up" : "down";
}

export { edgeZone };
