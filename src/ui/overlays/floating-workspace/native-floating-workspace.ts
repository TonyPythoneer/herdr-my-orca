import { shortcutMatchesAction } from "../../../config/definitions/core-mod-command.js";
import {
  PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  PRODUCT_ASSET__AIDER_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__CURSOR_PNG,
  PRODUCT_ASSET__DROID_SVG,
  PRODUCT_ASSET__DSH_PNG,
  PRODUCT_ASSET__GEMINI_PNG,
  PRODUCT_ASSET__GROK_PNG,
  PRODUCT_ASSET__HERMES_PNG,
  PRODUCT_ASSET__KILO_SVG,
  PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__OMP_SVG,
  PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__QODER_PNG,
  PRODUCT_ASSET__TERMINAL_SQUARE_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import {
  MOD__FLOATING_WORKSPACE_ID,
  MOD__NEW_TAB_MENU_ID,
  MOD__HEADER_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  FLOAT_WORKSPACE__AGENT_ID_PREFIX,
  FLOAT_WORKSPACE__HIDE_BUTTON_ID,
  FLOAT_WORKSPACE__START_AGENT_BUTTON_ID,
  FLOAT_WORKSPACE__WORKSPACE_LIST_ID,
} from "../../../config/definitions/ui-ids/float-workspace-ids.js";
import {
  div,
  svg,
  image,
  type ClickEvent,
  type Color,
  type Context,
  type NativeElement,
  type Task,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, theme, keys, spaces, shared, setShared, type AgentInfo, type Status } from "herdr";
import { run, nextCommand, openOverlay } from "../../../apis/native/herdr/core-routing.js";
import { AGENT } from "../../../config/definitions/agent-catalog.js";
import { IconButton } from "../../components/icon-button.js";
import { themeColor } from "../../runtime/theme-color.js";
import { layoutTree, find } from "../../regions/header/header-layout.js";
import { LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID } from "../../../config/definitions/layout-ids.js";
import { HoverTooltipArrow } from "../../components/hover-tooltip.js";
import { floatingWorkspaceToggle } from "../../regions/bottom-floating-workspace/floating-workspace-toggle.js";
import { openFloatingWorkspaceMenu } from "../../regions/bottom-floating-workspace/floating-workspace-menu.js";
import {
  projectRuntimeSnapshot,
  readUserProjects,
} from "../../../stores/workspace/project-catalog.js";
import {
  FLOATING_WORKSPACE__DEFAULT_WIDTH_PX,
  FLOATING_WORKSPACE__DEFAULT_HEIGHT_PX,
  FLOATING_WORKSPACE__MIN_WIDTH_PX,
  FLOATING_WORKSPACE__MIN_HEIGHT_PX,
  FLOATING_WORKSPACE__WIDTH_MARGIN_PX,
  FLOATING_WORKSPACE__HEIGHT_MARGIN_PX,
  FLOATING_WORKSPACE__EMPTY_WIDTH_PX,
  FLOATING_WORKSPACE__NEW_TAB_MENU_WIDTH_PX,
  FLOATING_WORKSPACE__STATE_DOT_SIZE_PX,
  FLOATING_WORKSPACE__SPINNER_SIZE_PX,
  FLOATING_WORKSPACE__SPIN_INTERVAL_MS,
  FLOATING_WORKSPACE__STATUS_ICON_SIZE_PX,
  FLOATING_WORKSPACE__IDLE_DOT_SIZE_PX,
  FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_STATE_GAP_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_HEIGHT_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_PADDING_X_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_GAP_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_RADIUS_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_ICON_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_HEADING_LINE_HEIGHT_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_HEIGHT_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_PADDING_X_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_GAP_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_RADIUS_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY,
  FLOATING_WORKSPACE__EMPTY_ROW_ICON_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_LINE_HEIGHT_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_CHORD_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__EMPTY_ROW_CHORD_LINE_HEIGHT_PX,
  FLOATING_WORKSPACE__HEADER_HEIGHT_PX,
  FLOATING_WORKSPACE__HEADER_PADDING_X_PX,
  FLOATING_WORKSPACE__HEADER_GAP_PX,
  FLOATING_WORKSPACE__HEADER_BORDER_WIDTH_PX,
  FLOATING_WORKSPACE__HEADER_TITLE_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__HEADER_SUBTITLE_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__HEADER_ICON_SIZE_PX,
  FLOATING_WORKSPACE__HEADER_BUTTON_SIZE_PX,
  FLOATING_WORKSPACE__HEADER_BUTTON_RADIUS_PX,
  FLOATING_WORKSPACE__HEADER_CLOSE_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__LIST_HEADER_HEIGHT_PX,
  FLOATING_WORKSPACE__LIST_HEADER_PADDING_LEFT_PX,
  FLOATING_WORKSPACE__LIST_HEADER_PADDING_RIGHT_PX,
  FLOATING_WORKSPACE__LIST_HEADER_BORDER_WIDTH_PX,
  FLOATING_WORKSPACE__LIST_HEADER_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__ROW_HEIGHT_PX,
  FLOATING_WORKSPACE__ROW_PADDING_LEFT_PX,
  FLOATING_WORKSPACE__ROW_PADDING_RIGHT_PX,
  FLOATING_WORKSPACE__ROW_GAP_PX,
  FLOATING_WORKSPACE__ROW_TEXT_SIZE_PX,
  FLOATING_WORKSPACE__ROW_LINE_HEIGHT_PX,
} from "../../../config/ui-settings/floating-workspace-layout.js";
import { FLOATING_WORKSPACE__POLL_INTERVAL_MS } from "../../../config/system-settings/floating-workspace.js";

declare const window: { viewport_size(): ViewportSize };

const MOD = MOD__FLOATING_WORKSPACE_ID;
const IDLE_ALPHA = "66";
const LIST_BAR_ALPHA = "99";
const ROW_HOVER: Color = "#4040402e";
const COMMAND_TOGGLE = "toggle";

function trackedAgents(): AgentInfo[] {
  return projectRuntimeSnapshot(readUserProjects(), spaces(), [], agents()).agents;
}
const ACTION_TOGGLE = `${MOD}.toggle`;
const CHORD_ACTION_NEW_TAB = `${MOD__HEADER_ID}.new-tab`;
const SHARED_OPEN = `${MOD}.open`;
const SHARED_ATTENTION = `${MOD}.attention`;
const SHARED_HIDDEN = `${MOD}.hidden`;
const LOCATION_CHANGED_KEY = `${MOD}.trigger-location-changed`;
const NEW_TAB_MENU_MOD = MOD__NEW_TAB_MENU_ID;
const TERMINAL_ICON = PRODUCT_ASSET__TERMINAL_SQUARE_SVG;
const MINIMIZE_ICON = PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG;
const PLUS_ICON = PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG;
const THEME_TINTED_PROGRAM_LOGO = "mono";
const SVG_EXTENSION = ".svg";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";
const OWN_FILL_APPS: ReadonlySet<string> = new Set([AGENT.omp, DROID, KILO]);
const FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS: Readonly<Partial<Record<string, string>>> = {
  [AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
  [AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
  [AGENT.gemini]: PRODUCT_ASSET__GEMINI_PNG,
  [AGENT.cursor]: PRODUCT_ASSET__CURSOR_PNG,
  [AGENT.grok]: PRODUCT_ASSET__GROK_PNG,
  [AGENT.qoder]: PRODUCT_ASSET__QODER_PNG,
  [AGENT.hermes]: PRODUCT_ASSET__HERMES_PNG,
  [AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_PNG,
  [DROID]: PRODUCT_ASSET__DROID_SVG,
  [KILO]: PRODUCT_ASSET__KILO_SVG,
  [AIDER]: PRODUCT_ASSET__AIDER_SVG,
};

type FloatTheme = {
  foreground: Color;
  muted: Color;
  border: Color;
  raised: Color;
  hover: Color;
  working: Color;
  blocked: Color;
  done: Color;
  idle: Color;
  background: Color;
  dim: Color;
};

type IconButtonOptions = Parameters<typeof IconButton>[3];
type ClickHandler = (event: ClickEvent, cx: Context) => void;
type Hide = (cx: Context) => void;
type ViewportSize = { width: number; height: number };
type Chords = { newTab: string; toggle: string };
type Published = { open: boolean | null; attention: boolean | null };

const withAlpha = (color: Color, alpha: string): Color => `${color}${alpha}`;

function floatTheme(raw: Readonly<Record<string, unknown>>): FloatTheme {
  return {
    foreground: themeColor(raw.foreground),
    muted: themeColor(raw.muted),
    border: themeColor(raw.border),
    raised: themeColor(raw.raised),
    hover: themeColor(raw.hover),
    working: themeColor(raw.working),
    blocked: themeColor(raw.blocked),
    done: themeColor(raw.done),
    idle: themeColor(raw.idle),
    background: themeColor(raw.background),
    dim: themeColor(raw.dim),
  };
}

function panelSize({ width, height }: ViewportSize): ViewportSize {
  const saved = shared(`${MOD}.layout`);
  const preferredWidth =
    typeof saved === "object" &&
    saved !== null &&
    "width" in saved &&
    typeof saved.width === "number" &&
    Number.isFinite(saved.width)
      ? saved.width
      : FLOATING_WORKSPACE__DEFAULT_WIDTH_PX;
  const preferredHeight =
    typeof saved === "object" &&
    saved !== null &&
    "height" in saved &&
    typeof saved.height === "number" &&
    Number.isFinite(saved.height)
      ? saved.height
      : FLOATING_WORKSPACE__DEFAULT_HEIGHT_PX;
  return {
    width: Math.min(
      preferredWidth,
      Math.max(FLOATING_WORKSPACE__MIN_WIDTH_PX, width - FLOATING_WORKSPACE__WIDTH_MARGIN_PX),
    ),
    height: Math.min(
      preferredHeight,
      Math.max(FLOATING_WORKSPACE__MIN_HEIGHT_PX, height - FLOATING_WORKSPACE__HEIGHT_MARGIN_PX),
    ),
  };
}

function chordOf(action: string): string {
  return (keys() ?? []).find((k) => shortcutMatchesAction(k.action, action))?.keys ?? "";
}

function stateDot(status: Status, t: FloatTheme): NativeElement {
  const box = div()
    .size(FLOATING_WORKSPACE__STATE_DOT_SIZE_PX)
    .flex_none()
    .flex()
    .items_center()
    .justify_center();
  if (status === "working")
    return box.child(
      svg(PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG)
        .size(FLOATING_WORKSPACE__SPINNER_SIZE_PX)
        .flex_none()
        .text_color(t.working)
        .spin(FLOATING_WORKSPACE__SPIN_INTERVAL_MS),
    );
  if (status === "blocked")
    return box.child(
      svg(PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG)
        .size(FLOATING_WORKSPACE__STATUS_ICON_SIZE_PX)
        .flex_none()
        .text_color(t.blocked),
    );
  if (status === "done")
    return box.child(
      svg(PRODUCT_ASSET__CIRCLE_CHECK_SVG)
        .size(FLOATING_WORKSPACE__STATUS_ICON_SIZE_PX)
        .flex_none()
        .text_color(t.done),
    );
  return box.child(
    div()
      .size(FLOATING_WORKSPACE__IDLE_DOT_SIZE_PX)
      .rounded_full()
      .flex_none()
      .bg(withAlpha(t.idle, IDLE_ALPHA)),
  );
}

function agentLogoIcon(a: AgentInfo, t: FloatTheme): NativeElement | null {
  const program = a.program;
  const app = a.app ?? "";
  const override = FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS[app];
  if (override === THEME_TINTED_PROGRAM_LOGO)
    return program?.icon
      ? svg(program.icon)
          .size(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted)
      : null;
  if (override)
    return OWN_FILL_APPS.has(app) || !override.endsWith(SVG_EXTENSION)
      ? image(override)
          .w(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX)
          .h(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX)
          .flex_none()
      : svg(override).size(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX).flex_none().text_color(t.muted);
  if (!program?.icon) return null;
  return program.tint
    ? svg(program.icon).size(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX).flex_none().text_color(t.muted)
    : image(program.icon)
        .w(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX)
        .h(FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX)
        .flex_none();
}

const title = (a: AgentInfo): string => a.title?.trim() || a.app || a.program?.name || "Agent";

function rowLabel(a: AgentInfo): string {
  return `${title(a)} — ${a.status} — ${a.app || a.program?.name || "agent"}, ${a.space_name || a.space || "space"}, ${a.tab_name || `tab ${a.tab_index}`}`;
}

type EmptyRowOptions = {
  id: string;
  icon: string;
  label: string;
  a11y: string;
  chord: string;
  onActivate: ClickHandler;
};

function emptyStateAction(
  t: FloatTheme,
  { id, icon, label, a11y, chord, onActivate }: EmptyRowOptions,
): NativeElement {
  return h_flex()
    .id(id)
    .h(FLOATING_WORKSPACE__EMPTY_ROW_HEIGHT_PX)
    .w_full()
    .px(FLOATING_WORKSPACE__EMPTY_ROW_PADDING_X_PX)
    .gap(FLOATING_WORKSPACE__EMPTY_ROW_GAP_PX)
    .rounded(FLOATING_WORKSPACE__EMPTY_ROW_RADIUS_PX)
    .items_center()
    .cursor_pointer()
    .hover((s: ReturnType<typeof h_flex>) => s.bg(t.hover))
    .role("button")
    .accessibility_label(a11y)
    .on_click(onActivate)
    .child(
      div()
        .flex_none()
        .opacity(FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY)
        .text_color(t.foreground)
        .child(svg(icon).size(FLOATING_WORKSPACE__EMPTY_ROW_ICON_SIZE_PX)),
    )
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_size(FLOATING_WORKSPACE__EMPTY_ROW_TEXT_SIZE_PX)
        .line_height(`${FLOATING_WORKSPACE__EMPTY_ROW_LINE_HEIGHT_PX}px`)
        .text_color(t.foreground)
        .child(label),
    )
    .when(Boolean(chord), (el: NativeElement) =>
      el.child(
        div()
          .flex_none()
          .text_size(FLOATING_WORKSPACE__EMPTY_ROW_CHORD_TEXT_SIZE_PX)
          .line_height(`${FLOATING_WORKSPACE__EMPTY_ROW_CHORD_LINE_HEIGHT_PX}px`)
          .opacity(FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY)
          .text_color(t.foreground)
          .child(chord),
      ),
    );
}

function openNewTerminal(hide: Hide, cx: Context): void {
  const space = spaces().find((s) => s.active);
  run(
    HERDR__COMMAND_ID.tabNew,
    space ? { space: space.id, ...(space.folder ? { folder: space.folder } : {}) } : {},
  );
  hide(cx);
}

function emptyHeading(t: FloatTheme): NativeElement {
  return h_flex()
    .h(FLOATING_WORKSPACE__EMPTY_HEADING_HEIGHT_PX)
    .w_full()
    .px(FLOATING_WORKSPACE__EMPTY_HEADING_PADDING_X_PX)
    .gap(FLOATING_WORKSPACE__EMPTY_HEADING_GAP_PX)
    .rounded(FLOATING_WORKSPACE__EMPTY_HEADING_RADIUS_PX)
    .items_center()
    .child(
      div()
        .flex_none()
        .opacity(0.9)
        .text_color(t.foreground)
        .child(svg(TERMINAL_ICON).size(FLOATING_WORKSPACE__EMPTY_HEADING_ICON_SIZE_PX)),
    )
    .child(
      div()
        .min_w(0)
        .truncate()
        .text_size(FLOATING_WORKSPACE__EMPTY_HEADING_TEXT_SIZE_PX)
        .line_height(`${FLOATING_WORKSPACE__EMPTY_HEADING_LINE_HEIGHT_PX}px`)
        .text_color(t.foreground)
        .child("No live agent sessions"),
    );
}

function emptyState(t: FloatTheme, chords: Chords, hide: Hide): NativeElement {
  return v_flex()
    .size_full()
    .items_center()
    .justify_center()
    .child(
      v_flex()
        .w(FLOATING_WORKSPACE__EMPTY_WIDTH_PX)
        .items_center()
        .gap(FLOATING_WORKSPACE__EMPTY_STATE_GAP_PX)
        .child(emptyHeading(t))
        .child(
          emptyStateAction(t, {
            id: "orca-float-new",
            icon: TERMINAL_ICON,
            label: "New Terminal",
            a11y: "New terminal",
            chord: chords.newTab,
            onActivate: (_e, cx) => openNewTerminal(hide, cx),
          }),
        )
        .child(
          emptyStateAction(t, {
            id: "orca-float-minimize",
            icon: MINIMIZE_ICON,
            label: "Minimize",
            a11y: "Minimize floating workspace",
            chord: chords.toggle,
            onActivate: (_e, cx) => hide(cx),
          }),
        ),
    );
}

function headerButton(t: FloatTheme): Omit<IconButtonOptions, "onActivate"> {
  return {
    t,
    size: FLOATING_WORKSPACE__HEADER_BUTTON_SIZE_PX,
    radius: FLOATING_WORKSPACE__HEADER_BUTTON_RADIUS_PX,
    border: t.border,
    bg: t.raised,
    color: t.foreground,
  };
}

function header(t: FloatTheme, hide: Hide): NativeElement {
  return h_flex()
    .h(FLOATING_WORKSPACE__HEADER_HEIGHT_PX)
    .flex_none()
    .px(FLOATING_WORKSPACE__HEADER_PADDING_X_PX)
    .gap(FLOATING_WORKSPACE__HEADER_GAP_PX)
    .items_center()
    .border_b(FLOATING_WORKSPACE__HEADER_BORDER_WIDTH_PX)
    .border_color(t.border)
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .child(
          div()
            .truncate()
            .text_size(FLOATING_WORKSPACE__HEADER_TITLE_TEXT_SIZE_PX)
            .font_semibold()
            .child("Floating Workspace"),
        )
        .child(
          div()
            .truncate()
            .text_size(FLOATING_WORKSPACE__HEADER_SUBTITLE_TEXT_SIZE_PX)
            .text_color(t.muted)
            .child("Live agent sessions"),
        ),
    )
    .child(
      IconButton(
        FLOAT_WORKSPACE__START_AGENT_BUTTON_ID,
        "Start an agent",
        svg(PLUS_ICON).size(FLOATING_WORKSPACE__HEADER_ICON_SIZE_PX).flex_none(),
        {
          ...headerButton(t),
          onActivate: () =>
            openOverlay({
              mod: NEW_TAB_MENU_MOD,
              kind: "popup",
              frame: "none",
              width: FLOATING_WORKSPACE__NEW_TAB_MENU_WIDTH_PX,
            }),
        },
      ),
    )
    .child(
      IconButton(FLOAT_WORKSPACE__HIDE_BUTTON_ID, "Hide floating workspace", "×", {
        ...headerButton(t),
        textSize: FLOATING_WORKSPACE__HEADER_CLOSE_TEXT_SIZE_PX,
        onActivate: (_e, cx) => hide(cx),
      }),
    );
}

function agentListHeader(count: number, t: FloatTheme): NativeElement {
  return h_flex()
    .h(FLOATING_WORKSPACE__LIST_HEADER_HEIGHT_PX)
    .flex_none()
    .items_center()
    .pl(FLOATING_WORKSPACE__LIST_HEADER_PADDING_LEFT_PX)
    .pr(FLOATING_WORKSPACE__LIST_HEADER_PADDING_RIGHT_PX)
    .border_b(FLOATING_WORKSPACE__LIST_HEADER_BORDER_WIDTH_PX)
    .border_color(t.border)
    .bg(withAlpha(t.raised, LIST_BAR_ALPHA))
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_size(FLOATING_WORKSPACE__LIST_HEADER_TEXT_SIZE_PX)
        .font_semibold()
        .child(`${count} agent${count === 1 ? "" : "s"}`),
    );
}

export default class FloatingWorkspace {
  private tooltipArrow = new HoverTooltipArrow();
  timers: Task[] = [];
  closed = false;
  open = false;
  published: Published = { open: null, attention: null };
  seen = "";

  init(_props: unknown, cx: Context) {
    this.closed = false;
    cx.spawn(async (taskCx: Context) => {
      while (!this.closed) {
        const cmd = await nextCommand();
        if (this.closed) return;
        if (cmd === COMMAND_TOGGLE) {
          setShared(SHARED_HIDDEN, false);
          this.setOpen(!this.open, taskCx);
        }
        taskCx.notify();
      }
    });
    this.timers.push(
      cx.timer.every(FLOATING_WORKSPACE__POLL_INTERVAL_MS, (tickCx: Context) => {
        if (this.closed) return;
        this.publish();
        const now = trackedAgents()
          .map((a) => `${a.address}:${a.status}`)
          .join(",");
        if (now === this.seen) return;
        this.seen = now;
        tickCx.notify();
      }),
    );
  }

  close(): void {
    this.closed = true;
    for (const timer of this.timers) timer.cancel();
    this.timers = [];
  }

  setOpen(open: boolean, cx?: Context): void {
    if (this.open === open) return;
    this.open = open;
    this.publish();
    cx?.notify();
  }

  publish(): void {
    const attention = trackedAgents().some((a) => a.status === "blocked");
    if (this.published.open === this.open && this.published.attention === attention) return;
    this.published = { open: this.open, attention };
    setShared(SHARED_OPEN, this.open);
    setShared(SHARED_ATTENTION, attention);
  }

  row(a: AgentInfo, t: FloatTheme): NativeElement {
    const logoIcon = agentLogoIcon(a, t);
    return h_flex()
      .id(`${FLOAT_WORKSPACE__AGENT_ID_PREFIX}${a.address}`)
      .h(FLOATING_WORKSPACE__ROW_HEIGHT_PX)
      .w_full()
      .min_w(0)
      .flex_none()
      .pl(FLOATING_WORKSPACE__ROW_PADDING_LEFT_PX)
      .pr(FLOATING_WORKSPACE__ROW_PADDING_RIGHT_PX)
      .gap(FLOATING_WORKSPACE__ROW_GAP_PX)
      .items_center()
      .text_size(FLOATING_WORKSPACE__ROW_TEXT_SIZE_PX)
      .line_height(`${FLOATING_WORKSPACE__ROW_LINE_HEIGHT_PX}px`)
      .text_color(t.muted)
      .cursor_pointer()
      .hover((s: ReturnType<typeof h_flex>) => s.bg(ROW_HOVER))
      .role("button")
      .accessibility_label(rowLabel(a))
      .on_click(() => run(HERDR__COMMAND_ID.agentFocus, { terminal: a.address }))
      .child(stateDot(a.status, t))
      .when(logoIcon !== null, (el: NativeElement) => (logoIcon ? el.child(logoIcon) : el))
      .child(div().min_w(0).flex_1().truncate().child(title(a)));
  }

  render() {
    const triggerInFloatingButton =
      find(layoutTree(), LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID)?.hidden === true;
    const hidden = shared(SHARED_HIDDEN) === true;
    const locationVersion = shared(LOCATION_CHANGED_KEY);
    void locationVersion;
    const chords: Chords = {
      newTab: chordOf(CHORD_ACTION_NEW_TAB),
      toggle: chordOf(ACTION_TOGGLE),
    };
    const list = trackedAgents();
    const attention = !this.open && list.some((agent) => agent.status === "blocked");
    const trigger =
      triggerInFloatingButton && !hidden
        ? floatingWorkspaceToggle(this.open, attention, chords.toggle, {
            onClick: () => {
              setShared(SHARED_HIDDEN, false);
              run(ACTION_TOGGLE);
            },
            onContextMenu: openFloatingWorkspaceMenu,
            arrow: this.tooltipArrow,
          })
            .absolute()
            .bottom(12)
            .right(12)
        : div();
    if (!this.open) return trigger;
    const t = floatTheme(theme());
    const { width, height } = panelSize(window.viewport_size());
    const hide: Hide = (cx) => this.setOpen(false, cx);
    return v_flex()
      .relative()
      .id(MOD)
      .w(width)
      .h(height)
      .min_h(0)
      .overflow_hidden()
      .text_color(t.foreground)
      .child(header(t, hide))
      .child(
        v_flex()
          .flex_1()
          .min_h(0)
          .when(list.length > 0, (el: NativeElement) =>
            el.child(agentListHeader(list.length, t)).child(
              v_flex()
                .id(FLOAT_WORKSPACE__WORKSPACE_LIST_ID)
                .flex_1()
                .min_h(0)
                .overflow_y_scrollbar()
                .children(list.map((a) => this.row(a, t))),
            ),
          )
          .when(list.length === 0, (el: NativeElement) => el.child(emptyState(t, chords, hide))),
      )
      .child(trigger);
  }
}
