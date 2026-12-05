import { TAB_DRAG__EDGE_ZONE_RATIO } from "../../../config/system-settings/tab-drag-policy.js";

export type Zone = "left" | "right" | "up" | "down";
export type Box = { left: number; top: number; width: number; height: number };

export function edgeZone(
  tabBarBox: Box,
  point: { x: number; y: number },
  tabBarHeight: number,
): Zone | null {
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
  const horizontal = Math.min(toLeft, toRight);
  const vertical = Math.min(toUp, toDown);
  if (horizontal <= vertical) return toLeft <= toRight ? "left" : "right";
  return toUp <= toDown ? "up" : "down";
}
