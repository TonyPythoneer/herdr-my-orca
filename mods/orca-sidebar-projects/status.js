import { AGENT_STATUS } from "./agent-status.js";
import { AGENT_STATUS__COLORS } from "./agent-status-colors.js";
import { div, svg } from "gpui-kit";

                                        
const STATUS_COLORS = AGENT_STATUS__COLORS;
const box = (size) => div().size(size).flex_none().flex().items_center().justify_center();
const dot = (size, inner, color) => box(size).child(div().size(inner).rounded_full().flex_none().bg(color));
function statusMark(status, size = 12, colors = STATUS_COLORS) {
	const c = colors ?? STATUS_COLORS;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg("mods/orca-assets/message-circle-question.svg").size(size).flex_none().text_color(c.blocked ?? STATUS_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg("mods/orca-assets/agent-working-spinner.svg").size(12).flex_none().text_color(c.working ?? STATUS_COLORS.working).spin(1e3));
	const emerald = status === AGENT_STATUS.done || status === AGENT_STATUS.idle;
	return dot(size, 8, emerald ? c.done ?? STATUS_COLORS.done : STATUS_COLORS.idle);
}
function agentStateMark(status, colors = STATUS_COLORS) {
	const c = colors ?? STATUS_COLORS;
	const size = 10, inner = 6;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg("mods/orca-assets/message-circle-question.svg").size(size).flex_none().text_color(c.blocked ?? STATUS_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg("mods/orca-assets/agent-working-spinner.svg").size(inner).flex_none().text_color(c.working ?? STATUS_COLORS.working).spin(1e3));
	if (status === AGENT_STATUS.done) return box(size).child(svg("mods/orca-assets/circle-check.svg").size(size).flex_none().text_color(c.done ?? STATUS_COLORS.done));
	return dot(size, inner, c[status] ?? c.idle ?? STATUS_COLORS[status] ?? STATUS_COLORS.idle);
}

export { STATUS_COLORS, agentStateMark, statusMark };
