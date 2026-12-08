import type { NativeElement } from "gpui-kit";
import { theme } from "herdr";
import { RESOURCE_MANAGER_COPY as COPY } from "@/ui/regions/bottom-resource-manager/resource-manager-copy";
import {
  APP_RESOURCE_NAME,
  type ResourceSnapshot,
  type ResourceTerminal,
} from "@/services/workspace/resource-manager";
import {
  RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "@/config/definitions/ui-ids/resource-manager-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
} from "@/config/definitions/product-assets";
import { fadeColor, themeColor } from "@/ui/runtime/theme-color";
import { hoverTooltip } from "@/ui/components/hover-tooltip";
import { tabAgentIcon } from "@/ui/regions/header/tab-item";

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

function stalePtyState(snapshot: ResourceSnapshot): NativeElement {
  return (
    <v_flex p={12} gap={4}>
      {hoverTooltip(
        <div accessibility_label={COPY.stale}>{COPY.stale}</div>,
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
      )}
    </v_flex>
  );
}

function groupCountLabel(group: PtyGroup): string {
  if (group.terminals.length === 1) return COPY.ptyOne.replace("{{count}}", "1");
  return COPY.ptysCount.replace("{{count}}", String(group.terminals.length));
}

function groupToggle(
  group: PtyGroup,
  collapsed: boolean,
  props: ResourcePtyPanelProps,
  t: ReturnType<typeof theme>,
  { chevronSizePx = 12 }: { chevronSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      flex_1
      min_w={0}
      gap={6}
      items_center
      cursor_pointer
      on_click={(_event, cx) => {
        props.onToggleGroup(group.id);
        cx.notify();
      }}
    >
      <div min_w={0} truncate font_medium>
        {group.name}
      </div>
      <svg
        path={
          collapsed
            ? PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG
            : PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG
        }
        size={chevronSizePx}
        flex_none
        text_color={themeColor(t.muted)}
      />
    </h_flex>
  );
}

function endGroupButton(
  group: PtyGroup,
  props: ResourcePtyPanelProps,
  t: ReturnType<typeof theme>,
  { buttonHeightPx = 20 }: { buttonHeightPx?: number } = {},
): NativeElement {
  return (
    <Button
      id={RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX + group.id}
      role="button"
      accessibility_label={COPY.endAllGroup.replace("{{group}}", group.name)}
      h={buttonHeightPx}
      px={6}
      rounded={4}
      text_size={10}
      text_color={themeColor(t.muted)}
      hover={(style) => style.bg(themeColor(t.hover))}
      tooltip={COPY.endAll}
      on_click={(_event, cx) => {
        props.endGroup(group.terminals);
        cx.notify();
      }}
    >
      {COPY.endAll}
    </Button>
  );
}

function ptyGroupHeader(
  group: PtyGroup,
  props: ResourcePtyPanelProps,
  t: ReturnType<typeof theme>,
  { rowHeightPx = 28 }: { rowHeightPx?: number } = {},
): NativeElement {
  const collapsed = props.collapsed.has(group.id);
  const actionsVisible = props.hoveredGroupId === group.id || props.focusedGroupRowId === group.id;
  return (
    <h_flex
      id={group.id}
      role="group"
      accessibility_label={group.name + ", " + groupCountLabel(group)}
      tab_index={0}
      h={rowHeightPx}
      px={8}
      gap={6}
      items_center
      rounded={4}
      hover={(style) => style.bg(themeColor(t.hover))}
      on_hover={(hovered, cx) => {
        props.onHoverGroup(hovered ? group.id : null);
        cx.notify();
      }}
      on_key_down={(event, cx) => {
        if (event.key === "enter" || event.key === "space" || event.key === " ") {
          props.onToggleGroup(group.id);
          cx.notify();
          return;
        }
        if (event.key !== "tab" && event.keystroke?.toLowerCase() !== "tab") return;
        props.onFocusGroupRow(event.modifiers?.shift ? null : group.id);
        cx.notify();
      }}
    >
      {groupToggle(group, collapsed, props, t)}
      {actionsVisible && endGroupButton(group, props, t)}
    </h_flex>
  );
}

function ptyGroup(
  group: PtyGroup,
  props: ResourcePtyPanelProps,
  t: ReturnType<typeof theme>,
): NativeElement {
  return (
    <v_flex gap={0}>
      {ptyGroupHeader(group, props, t)}
      {!props.collapsed.has(group.id) &&
        group.terminals.map((terminal) =>
          terminalRow({
            terminal,
            ending: props.ending,
            focus: props.focus,
            end: props.end,
            hoveredTerminalId: props.hoveredTerminalId,
            focusedTerminalRowId: props.focusedTerminalRowId,
            onHoverTerminal: props.onHoverTerminal,
            onFocusTerminalRow: props.onFocusTerminalRow,
          }),
        )}
    </v_flex>
  );
}

export function resourcePtyPanel(props: ResourcePtyPanelProps): NativeElement {
  const { snapshot } = props;
  const t = theme();
  if (snapshot?.stale) return stalePtyState(snapshot);
  if (!snapshot) return <div p={12}>{COPY.loadingTerminals}</div>;
  const sessions = snapshot.terminals;
  if (sessions.length === 0)
    return (
      <div p={12} text_color={themeColor(t.muted)}>
        {COPY.noLocalPtys.replace("{{app}}", APP_RESOURCE_NAME)}
      </div>
    );
  return (
    <v_flex gap={0} p={4}>
      {groupsOf(sessions).map((group) => ptyGroup(group, props, t))}
    </v_flex>
  );
}

function terminalIdentity(
  name: string,
  icon: NativeElement | null,
  t: ReturnType<typeof theme>,
  { iconSizePx = 13 }: { iconSizePx?: number } = {},
): NativeElement {
  const leadingIcon = icon ?? (
    <svg
      path={PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG}
      size={iconSizePx}
      flex_none
      text_color={themeColor(t.muted)}
    />
  );
  return (
    <h_flex flex_1 min_w={0} gap={6} items_center pl={18}>
      {leadingIcon}
      <div min_w={0} truncate>
        {name}
      </div>
    </h_flex>
  );
}

type TerminalActionSizes = { buttonHeightPx?: number; focusButtonMinWidthPx?: number };

function terminalActions(
  props: TerminalRowProps,
  name: string,
  pending: boolean,
  t: ReturnType<typeof theme>,
  { buttonHeightPx = 20, focusButtonMinWidthPx = 20 }: TerminalActionSizes = {},
): NativeElement {
  const { terminal, focus, end } = props;
  return (
    <h_flex gap={4} items_center>
      <Button
        id={RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX + terminal.id}
        role="button"
        accessibility_label={COPY.openTerminal.replace("{{terminal}}", name)}
        h={buttonHeightPx}
        min_w={focusButtonMinWidthPx}
        rounded={4}
        text_size={11}
        text_color={themeColor(t.muted)}
        hover={(style) => style.bg(themeColor(t.hover))}
        tooltip={COPY.goToTerminal}
        on_click={(_event, cx) => {
          focus(terminal);
          cx.notify();
        }}
      >
        ↗
      </Button>
      <Button
        id={RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX + terminal.id}
        role="button"
        accessibility_label={COPY.endTerminal.replace("{{terminal}}", name)}
        h={buttonHeightPx}
        px={6}
        rounded={4}
        text_size={10}
        text_color={themeColor(t.blocked)}
        hover={(style) => style.bg(fadeColor(themeColor(t.blocked), 0.12))}
        tooltip={COPY.endThis}
        on_click={(_event, cx) => {
          end(terminal);
          cx.notify();
        }}
      >
        {pending ? COPY.killing : COPY.end}
      </Button>
    </h_flex>
  );
}

function terminalRow(
  props: TerminalRowProps,
  { rowHeightPx = 28 }: { rowHeightPx?: number } = {},
): NativeElement {
  const {
    terminal,
    ending,
    focus,
    hoveredTerminalId,
    focusedTerminalRowId,
    onHoverTerminal,
    onFocusTerminalRow,
  } = props;
  const t = theme();
  const pending = ending.has(terminal.id);
  const name = terminal.name || COPY.thisSession;
  const actionsVisible = hoveredTerminalId === terminal.id || focusedTerminalRowId === terminal.id;
  const icon = tabAgentIcon(terminal.app, terminal.program ?? undefined, {
    muted: themeColor(t.muted),
  });
  return (
    <h_flex
      id={RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX + terminal.id}
      role="group"
      accessibility_label={name}
      tab_index={0}
      h={rowHeightPx}
      px={8}
      gap={6}
      items_center
      justify_between
      rounded={4}
      hover={(style) => style.bg(themeColor(t.hover))}
      on_hover={(hovered, cx) => {
        onHoverTerminal(hovered ? terminal.id : null);
        cx.notify();
      }}
      on_key_down={(event, cx) => {
        if (event.key === "enter" || event.key === "space" || event.key === " ") {
          focus(terminal);
          return;
        }
        if (event.key !== "tab" && event.keystroke?.toLowerCase() !== "tab") return;
        onFocusTerminalRow(event.modifiers?.shift ? null : terminal.id);
        cx.notify();
      }}
    >
      {terminalIdentity(name, icon, t)}
      {actionsVisible && terminalActions(props, name, pending, t)}
    </h_flex>
  );
}
