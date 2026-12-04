import { Button, h_flex, v_flex } from "gpui-base";
import { div, svg, type NativeElement } from "gpui-kit";
import { theme } from "herdr";
import { RESOURCE_MANAGER_COPY as COPY } from "./resource-manager-copy.js";
import {
  APP_RESOURCE_NAME,
  type ResourceSnapshot,
  type ResourceTerminal,
} from "../../../services/resources/resource-manager.js";
import {
  RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/resource-manager-ids.js";
import {
  PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
} from "../../../config/definitions/product-assets.js";
import { fadeColor, themeColor } from "../../extensions/theme-color.js";
import { hoverTooltip } from "../../extensions/hover-tooltip.js";
import { tabAgentIcon } from "../header/tab-item.js";

type PtyGroup = { id: string; name: string; terminals: ResourceTerminal[] };
type TerminalRowProps = {
  terminal: ResourceTerminal;
  ending: ReadonlySet<string>;
  focus: (terminal: ResourceTerminal) => void;
  end: (terminal: ResourceTerminal) => void;
  hoveredTerminalId: string | null;
  focusedTerminalRowId: string | null;
  onHoverTerminal: (id: string | null) => void;
  onFocusTerminalRow: (id: string | null) => void;
};
type ResourcePtyPanelProps = {
  snapshot: ResourceSnapshot | null;
  ending: ReadonlySet<string>;
  focus: (terminal: ResourceTerminal) => void;
  end: (terminal: ResourceTerminal) => void;
  endGroup: (terminals: readonly ResourceTerminal[]) => void;
  collapsed: ReadonlySet<string>;
  onToggleGroup: (id: string) => void;
  hoveredGroupId: string | null;
  focusedGroupRowId: string | null;
  onHoverGroup: (id: string | null) => void;
  onFocusGroupRow: (id: string | null) => void;
  hoveredTerminalId: string | null;
  focusedTerminalRowId: string | null;
  onHoverTerminal: (id: string | null) => void;
  onFocusTerminalRow: (id: string | null) => void;
};

function groupId(terminal: ResourceTerminal): string {
  const identity = terminal.space || terminal.workspace || COPY.unassigned;
  return `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}${identity}`;
}

export function groupsOf(sessions: readonly ResourceTerminal[]): PtyGroup[] {
  const groups = new Map<string, PtyGroup>();
  for (const session of sessions) {
    const name = session.workspace || COPY.unassigned;
    const id = groupId(session);
    const current = groups.get(id) ?? { id, name, terminals: [] };
    current.terminals.push(session);
    groups.set(id, current);
  }
  return [...groups.values()];
}

export function resourcePtyPanel({
  snapshot,
  ending,
  focus,
  end,
  endGroup,
  collapsed,
  onToggleGroup,
  hoveredGroupId,
  focusedGroupRowId,
  onHoverGroup,
  onFocusGroupRow,
  hoveredTerminalId,
  focusedTerminalRowId,
  onHoverTerminal,
  onFocusTerminalRow,
}: ResourcePtyPanelProps): NativeElement {
  const t = theme();
  const sessions = snapshot?.terminals ?? [];
  if (snapshot?.stale)
    return v_flex()
      .p(12)
      .gap(4)
      .child(
        hoverTooltip(
          div().accessibility_label(COPY.stale).child(COPY.stale),
          [
            { text: COPY.sessionsUnavailable },
            {
              text: COPY.lastObserved.replace(
                "{{time}}",
                new Date(snapshot.observedAt).toLocaleTimeString(),
              ),
            },
          ],
          { side: "bottom", maxWidth: 240 },
        ),
      );
  if (!snapshot) return div().p(12).child(COPY.loadingTerminals);
  if (!sessions.length)
    return div()
      .p(12)
      .text_color(themeColor(t.muted))
      .child(COPY.noLocalPtys.replace("{{app}}", APP_RESOURCE_NAME));
  return v_flex()
    .gap(0)
    .p(4)
    .children(
      groupsOf(sessions).map((group) => {
        const isCollapsed = collapsed.has(group.id);
        const actionsVisible = hoveredGroupId === group.id || focusedGroupRowId === group.id;
        return v_flex()
          .gap(0)
          .child(
            h_flex()
              .id(group.id)
              .role("group")
              .accessibility_label(
                `${group.name}, ${
                  group.terminals.length === 1
                    ? COPY.ptyOne.replace("{{count}}", "1")
                    : COPY.ptysCount.replace("{{count}}", String(group.terminals.length))
                }`,
              )
              .tab_index(0)
              .h(28)
              .px(8)
              .gap(6)
              .items_center()
              .rounded(4)
              .hover((style) => style.bg(themeColor(t.hover)))
              .on_hover((hovered, cx) => {
                onHoverGroup(hovered ? group.id : null);
                cx.notify();
              })
              .on_key_down((event, cx) => {
                if (event.key === "enter" || event.key === "space" || event.key === " ") {
                  onToggleGroup(group.id);
                  cx.notify();
                  return;
                }
                if (event.key !== "tab" && event.keystroke?.toLowerCase() !== "tab") return;
                onFocusGroupRow(event.modifiers?.shift ? null : group.id);
                cx.notify();
              })
              .child(
                h_flex()
                  .flex_1()
                  .min_w(0)
                  .gap(6)
                  .items_center()
                  .cursor_pointer()
                  .on_click((_event, cx) => {
                    onToggleGroup(group.id);
                    cx.notify();
                  })
                  .child(div().min_w(0).truncate().font_medium().child(group.name))
                  .child(
                    svg(
                      isCollapsed
                        ? PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG
                        : PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
                    )
                      .size(12)
                      .flex_none()
                      .text_color(themeColor(t.muted)),
                  ),
              )
              .when(actionsVisible, (row) =>
                row.child(
                  Button.new(`${RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX}${group.id}`)
                    .role("button")
                    .accessibility_label(COPY.endAllGroup.replace("{{group}}", group.name))
                    .h(20)
                    .px(6)
                    .rounded(4)
                    .text_size(10)
                    .text_color(themeColor(t.muted))
                    .hover((style) => style.bg(themeColor(t.hover)))
                    .tooltip(COPY.endAll)
                    .on_click((_event, cx) => {
                      endGroup(group.terminals);
                      cx.notify();
                    })
                    .child(COPY.endAll),
                ),
              ),
          )
          .when(!isCollapsed, (list) =>
            list.children(
              group.terminals.map((terminal) =>
                terminalRow({
                  terminal,
                  ending,
                  focus,
                  end,
                  hoveredTerminalId,
                  focusedTerminalRowId,
                  onHoverTerminal,
                  onFocusTerminalRow,
                }),
              ),
            ),
          );
      }),
    );
}

function terminalRow({
  terminal,
  ending,
  focus,
  end,
  hoveredTerminalId,
  focusedTerminalRowId,
  onHoverTerminal,
  onFocusTerminalRow,
}: TerminalRowProps): NativeElement {
  const t = theme();
  const pending = ending.has(terminal.id);
  const terminalName = terminal.name || COPY.thisSession;
  const actionsVisible = hoveredTerminalId === terminal.id || focusedTerminalRowId === terminal.id;
  const agentIcon = tabAgentIcon(terminal.app, terminal.program ?? undefined, {
    muted: themeColor(t.muted),
  });
  return h_flex()
    .id(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}${terminal.id}`)
    .role("group")
    .accessibility_label(terminalName)
    .tab_index(0)
    .h(28)
    .px(8)
    .gap(6)
    .items_center()
    .justify_between()
    .rounded(4)
    .hover((style) => style.bg(themeColor(t.hover)))
    .on_hover((hovered, cx) => {
      onHoverTerminal(hovered ? terminal.id : null);
      cx.notify();
    })
    .on_key_down((event, cx) => {
      if (event.key === "enter" || event.key === "space" || event.key === " ") {
        focus(terminal);
        return;
      }
      if (event.key !== "tab" && event.keystroke?.toLowerCase() !== "tab") return;
      onFocusTerminalRow(event.modifiers?.shift ? null : terminal.id);
      cx.notify();
    })
    .child(
      h_flex()
        .flex_1()
        .min_w(0)
        .gap(6)
        .items_center()
        .pl(18)
        .child(
          agentIcon ??
            svg(PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG)
              .size(13)
              .flex_none()
              .text_color(themeColor(t.muted)),
        )
        .child(div().min_w(0).truncate().child(terminalName)),
    )
    .when(actionsVisible, (row) =>
      row.child(
        h_flex()
          .gap(4)
          .items_center()
          .child(
            Button.new(`${RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX}${terminal.id}`)
              .role("button")
              .accessibility_label(COPY.openTerminal.replace("{{terminal}}", terminalName))
              .h(20)
              .min_w(20)
              .rounded(4)
              .text_size(11)
              .text_color(themeColor(t.muted))
              .hover((style) => style.bg(themeColor(t.hover)))
              .tooltip(COPY.goToTerminal)
              .on_click((_event, cx) => {
                focus(terminal);
                cx.notify();
              })
              .child("↗"),
          )
          .child(
            Button.new(`${RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX}${terminal.id}`)
              .role("button")
              .accessibility_label(COPY.endTerminal.replace("{{terminal}}", terminalName))
              .h(20)
              .px(6)
              .rounded(4)
              .text_size(10)
              .text_color(themeColor(t.blocked))
              .hover((style) => style.bg(fadeColor(themeColor(t.blocked), 0.12)))
              .tooltip(COPY.endThis)
              .on_click((_event, cx) => {
                end(terminal);
                cx.notify();
              })
              .child(pending ? COPY.killing : COPY.end),
          ),
      ),
    );
}
