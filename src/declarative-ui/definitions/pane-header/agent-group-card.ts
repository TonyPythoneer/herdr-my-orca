import { PRODUCT_ASSET__WORKFLOW_ORCA_PANE_HEADER_SVG } from "../../../config/definitions/product-assets.js";
import {
  PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX,
  PANE_AGENT_GROUP__POPUP_ID,
} from "../../../config/definitions/ui-ids/pane-agent-group-ids.js";
import { PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX } from "../../../config/definitions/ui-ids/pane-header-ids.js";
import { div, svg, type Color, type NativeElement } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  agentGroupSections,
  type AgentGroupMembership,
  type AgentGroupStatus,
  type TerminalInfo,
} from "../../../composables/agent-group/agent-group-membership.js";
import { agentLogoIcon, statusIcon, type StatusPalette } from "./status.js";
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
} from "../../../config/ui-settings/pane-header.js";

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
const WORKFLOW_ICON = PRODUCT_ASSET__WORKFLOW_ORCA_PANE_HEADER_SVG;

export const titleOf = (m: TerminalInfo): string =>
  m.title?.trim() || m.report?.app || m.program?.name || m.address;

export function agentGroupChip({
  pane,
  agentGroup,
  t,
  palette,
  onOpen,
}: AgentGroupChipInput): NativeElement {
  const groups = agentGroupSections(agentGroup);
  const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
  return h_flex()
    .id(`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`)
    .h(PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX)
    .px(PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX)
    .gap(PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX)
    .items_center()
    .flex_none()
    .rounded(PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX)
    .border_1()
    .border_color(palette.ghost)
    .bg(palette.chip)
    .text_color(palette.muted)
    .hover((s) => s.bg(palette.ghost).text_color(palette.white))
    .cursor_pointer()
    .tooltip(`Orchestration: ${label}`)
    .role(BUTTON_ROLE)
    .accessibility_label(`Show orchestration: ${label}`)
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onOpen();
    })
    .child(svg(WORKFLOW_ICON).size(PANE_HEADER__ICON_SIZE_PX).flex_none())

    .when(agentGroup.managing.length > 0, (el) =>
      el.child(
        div()
          .text_size(PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX)
          .child(String(agentGroup.managing.length)),
      ),
    )
    .children(
      groups.map((g) =>
        h_flex()
          .gap(PANE_HEADER__AGENT_GROUP_STACK_GAP_PX)
          .items_center()
          .flex_none()
          .child(statusIcon(g.status, PANE_HEADER__ICON_SIZE_PX, t))
          .child(agentStack(g.members, t)),
      ),
    );
}

export function agentStack(members: TerminalInfo[], t: AgentGroupTheme): NativeElement {
  const shown = members.slice(0, PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT);
  return h_flex()
    .items_center()
    .flex_none()
    .children(
      shown.map((m, i) => {
        const logoIcon = agentLogoIcon(m, PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX, t);
        const slot = div()
          .size(PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX)
          .rounded_full()
          .flex()
          .items_center()
          .justify_center()
          .bg(t.surface)
          .when(i > 0, (el) => el.ml(-PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX));
        return logoIcon ? slot.child(logoIcon) : slot;
      }),
    )
    .when(members.length > shown.length, (el) =>
      el.child(
        div()
          .ml(PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX)
          .text_size(PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX)
          .text_color(t.muted)
          .child(`+${members.length - shown.length}`),
      ),
    );
}

function agentGroupCardHeading(t: AgentGroupTheme): NativeElement {
  return h_flex()
    .h(PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX)
    .flex_none()
    .px(PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX)
    .items_center()
    .border_b(PANE_HEADER__BORDER_WIDTH_PX)
    .border_color(t.border)
    .child(
      div()
        .text_size(PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX)
        .font_medium()
        .child("Orchestration"),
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

  return v_flex()
    .id(PANE_AGENT_GROUP__POPUP_ID)
    .w_full()
    .bg(t.surface)
    .text_color(t.foreground)
    .child(agentGroupCardHeading(t))
    .children(
      sections.map(([title, rows]) =>
        v_flex()
          .pt(PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX)
          .pb(PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX)
          .child(
            h_flex()
              .px(PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX)
              .pb(PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX)
              .gap(PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX)
              .items_center()
              .child(
                div()
                  .text_size(PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX)
                  .font_semibold()
                  .text_color(t.muted)
                  .child(title.toUpperCase()),
              )
              .child(
                div()
                  .text_size(PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX)
                  .font_semibold()
                  .text_color(t.muted)
                  .child(String(rows.length)),
              ),
          )
          .children(rows.map((m) => agentGroupRow(m, t, palette, onSelectMember))),
      ),
    );
}

function agentGroupRow(
  m: TerminalInfo,
  t: AgentGroupTheme,
  palette: AgentGroupPalette,
  onSelectMember: (address: string) => void,
): NativeElement {
  const logoIcon = agentLogoIcon(m, PANE_HEADER__AGENT_GROUP_LOGO_ICON_SIZE_PX, t);
  const row = h_flex()
    .id(`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`)
    .h(PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX)
    .w_full()
    .pl(PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX)
    .pr(PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX)
    .gap(PANE_HEADER__AGENT_GROUP_ROW_GAP_PX)
    .items_center()
    .cursor_pointer()
    .hover((s) => s.bg(palette.rowHover))
    .role(BUTTON_ROLE)
    .accessibility_label(`${titleOf(m)} - ${m.status}`)
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onSelectMember(m.address);
    })
    .child(statusIcon(m.status, PANE_HEADER__ICON_SIZE_PX, t));
  return (logoIcon ? row.child(logoIcon) : row).child(
    div()
      .min_w(0)
      .flex_1()
      .truncate()
      .text_size(PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX)
      .child(titleOf(m)),
  );
}
