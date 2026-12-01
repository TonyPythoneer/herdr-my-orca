import { PRODUCT_ASSET__FREEBUFF_ORCA_TAB_DROPDOWN_PNG } from "./config/definitions/product-assets.js";

const FREEBUFF__APP_ID = "freebuff";
const FREEBUFF__AGENT_NAME = "FreeBuff CLI";
const FREEBUFF__TERMINAL_LABEL = "freebuff";
const FREEBUFF__HOMEPAGE = "https://github.com/CodebuffAI/freebuff#quick-start";
const FREEBUFF__ICON_PATH = PRODUCT_ASSET__FREEBUFF_ORCA_TAB_DROPDOWN_PNG;
const FREEBUFF__RUN = [
	"zsh",
	"-lic",
	"exec freebuff"
];

export { FREEBUFF__AGENT_NAME, FREEBUFF__APP_ID, FREEBUFF__HOMEPAGE, FREEBUFF__ICON_PATH, FREEBUFF__RUN, FREEBUFF__TERMINAL_LABEL };
