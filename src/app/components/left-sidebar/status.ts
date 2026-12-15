import type { Color } from "gpui-kit";
import { AGENT_STATUS__COLORS } from "@/settings/ui-settings/agent-status-colors";

export type StatusColors = Partial<Record<string, Color>>;

export const DEFAULT_COLORS: Record<string, Color> = AGENT_STATUS__COLORS;

export const statusColor = (colors: StatusColors, key: string) =>
  colors[key] ?? DEFAULT_COLORS[key];
