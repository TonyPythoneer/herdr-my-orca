import { AGENT_STATUS } from "./agent-status.js";
import { AGENT_STATUS__COLORS } from "./agent-status-colors.js";
import { div, svg } from "gpui-kit";

                                        
const DEFAULT_COLORS = AGENT_STATUS__COLORS;
const box = (size) => div().size(size).flex_none().flex().items_center().justify_center();
const dot = (size, inner, color) => box(size).child(div().size(inner).rounded_full().flex_none().bg(color));
function statusIcon(status, size = 12, colors = DEFAULT_COLORS) {
	const c = colors ?? DEFAULT_COLORS;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg("mods/orca-assets/message-circle-question.svg").size(size).flex_none().text_color(c.blocked ?? DEFAULT_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg("mods/orca-assets/agent-working-spinner.svg").size(12).flex_none().text_color(c.working ?? DEFAULT_COLORS.working).spin(1e3));
	const emerald = status === AGENT_STATUS.done || status === AGENT_STATUS.idle;
	return dot(size, 8, emerald ? c.done ?? DEFAULT_COLORS.done : DEFAULT_COLORS.idle);
}
function agentStateIcon(status, colors = DEFAULT_COLORS) {
	const c = colors ?? DEFAULT_COLORS;
	const size = 10, inner = 6;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg("mods/orca-assets/message-circle-question.svg").size(size).flex_none().text_color(c.blocked ?? DEFAULT_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg("mods/orca-assets/agent-working-spinner.svg").size(inner).flex_none().text_color(c.working ?? DEFAULT_COLORS.working).spin(1e3));
	if (status === AGENT_STATUS.done) return box(size).child(svg("mods/orca-assets/circle-check.svg").size(size).flex_none().text_color(c.done ?? DEFAULT_COLORS.done));
	return dot(size, inner, c[status] ?? c.idle ?? DEFAULT_COLORS[status] ?? DEFAULT_COLORS.idle);
}

export { agentStateIcon, statusIcon };
