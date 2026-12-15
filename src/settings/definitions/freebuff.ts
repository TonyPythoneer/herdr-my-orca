import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import { PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_SVG } from "@/settings/definitions/product-assets";
export const FREEBUFF__APP_ID = "freebuff";
export const FREEBUFF__AGENT_NAME = "FreeBuff CLI";
export const FREEBUFF__TERMINAL_LABEL = "freebuff";
export const FREEBUFF__HOMEPAGE = "https://github.com/CodebuffAI/freebuff#quick-start";
export const FREEBUFF__ICON_PATH = PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_SVG;
export const FREEBUFF__RUN = ["zsh", "-lic", "exec freebuff"] as const;
export const FREEBUFF__GO_TO_COMMAND = `${MOD__CORE_ID}.header--freebuff-go-to`;
export const FREEBUFF__IMPORT_COMMAND = `${MOD__CORE_ID}.header--freebuff-import-from-clipboard`;
export const FREEBUFF__PALETTE_ENTRIES = [
  {
    title: "Go to Freebuff with a script in paste",
    command: FREEBUFF__GO_TO_COMMAND,
    group: "Usage",
    words: "open freebuff usage page copy export script tokens console clipboard",
  },
  {
    title: "Import Freebuff Stats from Clipboard",
    command: FREEBUFF__IMPORT_COMMAND,
    group: "Usage",
    words: "freebuff share import clipboard usage tokens stats save",
  },
];
