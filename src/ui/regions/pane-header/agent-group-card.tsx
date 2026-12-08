import { PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG } from "@/config/definitions/product-assets";
import {
  PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX,
  PANE_AGENT_GROUP__POPUP_ID,
} from "@/config/definitions/ui-ids/pane-agent-group-ids";
import { PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX } from "@/config/definitions/ui-ids/pane-header-ids";
import type { Color, NativeElement } from "gpui-kit";
import {
  agentGroupSections,
  type AgentGroupMembership,
  type AgentGroupStatus,
  type TerminalInfo,
} from "@/stores/agent/agent-group-membership";
import { agentLogoIcon, statusIcon, type StatusPalette } from "@/ui/regions/pane-header/status";
import {
  PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX,
  PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX,
  PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_ROW_GAP_PX,
  PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX,
  PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX,
  PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX,
  PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX,
  PANE_HEADER__AGENT_GROUP_STACK_GAP_PX,
  PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT,
  PANE_HEADER__BORDER_WIDTH_PX,
  PANE_HEADER__ICON_SIZE_PX,
} from "@/config/ui-settings/pane-header";

export type AgentGroupTheme = StatusPalette & {
  surface: Color;
  foreground: Color;
  border: Color;
  muted: Color;
};

export type AgentGroupPalette = {
  ghost: Color;
  chip: Color;
  muted: Color;
  white: Color;
  rowHover: Color;
};

export type AgentGroupChipInput = {
  pane: string;
  agentGroup: AgentGroupMembership;
  t: AgentGroupTheme;
  palette: AgentGroupPalette;
  onOpen: () => void;
  chipHeightPx?: number;
  iconSizePx?: number;
};

export type AgentGroupCardInput = {
  agentGroup: AgentGroupMembership;
  t: AgentGroupTheme;
  palette: AgentGroupPalette;
  onSelectMember: (address: string) => void;
};

const GROUP_WORD: Record<AgentGroupStatus, string> = {
  blocked: "need you",
  working: "working",
  done: "done",
  idle: "idle",
};

const BUTTON_ROLE = "button";
const WORKFLOW_ICON = PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG;

export const titleOf = (m: TerminalInfo): string =>
  m.title?.trim() || m.report?.app || m.program?.name || m.address;

export function agentGroupChip({
  pane,
  agentGroup,
  t,
  palette,
  onOpen,
  chipHeightPx = PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX,
  iconSizePx = PANE_HEADER__ICON_SIZE_PX,
}: AgentGroupChipInput): NativeElement {
  const groups = agentGroupSections(agentGroup);
  const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
  return (
    <h_flex
      id={`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`}
      h={chipHeightPx}
      px={PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX}
      gap={PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX}
      items_center
      flex_none
      rounded={PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX}
      border_1
      border_color={palette.ghost}
      bg={palette.chip}
      text_color={palette.muted}
      hover={(s) => s.bg(palette.ghost).text_color(palette.white)}
      cursor_pointer
      tooltip={`Orchestration: ${label}`}
      role={BUTTON_ROLE}
      accessibility_label={`Show orchestration: ${label}`}
      on_click={(_e, cx) => {
        cx.stop_propagation();
        onOpen();
      }}
    >
      <svg path={WORKFLOW_ICON} size={iconSizePx} flex_none />
      {agentGroup.managing.length > 0 && (
        <div text_size={PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX}>
          {String(agentGroup.managing.length)}
        </div>
      )}
      {groups.map((g) => (
        <h_flex gap={PANE_HEADER__AGENT_GROUP_STACK_GAP_PX} items_center flex_none>
          {statusIcon(g.status, iconSizePx, t)}
          {agentStack(g.members, t)}
        </h_flex>
      ))}
    </h_flex>
  );
}

export function agentStack(
  members: TerminalInfo[],
  t: AgentGroupTheme,
  { slotSizePx = PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX }: { slotSizePx?: number } = {},
): NativeElement {
  const shown = members.slice(0, PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT);
  return (
    <h_flex items_center flex_none>
      {shown.map((m, i) => (
        <div
          size={slotSizePx}
          rounded_full
          flex
          items_center
          justify_center
          bg={t.surface}
          ml={i > 0 ? -PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX : undefined}
        >
          {agentLogoIcon(m, PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX, t)}
        </div>
      ))}
      {members.length > shown.length && (
        <div
          ml={PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX}
          text_size={PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX}
          text_color={t.muted}
        >
          {`+${members.length - shown.length}`}
        </div>
      )}
    </h_flex>
  );
}

function agentGroupCardHeading(
  t: AgentGroupTheme,
  {
    headerHeightPx = PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX,
  }: { headerHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={headerHeightPx}
      flex_none
      px={PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX}
      items_center
      border_b={PANE_HEADER__BORDER_WIDTH_PX}
      border_color={t.border}
      text_size={PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX}
      font_medium
    >
      Orchestration
    </h_flex>
  );
}

export function agentGroupCard({
  agentGroup,
  t,
  palette,
  onSelectMember,
}: AgentGroupCardInput): NativeElement {
  const allSections: Array<[string, TerminalInfo[]]> = [
    ["Managing", agentGroup.managing],
    ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []],
  ];
  const sections = allSections.filter(([, rows]) => rows.length > 0);

  return (
    <v_flex id={PANE_AGENT_GROUP__POPUP_ID} w_full bg={t.surface} text_color={t.foreground}>
      {agentGroupCardHeading(t)}
      {sections.map(([title, rows]) => (
        <v_flex
          pt={PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX}
          pb={PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX}
        >
          <h_flex
            px={PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX}
            pb={PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX}
            gap={PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX}
            items_center
          >
            <div
              text_size={PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX}
              font_semibold
              text_color={t.muted}
            >
              {title.toUpperCase()}
            </div>
            <div
              text_size={PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX}
              font_semibold
              text_color={t.muted}
            >
              {String(rows.length)}
            </div>
          </h_flex>
          {rows.map((m) => agentGroupRow(m, t, palette, onSelectMember))}
        </v_flex>
      ))}
    </v_flex>
  );
}

function agentGroupRow(
  m: TerminalInfo,
  t: AgentGroupTheme,
  palette: AgentGroupPalette,
  onSelectMember: (address: string) => void,
  { rowHeightPx = PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX }: { rowHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      id={`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`}
      h={rowHeightPx}
      w_full
      pl={PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX}
      pr={PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX}
      gap={PANE_HEADER__AGENT_GROUP_ROW_GAP_PX}
      items_center
      cursor_pointer
      hover={(s) => s.bg(palette.rowHover)}
      role={BUTTON_ROLE}
      accessibility_label={`${titleOf(m)} - ${m.status}`}
      on_click={(_e, cx) => {
        cx.stop_propagation();
        onSelectMember(m.address);
      }}
    >
      {statusIcon(m.status, PANE_HEADER__ICON_SIZE_PX, t)}
      {agentLogoIcon(m, PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX, t)}
      <div min_w={0} flex_1 truncate text_size={PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX}>
        {titleOf(m)}
      </div>
    </h_flex>
  );
}
