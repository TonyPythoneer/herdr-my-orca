import { AGENT } from "./../../agent-catalog.js";
import { PANE_HEADER__AGENT_LOGO_ICON_DEFAULT_SIZE_PX, PANE_HEADER__STATUS_ICON_DEFAULT_SIZE_PX, PANE_HEADER__STATUS_ICON_SIZE_PX, PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS } from "./../../pane-header.js";
import { themeColor } from "./../../theme-color.js";
import { AGENT_STATUS } from "./../../agent-status.js";
import { AGENT_STATUS__COLORS } from "./../../agent-status-colors.js";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "./../../config/definitions/product-assets.js";
import { div, image, svg } from "gpui-kit";

const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const BLOCKED_ICON = `${ASSET_DIR}message-circle-question.svg`;
const WORKING_ICON = `${ASSET_DIR}agent-working-spinner.svg`;
const box = (size) => div().size(size).flex_none().flex().items_center().justify_center();
const dot = (size, inner, color) => box(size).child(div().size(inner).rounded_full().flex_none().bg(color));
function statusIcon(status, size = 12, colors = AGENT_STATUS__COLORS) {
	const c = colors ?? AGENT_STATUS__COLORS;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg(BLOCKED_ICON).size(size).flex_none().text_color(c.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg(WORKING_ICON).size(8).flex_none().text_color(c.working).spin(PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS));
	return dot(size, 8, status === AGENT_STATUS.done ? c.done : c.idle);
}
const THEME_TINTED_PROGRAM_LOGO = "mono";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";
const AGENTS_WITH_ORIGINAL_LOGO_COLORS =                 new Set([
	AGENT.omp,
	DROID,
	KILO
]);
const AGENT_LOGO_ICONS = {
	[AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
	[AGENT.omp]: `${ASSET_DIR}omp.svg`,
	[AGENT.gemini]: `${ASSET_DIR}gemini.png`,
	[AGENT.cursor]: `${ASSET_DIR}cursor.png`,
	[AGENT.grok]: `${ASSET_DIR}grok.png`,
	[AGENT.qoder]: `${ASSET_DIR}qoder.png`,
	[AGENT.hermes]: `${ASSET_DIR}hermes.png`,
	[AGENT["dsh-tui"]]: `${ASSET_DIR}dsh.png`,
	[DROID]: `${ASSET_DIR}droid.svg`,
	[KILO]: `${ASSET_DIR}kilo.svg`,
	[AIDER]: `${ASSET_DIR}aider.svg`
};
const maskLogoIcon = (path, size, theme) => svg(path).size(size).flex_none().text_color(themeColor(theme.muted));
const imageLogoIcon = (path, size) => image(path).w(size).h(size).flex_none();
function catalogLogoIcon(app, icon, size, theme) {
	const catalog = AGENT_LOGO_ICONS[app];
	if (catalog === THEME_TINTED_PROGRAM_LOGO) return icon ? maskLogoIcon(icon, size, theme) : null;
	return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !catalog.endsWith(".svg") ? imageLogoIcon(catalog, size) : maskLogoIcon(catalog, size, theme);
}
function agentLogoIcon(term, size = 13, theme) {
	const app = term?.report?.app;
	const icon = term?.program?.icon;
	if (app && AGENT_LOGO_ICONS[app]) return catalogLogoIcon(app, icon, size, theme);
	if (!icon) return null;
	return term?.program?.tint ? maskLogoIcon(icon, size, theme) : imageLogoIcon(icon, size);
}

export { ASSET_DIR, agentLogoIcon, statusIcon };
