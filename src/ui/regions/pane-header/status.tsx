import type { Color, Length, NativeElement } from "gpui-kit";
import { AGENT } from "@/config/definitions/agent-catalog";
import {
  PANE_HEADER__AGENT_LOGO_ICON_DEFAULT_SIZE_PX,
  PANE_HEADER__STATUS_ICON_DEFAULT_SIZE_PX,
  PANE_HEADER__STATUS_ICON_SIZE_PX,
  PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS,
} from "@/config/ui-settings/pane-header";
import { themeColor } from "@/ui/runtime/theme-color";
import { AGENT_STATUS } from "@/config/definitions/agent-status";
import { AGENT_STATUS__COLORS } from "@/config/ui-settings/agent-status-colors";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/config/definitions/product-assets";
import type { TerminalInfo } from "@/stores/agent/agent-group-membership";

export const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;

export type StatusPalette = {
  blocked: Color;
  working: Color;
  done: Color;
  idle: Color;
};

export type LogoIconTheme = { muted: string };

const BLOCKED_ICON = `${ASSET_DIR}message-circle-question.svg`;
const WORKING_ICON = `${ASSET_DIR}agent-working-spinner.svg`;

const box = (size: Length, child: NativeElement): NativeElement => (
  <div size={size} flex_none flex items_center justify_center>
    {child}
  </div>
);
const dot = (size: Length, inner: Length, color: Color): NativeElement =>
  box(size, <div size={inner} rounded_full flex_none bg={color} />);

export function statusIcon(
  status: string | null | undefined,
  size: Length = PANE_HEADER__STATUS_ICON_DEFAULT_SIZE_PX,
  colors: StatusPalette | null = AGENT_STATUS__COLORS,
  { iconSizePx = PANE_HEADER__STATUS_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const c = colors ?? AGENT_STATUS__COLORS;
  if (status === AGENT_STATUS.blocked) {
    return box(size, <svg path={BLOCKED_ICON} size={size} flex_none text_color={c.blocked} />);
  }
  if (status === AGENT_STATUS.working) {
    return box(
      size,
      <svg
        path={WORKING_ICON}
        size={iconSizePx}
        flex_none
        text_color={c.working}
        spin={PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS}
      />,
    );
  }
  return dot(size, iconSizePx, status === AGENT_STATUS.done ? c.done : c.idle);
}

const THEME_TINTED_PROGRAM_LOGO = "mono";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";

const AGENTS_WITH_ORIGINAL_LOGO_COLORS = new Set([AGENT.omp, DROID, KILO]);
const AGENT_LOGO_ICONS: Record<string, string> = {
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
  [AIDER]: `${ASSET_DIR}aider.svg`,
};

const maskLogoIcon = (path: string, size: Length, theme: LogoIconTheme): NativeElement => (
  <svg path={path} size={size} flex_none text_color={themeColor(theme.muted)} />
);
const imageLogoIcon = (path: string, size: Length): NativeElement => (
  <img path={path} w={size} h={size} flex_none />
);

function catalogLogoIcon(
  app: string,
  icon: string | null | undefined,
  size: Length,
  theme: LogoIconTheme,
): NativeElement | null {
  const catalog = AGENT_LOGO_ICONS[app];
  if (catalog === THEME_TINTED_PROGRAM_LOGO) return icon ? maskLogoIcon(icon, size, theme) : null;
  return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !catalog.endsWith(".svg")
    ? imageLogoIcon(catalog, size)
    : maskLogoIcon(catalog, size, theme);
}

type AgentTerm = Pick<TerminalInfo, "report" | "program">;

export function agentLogoIcon(
  term: AgentTerm | null | undefined,
  size: Length = PANE_HEADER__AGENT_LOGO_ICON_DEFAULT_SIZE_PX,
  theme: LogoIconTheme,
): NativeElement | null {
  const app = term?.report?.app;
  const icon = term?.program?.icon;
  if (app && AGENT_LOGO_ICONS[app]) return catalogLogoIcon(app, icon, size, theme);
  if (!icon) return null;
  return term?.program?.tint ? maskLogoIcon(icon, size, theme) : imageLogoIcon(icon, size);
}
