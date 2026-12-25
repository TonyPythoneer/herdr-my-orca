import { PRODUCT_ASSET__DEEPAI_CODE_SVG } from "@/settings/definitions/product-assets";

export const DEEPAI_CODE__APP_ID = "deepai-code";
export const DEEPAI_CODE__AGENT_NAME = "DeepAI Code Chat";
export const DEEPAI_CODE__TERMINAL_LABEL = "deepai-code";
export const DEEPAI_CODE__HOMEPAGE = "https://www.npmjs.com/package/deepai-code";
export const DEEPAI_CODE__RUN = ["zsh", "-lic", "exec deepai-code chat"] as const;
export const DEEPAI_CODE__RECEIVER_LABEL = "deepai-code•chat";
export const DEEPAI_CODE__ICON_PATH = PRODUCT_ASSET__DEEPAI_CODE_SVG;
export const DEEPAI_CODE__USAGE_NAME = "DeepAI Code";
export const DEEPAI_CODE__SESSIONS_DIR = ".deepai-code/userdata/deepai/pi/deepai/sessions";
export const DEEPAI_CODE__MODELS_FILE = ".deepai-code/userdata/deepai/pi/deepai/models.json";
const DEEPAI_CODE__MODEL_SCRIPT = `echo "Starting $1..."; id=$(deepai-code chat -p "say ok" --model "$1" --output-format json | sed -n 's/.*"threadId":"\\([^"]*\\)".*/\\1/p' | head -n 1); if [ -n "$id" ]; then exec deepai-code chat --resume "$id"; else echo "Could not start deepai-code with $1"; exit 1; fi`;

export function deepaiCodeModelRun(model: string): string[] {
  return ["zsh", "-lic", DEEPAI_CODE__MODEL_SCRIPT, "zsh", model];
}
