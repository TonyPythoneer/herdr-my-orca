import { PRODUCT_ASSET__WORKFLOW_ORCA_PANE_HEADER_SVG } from "./../../config/definitions/product-assets.js";
import { PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX, PANE_AGENT_GROUP__POPUP_ID } from "./../../pane-agent-group-ids.js";
import { PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX } from "./../../pane-header-ids.js";
import { agentGroupSections } from "./../../composables/agent-group/agent-group-membership.js";
import { agentLogoIcon, statusIcon } from "./status.js";
import { PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX, PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX, PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX, PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX, PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX, PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX, PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_ROW_GAP_PX, PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX, PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX, PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX, PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX, PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX, PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX, PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX, PANE_HEADER__AGENT_GROUP_STACK_GAP_PX, PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT, PANE_HEADER__BORDER_WIDTH_PX, PANE_HEADER__ICON_SIZE_PX } from "./../../pane-header.js";
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";

const GROUP_WORD = {
	blocked: "need you",
	working: "working",
	done: "done",
	idle: "idle"
};
const BUTTON_ROLE = "button";
const WORKFLOW_ICON = PRODUCT_ASSET__WORKFLOW_ORCA_PANE_HEADER_SVG;
const titleOf = (m) => m.title?.trim() || m.report?.app || m.program?.name || m.address;
function agentGroupChip({ pane, agentGroup, t, palette, onOpen }) {
	const groups = agentGroupSections(agentGroup);
	const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
	return h_flex().id(`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`).h(22).px(5).gap(4).items_center().flex_none().rounded(4).border_1().border_color(palette.ghost).bg(palette.chip).text_color(palette.muted).hover((s) => s.bg(palette.ghost).text_color(palette.white)).cursor_pointer().tooltip(`Orchestration: ${label}`).role(BUTTON_ROLE).accessibility_label(`Show orchestration: ${label}`).on_click((_e, cx) => {
		cx.stop_propagation();
		onOpen();
	}).child(svg(WORKFLOW_ICON).size(12).flex_none()).when(agentGroup.managing.length > 0, (el) => el.child(div().text_size(11).child(String(agentGroup.managing.length)))).children(groups.map((g) => h_flex().gap(2).items_center().flex_none().child(statusIcon(g.status, 12, t)).child(agentStack(g.members, t))));
}
function agentStack(members, t) {
	const shown = members.slice(0, 3);
	return h_flex().items_center().flex_none().children(shown.map((m, i) => {
		const logoIcon = agentLogoIcon(m, 13, t);
		const slot = div().size(16).rounded_full().flex().items_center().justify_center().bg(t.surface).when(i > 0, (el) => el.ml(-6));
		return logoIcon ? slot.child(logoIcon) : slot;
	})).when(members.length > shown.length, (el) => el.child(div().ml(2).text_size(10).text_color(t.muted).child(`+${members.length - shown.length}`)));
}
function agentGroupCardHeading(t) {
	return h_flex().h(36).flex_none().px(12).items_center().border_b(1).border_color(t.border).child(div().text_size(12).font_medium().child("Orchestration"));
}
function agentGroupCard({ agentGroup, t, palette, onSelectMember }) {
	const sections = [["Managing", agentGroup.managing], ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []]].filter(([, rows]) => rows.length > 0);
	return v_flex().id(PANE_AGENT_GROUP__POPUP_ID).w_full().bg(t.surface).text_color(t.foreground).child(agentGroupCardHeading(t)).children(sections.map(([title, rows]) => v_flex().pt(12).pb(6).child(h_flex().px(12).pb(6).gap(6).items_center().child(div().text_size(10).font_semibold().text_color(t.muted).child(title.toUpperCase())).child(div().text_size(10).font_semibold().text_color(t.muted).child(String(rows.length)))).children(rows.map((m) => agentGroupRow(m, t, palette, onSelectMember)))));
}
function agentGroupRow(m, t, palette, onSelectMember) {
	const logoIcon = agentLogoIcon(m, 13, t);
	const row = h_flex().id(`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`).h(24).w_full().pl(12).pr(6).gap(4).items_center().cursor_pointer().hover((s) => s.bg(palette.rowHover)).role(BUTTON_ROLE).accessibility_label(`${titleOf(m)} - ${m.status}`).on_click((_e, cx) => {
		cx.stop_propagation();
		onSelectMember(m.address);
	}).child(statusIcon(m.status, 12, t));
	return (logoIcon ? row.child(logoIcon) : row).child(div().min_w(0).flex_1().truncate().text_size(12).child(titleOf(m)));
}

export { agentGroupCard, agentGroupChip, agentStack, titleOf };
