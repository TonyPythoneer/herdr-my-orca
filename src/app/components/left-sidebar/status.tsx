import {
  PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
} from "@/settings/definitions/product-assets";
import { type Color, type NativeElement } from "gpui-kit";
import { AGENT_STATUS } from "@/settings/definitions/agent-status";
import { AGENT_STATUS__COLORS } from "@/settings/ui-settings/agent-status-colors";

export type StatusColors = Partial<Record<string, Color>>;

const DEFAULT_COLORS: Record<string, Color> = AGENT_STATUS__COLORS;

const statusColor = (colors: StatusColors, key: string) => colors[key] ?? DEFAULT_COLORS[key];

const box = (size: number, child: NativeElement) => (
  <div size={size} flex_none flex items_center justify_center>
    {child}
  </div>
);

const dot = (size: number, inner: number, color: Color) =>
  box(size, <div size={inner} rounded_full flex_none bg={color} />);

export function statusIcon(
  status: string | null,
  size = 12,
  colors: StatusColors | null = DEFAULT_COLORS,
  { spinnerSizePx = 12 }: { spinnerSizePx?: number } = {},
) {
  const c = colors ?? DEFAULT_COLORS;
  if (status === AGENT_STATUS.blocked) {
    return box(
      size,
      <svg
        path={PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG}
        size={size}
        flex_none
        text_color={statusColor(c, "blocked")}
      />,
    );
  }
  if (status === AGENT_STATUS.working) {
    return box(
      size,
      <svg
        path={PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG}
        size={spinnerSizePx}
        flex_none
        text_color={statusColor(c, "working")}
        spin={1000}
      />,
    );
  }
  const emerald = status === AGENT_STATUS.done || status === AGENT_STATUS.idle;
  return dot(size, 8, emerald ? statusColor(c, "done") : DEFAULT_COLORS.idle);
}

export function agentStateIcon(status: string, colors: StatusColors | null = DEFAULT_COLORS) {
  const c = colors ?? DEFAULT_COLORS;
  const size = 10,
    inner = 6;
  if (status === AGENT_STATUS.blocked) {
    return box(
      size,
      <svg
        path={PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG}
        size={size}
        flex_none
        text_color={c.blocked ?? DEFAULT_COLORS.blocked}
      />,
    );
  }
  if (status === AGENT_STATUS.working) {
    return box(
      size,
      <svg
        path={PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG}
        size={inner}
        flex_none
        text_color={c.working ?? DEFAULT_COLORS.working}
        spin={1000}
      />,
    );
  }
  if (status === AGENT_STATUS.done) {
    return box(
      size,
      <svg
        path={PRODUCT_ASSET__CIRCLE_CHECK_SVG}
        size={size}
        flex_none
        text_color={c.done ?? DEFAULT_COLORS.done}
      />,
    );
  }
  return dot(size, inner, c[status] ?? c.idle ?? DEFAULT_COLORS[status] ?? DEFAULT_COLORS.idle);
}
