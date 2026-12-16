import type { Color } from "gpui-kit";
import { AGENT } from "@/settings/definitions/agent-catalog";
import { resolveAgentLogo, type AgentLogo } from "@/app/components/agent-logo";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import type { TerminalInfo } from "@/app/stores/agent/agent-group-membership";

export const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;

export type StatusPalette = {
  blocked: Color;
  working: Color;
  done: Color;
  idle: Color;
};

export const BLOCKED_ICON = `${ASSET_DIR}message-circle-question.svg`;
export const WORKING_ICON = `${ASSET_DIR}agent-working-spinner.svg`;

const THEME_TINTED_PROGRAM_LOGO = "mono";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";

const AGENT_LOGO_ICONS: Record<string, string> = {
  [AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
  [AGENT.omp]: `${ASSET_DIR}omp.svg`,
  [AGENT.gemini]: `${ASSET_DIR}gemini.svg`,
  [AGENT.cursor]: `${ASSET_DIR}cursor.svg`,
  [AGENT.grok]: `${ASSET_DIR}grok.svg`,
  [AGENT.qoder]: `${ASSET_DIR}qoder.svg`,
  [AGENT.hermes]: `${ASSET_DIR}hermes.svg`,
  [AGENT["dsh-tui"]]: `${ASSET_DIR}dsh.svg`,
  [DROID]: `${ASSET_DIR}droid.svg`,
  [KILO]: `${ASSET_DIR}kilo.svg`,
  [AIDER]: `${ASSET_DIR}aider.svg`,
};

export type AgentTerm = Pick<TerminalInfo, "report" | "program">;

export type AgentLogoSource = AgentLogo;
export function agentLogoSource(term: AgentTerm | null | undefined): AgentLogo | null {
  return resolveAgentLogo({
    app: term?.report?.app,
    programIcon: term?.program?.icon,
    programTinted: Boolean(term?.program?.tint),
    catalog: AGENT_LOGO_ICONS,
  });
}
