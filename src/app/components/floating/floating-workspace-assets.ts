import type { Color } from "gpui-kit";
import type { AgentInfo } from "herdr";
import {
  PRODUCT_ASSET__AIDER_SVG,
  PRODUCT_ASSET__CURSOR_SVG,
  PRODUCT_ASSET__DROID_SVG,
  PRODUCT_ASSET__DSH_SVG,
  PRODUCT_ASSET__GEMINI_SVG,
  PRODUCT_ASSET__GROK_SVG,
  PRODUCT_ASSET__HERMES_SVG,
  PRODUCT_ASSET__KILO_SVG,
  PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__OMP_SVG,
  PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__QODER_SVG,
  PRODUCT_ASSET__TERMINAL_SQUARE_SVG,
} from "@/settings/definitions/product-assets";
import { AGENT } from "@/settings/definitions/agent-catalog";
import { resolveAgentLogo, type AgentLogo } from "@/app/components/agent-logo";

export const IDLE_ALPHA = "66";
export const LIST_BAR_ALPHA = "99";
export const ROW_HOVER: Color = "#4040402e";
export const TERMINAL_ICON = PRODUCT_ASSET__TERMINAL_SQUARE_SVG;
export const MINIMIZE_ICON = PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG;
export const PLUS_ICON = PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG;
export const THEME_TINTED_PROGRAM_LOGO = "mono";
export const SVG_EXTENSION = ".svg";
export const DROID = "droid";
export const KILO = "kilo";
export const AIDER = "aider";
export const FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS: Readonly<Partial<Record<string, string>>> = {
  [AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
  [AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
  [AGENT.gemini]: PRODUCT_ASSET__GEMINI_SVG,
  [AGENT.cursor]: PRODUCT_ASSET__CURSOR_SVG,
  [AGENT.grok]: PRODUCT_ASSET__GROK_SVG,
  [AGENT.qoder]: PRODUCT_ASSET__QODER_SVG,
  [AGENT.hermes]: PRODUCT_ASSET__HERMES_SVG,
  [AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_SVG,
  [DROID]: PRODUCT_ASSET__DROID_SVG,
  [KILO]: PRODUCT_ASSET__KILO_SVG,
  [AIDER]: PRODUCT_ASSET__AIDER_SVG,
};

export const withAlpha = (color: Color, alpha: string): Color => `${color}${alpha}`;

export const agentTitle = (a: AgentInfo): string =>
  a.title?.trim() || a.app || a.program?.name || "Agent";

export function agentRowLabel(a: AgentInfo): string {
  return `${agentTitle(a)} — ${a.status} — ${a.app || a.program?.name || "agent"}, ${a.space_name || a.space || "space"}, ${a.tab_name || `tab ${a.tab_index}`}`;
}

export function agentLogo(a: AgentInfo): AgentLogo | null {
  return resolveAgentLogo({
    app: a.app,
    programIcon: a.program?.icon,
    programTinted: Boolean(a.program?.tint),
    catalog: FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS,
  });
}
