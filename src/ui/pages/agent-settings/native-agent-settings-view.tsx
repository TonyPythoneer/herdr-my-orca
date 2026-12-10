import { Scrollbar, type ColorTokens, type ScrollHandle } from "gpui-base";
import type { Context, NativeElement } from "gpui-kit";
import { FREEBUFF__ICON_PATH, FREEBUFF__TERMINAL_LABEL } from "@/config/definitions/freebuff";
import { AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX } from "@/config/ui-settings/agent-settings/agent-settings-page-layout";
import { formatArgv } from "@/stores/agent/state";
import { logoIcon } from "@/ui/components/logo-icon";
import { monoFont, type PartsTheme } from "@/ui/pages/agent-settings/parts";
import type { AgentSettingRow } from "@/ui/pages/agent-settings/agent-settings-types";

export type AgentButtonOptions = {
  disabled?: boolean;
  height?: number;
  px?: number;
  primary?: boolean;
  color?: ColorTokens["foreground"];
  size?: number;
};

export function agentButton(
  id: string,
  label: string,
  onActivate: (event: unknown, cx: Context) => void,
  options: AgentButtonOptions = {},
) {
  return (
    <Button
      id={id}
      disabled={Boolean(options.disabled)}
      h={options.height ?? 28}
      px={options.px ?? 10}
      gap={6}
      flex_none
      items_center
      justify_center
      rounded={6}
      border_1
      border_color={options.primary ? $theme.accent : $theme.border}
      bg={options.primary ? $theme.solid : "#00000000"}
      text_size={options.size ?? 12}
      font_medium
      text_color={options.primary ? $theme.solid_foreground : (options.color ?? $theme.foreground)}
      cursor_pointer={!options.disabled}
      hover={
        options.disabled ? undefined : (s) => s.bg(options.primary ? $theme.solid : $theme.hover)
      }
      opacity={options.disabled ? 0.45 : undefined}
      role="button"
      accessibility_label={label}
      tooltip={label}
      on_click={options.disabled ? undefined : (event, cx) => onActivate(event, cx)}
    >
      {label}
    </Button>
  );
}

type AgentCatalogProps = {
  id: string;
  viewport: number | null;
  scroll: ScrollHandle;
  rows: NativeElement[];
};

const stopScrollWheel = (_event: unknown, cx: Context) => cx.stop_propagation();

export function agentCatalog({ id, viewport, scroll, rows }: AgentCatalogProps): NativeElement {
  const scrolling = viewport !== null;
  return (
    <div
      w_full
      flex_none
      relative
      rounded={10}
      border_1
      border_color={$theme.border}
      bg={$theme.surface}
      overflow_hidden
      h={viewport ?? undefined}
      on_scroll_wheel={scrolling ? stopScrollWheel : undefined}
    >
      <v_flex
        id={id}
        track_scroll={scroll}
        w_full
        pl={10}
        pr={18}
        absolute={scrolling}
        inset_0={scrolling}
        overflow_y_scroll={scrolling}
      >
        {rows}
      </v_flex>
      {viewport ? Scrollbar.vertical(id).absolute().inset_0() : null}
    </div>
  );
}

export function unofficialAgentRow(
  toggle: NativeElement,
  { logoBoxSizePx = 32 }: { logoBoxSizePx?: number } = {},
): NativeElement {
  const mono = monoFont();
  return (
    <div w_full flex_none rounded={10} border_1 border_color={$theme.border} bg={$theme.surface}>
      <h_flex
        w_full
        h={AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX - 12}
        my={6}
        px={18}
        gap={12}
        items_center
      >
        <h_flex
          w={logoBoxSizePx}
          h={logoBoxSizePx}
          flex_none
          items_center
          justify_center
          rounded={8}
          border_1
          border_color={$theme.border}
        >
          {logoIcon({ name: FREEBUFF__TERMINAL_LABEL, icon: FREEBUFF__ICON_PATH }, 18)}
        </h_flex>
        <v_flex flex_1 min_w={0} gap={3}>
          <div text_size={13} font_medium text_color={$theme.foreground}>
            {FREEBUFF__TERMINAL_LABEL}
          </div>
          <div min_w={0} truncate font_family={mono} text_size={11} text_color={$theme.muted}>
            {FREEBUFF__TERMINAL_LABEL}
          </div>
        </v_flex>
        {toggle}
      </h_flex>
    </div>
  );
}

export function agentCommandLine(row: AgentSettingRow, quiet: boolean): NativeElement {
  const mono = monoFont();
  const effective = formatArgv(row.run);
  const commandText = (text: string) => (
    <div
      min_w={0}
      truncate
      font_family={mono}
      text_size={11}
      text_color={$theme.muted}
      opacity={quiet ? 0.45 : undefined}
    >
      {text}
    </div>
  );
  if (!row.customized || !row.defaultCmd) return commandText(effective);
  return (
    <h_flex min_w={0} gap={6} opacity={quiet ? 0.45 : undefined}>
      <div flex_none font_family={mono} text_size={11} text_color={$theme.dim} line_through>
        {formatArgv(row.defaultCmd)}
      </div>
      {row.override && (
        <>
          <div flex_none text_size={11} text_color={$theme.dim}>
            →
          </div>
          {commandText(effective)}
        </>
      )}
    </h_flex>
  );
}
