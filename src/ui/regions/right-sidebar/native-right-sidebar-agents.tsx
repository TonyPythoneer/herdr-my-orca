import {
  PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  PRODUCT_ASSET__ARCHIVE_RESTORE_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "@/config/definitions/product-assets";
import {
  AGENT_SESSIONS__LIVE_AGENTS_LIST_ID,
  AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX,
  AGENT_SESSIONS__ROOT_ID,
  AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX,
  AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID,
  AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-sessions-ids";
import type { Color, Context, NativeElement } from "gpui-kit";
import { h_flex, InputState } from "gpui-base";
import { theme, type AgentInfo, type Program, type Status } from "herdr";
import { rightSidebarFrame } from "@/ui/regions/right-sidebar/right-sidebar-motion";
import { themeColor } from "@/ui/runtime/theme-color";
import { resumeOmpSession, type Preview, type Session } from "@/apis/agents/omp-session-history";
import {
  discoverLiveAgents,
  discoverSpaces,
  focusLiveAgent,
  liveAgents,
} from "@/services/agent/live-agent-discovery";
import {
  SCOPE,
  effectiveScopeOf,
  resolveProjectScope,
  scopedHistory,
  searchedHistory,
} from "@/services/agent/session-scope";
import * as layout from "@/config/ui-settings/right-sidebar-agents-layout";
import { AgentSessionCoordination } from "@/ui/regions/right-sidebar/agent-session-coordination";

type AgentsTheme = {
  foreground: Color;
  muted: Color;
  dim: Color;
  border: Color;
  hover: Color;
  working: Color;
  blocked: Color;
  done: Color;
  idle: Color;
  raised: Color;
  background: Color;
  input: Color;
};
const ROLE = { user: "user", assistant: "assistant" } as const;

function scopeTextColor(active: boolean, available: boolean, t: AgentsTheme): Color {
  if (active) return t.foreground;
  return available ? t.muted : t.dim;
}

const TRANSPARENT: Color = "#00000000";
const SEPARATOR = "·";
const AGENT_LABEL = "Agent";
const OMP_LABEL = "OMP";
const UNKNOWN_FOLDER = "unknown folder";
const PREVIEW_EMPTY = "No conversation preview available";
const ICON = {
  spinner: PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG,
  blocked: PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG,
  done: PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  search: PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
  clear: PRODUCT_ASSET__X_FILES_SVG,
  empty: PRODUCT_ASSET__ARCHIVE_RESTORE_SVG,
} as const;

function agentsTheme(): AgentsTheme {
  const raw = theme();
  return {
    foreground: themeColor(raw.foreground),
    muted: themeColor(raw.muted),
    dim: themeColor(raw.dim),
    border: themeColor(raw.border),
    hover: themeColor(raw.hover),
    working: themeColor(raw.working),
    blocked: themeColor(raw.blocked),
    done: themeColor(raw.done),
    idle: themeColor(raw.idle),
    raised: themeColor(raw.raised),
    background: themeColor(raw.background),
    input: themeColor(raw.input),
  };
}

function fade(color: Color | string | null | undefined, factor: number): Color {
  if (!color || typeof color !== "string") return TRANSPARENT;
  const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
  return themeColor(
    color.slice(0, 7) +
      Math.round(alpha * factor)
        .toString(16)
        .padStart(2, "0"),
  );
}

function icon(p: Program | undefined, size: number, color: Color): NativeElement | null {
  if (!p?.icon) return null;
  return p.tint ? (
    <svg path={p.icon} size={size} flex_none text_color={color} />
  ) : (
    <img path={p.icon} w={size} h={size} flex_none />
  );
}

function title(a: Pick<AgentInfo, "title" | "app" | "program">): string {
  return a.title?.trim() || a.app || a.program?.name || AGENT_LABEL;
}

type StateSizes = { statusIconSizePx?: number; idleDotSizePx?: number };

function stateIndicator(
  status: Status,
  t: AgentsTheme,
  {
    statusIconSizePx = layout.RIGHT_SIDEBAR_AGENTS__STATUS_ICON_SIZE_PX,
    idleDotSizePx = layout.RIGHT_SIDEBAR_AGENTS__IDLE_DOT_SIZE_PX,
  }: StateSizes = {},
): NativeElement {
  if (status === "working") {
    return (
      <svg
        path={ICON.spinner}
        size={statusIconSizePx}
        flex_none
        text_color={t.working}
        spin={layout.RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS}
      />
    );
  }
  if (status === "blocked") {
    return <svg path={ICON.blocked} size={statusIconSizePx} flex_none text_color={t.blocked} />;
  }
  if (status === "done") {
    return <svg path={ICON.done} size={statusIconSizePx} flex_none text_color={t.done} />;
  }
  return <div size={idleDotSizePx} rounded_full flex_none bg={themeColor(`${t.idle}66`)} />;
}

function stateDot(
  status: Status,
  t: AgentsTheme,
  {
    statusIconSizePx = layout.RIGHT_SIDEBAR_AGENTS__STATUS_ICON_SIZE_PX,
  }: { statusIconSizePx?: number } = {},
): NativeElement {
  return (
    <div size={statusIconSizePx} flex_none flex items_center justify_center>
      {stateIndicator(status, t)}
    </div>
  );
}

function separator(t: AgentsTheme): NativeElement {
  return (
    <div flex_none text_color={t.dim}>
      {SEPARATOR}
    </div>
  );
}

function rowTitle(text: string, t: AgentsTheme): NativeElement {
  return (
    <div
      min_w={0}
      truncate
      text_size={layout.RIGHT_SIDEBAR_AGENTS__ROW_TITLE_FONT_SIZE_PX}
      font_medium
      line_height={`${layout.RIGHT_SIDEBAR_AGENTS__ROW_TITLE_LINE_HEIGHT_PX}px`}
      text_color={t.foreground}
    >
      {text}
    </div>
  );
}

function agentMeta(
  a: AgentInfo,
  t: AgentsTheme,
  {
    programIconFrameSizePx = layout.RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_FRAME_SIZE_PX,
  }: { programIconFrameSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      mt={layout.RIGHT_SIDEBAR_AGENTS__AGENT_META_MARGIN_TOP_PX}
      gap={layout.RIGHT_SIDEBAR_AGENTS__AGENT_META_GAP_PX}
      items_center
      text_size={layout.RIGHT_SIDEBAR_AGENTS__META_FONT_SIZE_PX}
      line_height={`${layout.RIGHT_SIDEBAR_AGENTS__META_LINE_HEIGHT_PX}px`}
      text_color={t.muted}
    >
      <h_flex size={programIconFrameSizePx} flex_none items_center justify_center>
        {
          icon(
            a.program,
            layout.RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_SIZE_PX,
            t.muted,
          ) as NativeElement
        }
      </h_flex>
      {stateDot(a.status, t)}
      <div min_w={0} truncate>
        {a.app || a.program?.name || "agent"}
      </div>
      {separator(t)}
      <div min_w={0} truncate>
        {a.space_name || a.space}
      </div>
      {separator(t)}
      <div min_w={0} truncate>
        {a.tab_name || `tab ${a.tab_index}`}
      </div>
    </h_flex>
  );
}

function previewRow(preview: Preview | null, t: AgentsTheme): NativeElement {
  return (
    <h_flex
      mt={layout.RIGHT_SIDEBAR_AGENTS__PREVIEW_MARGIN_TOP_PX}
      w_full
      min_w={0}
      text_size={layout.RIGHT_SIDEBAR_AGENTS__PREVIEW_FONT_SIZE_PX}
      line_height={`${layout.RIGHT_SIDEBAR_AGENTS__PREVIEW_LINE_HEIGHT_PX}px`}
      text_color={t.muted}
    >
      {preview ? (
        <div
          flex_none
          font_medium
          text_color={fade(t.foreground, layout.RIGHT_SIDEBAR_AGENTS__FADE_FOREGROUND_OPACITY)}
        >
          {preview.role === ROLE.user ? "You" : AGENT_LABEL}
        </div>
      ) : null}
      {preview ? (
        <div flex_1 min_w={0} truncate>
          {`: ${preview.text}`}
        </div>
      ) : (
        <div min_w={0} truncate>
          {PREVIEW_EMPTY}
        </div>
      )}
    </h_flex>
  );
}

function sessionMeta(s: Session, t: AgentsTheme): NativeElement {
  return (
    <h_flex
      mt={layout.RIGHT_SIDEBAR_AGENTS__AGENT_META_MARGIN_TOP_PX}
      gap={layout.RIGHT_SIDEBAR_AGENTS__AGENT_META_GAP_PX}
      items_center
      text_size={layout.RIGHT_SIDEBAR_AGENTS__META_FONT_SIZE_PX}
      line_height={`${layout.RIGHT_SIDEBAR_AGENTS__META_LINE_HEIGHT_PX}px`}
      text_color={t.muted}
    >
      <div flex_none>{OMP_LABEL}</div>
      {separator(t)}
      <div flex_none>{ago(s.updatedAt)}</div>
      {s.model ? separator(t) : null}
      {s.model ? (
        <div min_w={0} truncate>
          {s.model}
        </div>
      ) : null}
      {separator(t)}
      <div min_w={0} truncate>
        {s.cwd || UNKNOWN_FOLDER}
      </div>
    </h_flex>
  );
}

function ago(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "Unknown time";
  const diff = Date.now() - ms;
  if (diff < 60000) return "Just now";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function countLabel(shown: number, loaded: number): string {
  if (shown !== loaded) return `${shown} of ${loaded} sessions`;
  return `${shown} session${shown === 1 ? "" : "s"}`;
}

function countBar(
  shown: number,
  loaded: number,
  t: AgentsTheme,
  { barHeightPx = layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_HEIGHT_PX }: { barHeightPx?: number } = {},
): NativeElement {
  return (
    <h_flex
      h={barHeightPx}
      flex_none
      items_center
      pl={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_LEFT_PX}
      pr={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_RIGHT_PX}
      border_b={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BORDER_WIDTH_PX}
      border_color={t.border}
      bg={fade(t.raised, layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)}
    >
      <div
        flex_1
        min_w={0}
        truncate
        text_size={layout.RIGHT_SIDEBAR_AGENTS__COUNT_FONT_SIZE_PX}
        font_semibold
      >
        {countLabel(shown, loaded)}
      </div>
    </h_flex>
  );
}

function noLiveAgentsLine(t: AgentsTheme): NativeElement {
  return (
    <h_flex
      px={layout.RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_X_PX}
      py={layout.RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_Y_PX}
      text_size={layout.RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_FONT_SIZE_PX}
      text_color={t.muted}
    >
      No live agents
    </h_flex>
  );
}

function errorLine(message: string, t: AgentsTheme): NativeElement {
  return (
    <v_flex
      px={layout.RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_X_PX}
      py={layout.RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_Y_PX}
      text_size={layout.RIGHT_SIDEBAR_AGENTS__ERROR_FONT_SIZE_PX}
      text_color={t.blocked}
    >
      {message}
    </v_flex>
  );
}

function loadingLine(
  t: AgentsTheme,
  { iconSizePx = layout.RIGHT_SIDEBAR_AGENTS__LOADING_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      px={layout.RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_X_PX}
      py={layout.RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_Y_PX}
      gap={layout.RIGHT_SIDEBAR_AGENTS__LOADING_GAP_PX}
      items_center
      text_size={layout.RIGHT_SIDEBAR_AGENTS__LOADING_FONT_SIZE_PX}
      text_color={t.muted}
    >
      <svg
        path={ICON.spinner}
        size={iconSizePx}
        flex_none
        text_color={t.working}
        spin={layout.RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS}
      />
      Scanning sessions
    </h_flex>
  );
}

export default class RightSidebarAgents {
  coordination = new AgentSessionCoordination();
  scope: string = SCOPE.workspace;
  search!: InputState;

  init(_props: unknown, cx: Context): void {
    this.scope = SCOPE.workspace;
    this.search = InputState.new({ placeholder: "Search sessions" });
    this.search.on("change", (_e: unknown, changeCx: Context) => changeCx.notify());
    this.coordination.start(cx);
  }

  resume(session: Session): void {
    resumeOmpSession(session);
  }

  row(a: AgentInfo, t: AgentsTheme): NativeElement {
    return (
      <h_flex
        id={`${AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX}${a.address}`}
        w_full
        min_w={0}
        flex_none
        px={layout.RIGHT_SIDEBAR_AGENTS__ROW_PADDING_X_PX}
        py={layout.RIGHT_SIDEBAR_AGENTS__ROW_PADDING_Y_PX}
        gap={layout.RIGHT_SIDEBAR_AGENTS__ROW_GAP_PX}
        items_start
        border_b={layout.RIGHT_SIDEBAR_AGENTS__LIVE_AGENT_ROW_BORDER_WIDTH_PX}
        border_color={t.border}
        cursor_pointer
        hover={(s: ReturnType<typeof h_flex>) => s.bg(t.hover)}
        role="button"
        accessibility_label={`${title(a)} — ${a.status}`}
        on_click={() => focusLiveAgent(a.address)}
      >
        <v_flex flex_1 min_w={0}>
          {rowTitle(title(a), t)}
          {agentMeta(a, t)}
        </v_flex>
      </h_flex>
    );
  }

  historyRow(s: Session, t: AgentsTheme): NativeElement {
    return (
      <h_flex
        id={`${AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX}${s.path}`}
        w_full
        min_w={0}
        flex_none
        px={layout.RIGHT_SIDEBAR_AGENTS__ROW_PADDING_X_PX}
        py={layout.RIGHT_SIDEBAR_AGENTS__ROW_PADDING_Y_PX}
        gap={layout.RIGHT_SIDEBAR_AGENTS__ROW_GAP_PX}
        items_start
        border_b={layout.RIGHT_SIDEBAR_AGENTS__SESSION_ROW_BORDER_WIDTH_PX}
        border_color={t.border}
        cursor_pointer
        hover={(st: ReturnType<typeof h_flex>) => st.bg(t.hover)}
        role="button"
        accessibility_label={`Resume ${s.title}`}
        on_click={() => this.resume(s)}
      >
        <v_flex flex_1 min_w={0}>
          {rowTitle(s.title, t)}
          {previewRow(s.preview, t)}
          {sessionMeta(s, t)}
        </v_flex>
      </h_flex>
    );
  }

  groupHeader(label: string, count: number, t: AgentsTheme): NativeElement {
    return (
      <h_flex
        w_full
        h={layout.RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_HEIGHT_PX}
        flex_none
        items_center
        gap={layout.RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_GAP_PX}
        px={layout.RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_PADDING_X_PX}
        border_t={layout.RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_BORDER_WIDTH_PX}
        border_b={layout.RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_BORDER_WIDTH_PX}
        border_color={t.border}
        bg={fade(t.raised, layout.RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)}
      >
        <div
          flex_1
          min_w={0}
          truncate
          text_size={layout.RIGHT_SIDEBAR_AGENTS__COUNT_FONT_SIZE_PX}
          font_semibold
        >
          {label}
        </div>
        <div
          flex_none
          px={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_X_PX}
          py={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_Y_PX}
          rounded={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_RADIUS_PX}
          border_1
          border_color={t.border}
          bg={t.background}
          text_size={layout.RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_FONT_SIZE_PX}
          font_semibold
        >
          {String(count)}
        </div>
      </h_flex>
    );
  }

  agentSessionScopeToggleGroup(
    scope: string,
    workspaceAvailable: boolean,
    projectAvailable: boolean,
    t: AgentsTheme,
  ): NativeElement {
    const seg = (key: string, label: string, available: boolean): NativeElement => {
      const active = scope === key;
      return (
        <div
          id={`${AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX}${key}`}
          flex_1
          min_w={0}
          h={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_HEIGHT_PX}
          flex
          items_center
          justify_center
          rounded={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_RADIUS_PX}
          px={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_PADDING_X_PX}
          text_size={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_FONT_SIZE_PX}
          font_medium
          bg={
            active
              ? fade(t.foreground, layout.RIGHT_SIDEBAR_AGENTS__SCOPE_ACTIVE_BACKGROUND_OPACITY)
              : undefined
          }
          text_color={scopeTextColor(active, available, t)}
          border_1={active}
          border_color={active ? t.border : undefined}
          cursor_pointer={!active && available}
          hover={!active && available ? (s) => s.bg(t.hover).text_color(t.foreground) : undefined}
          opacity={available ? undefined : layout.RIGHT_SIDEBAR_AGENTS__UNAVAILABLE_SCOPE_OPACITY}
          on_click={(_e: unknown, clickCx: Context) => {
            if (!available || this.scope === key) return;
            this.scope = key;
            clickCx.notify();
          }}
        >
          {label}
        </div>
      );
    };

    return (
      <h_flex
        w_full
        p={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_PADDING_PX}
        gap={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_GAP_PX}
        rounded={layout.RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_RADIUS_PX}
        border_1
        border_color={t.border}
        bg={fade(t.raised, layout.RIGHT_SIDEBAR_AGENTS__SCOPE_GROUP_BACKGROUND_OPACITY)}
      >
        {seg(SCOPE.workspace, "Workspace", workspaceAvailable)}
        {seg(SCOPE.project, "Project", projectAvailable)}
        {seg(SCOPE.all, "All", true)}
      </h_flex>
    );
  }

  searchBar(t: AgentsTheme): NativeElement {
    const q = this.search.value();
    return (
      <h_flex
        w_full
        h={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_HEIGHT_PX}
        px={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_PADDING_X_PX}
        gap={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_GAP_PX}
        items_center
        rounded={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_RADIUS_PX}
        border_1
        border_color={t.border}
        bg={fade(t.input, layout.RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_BACKGROUND_OPACITY)}
      >
        <svg
          path={ICON.search}
          size={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_ICON_SIZE_PX}
          flex_none
          text_color={t.muted}
        />
        <Input
          state={this.search}
          flex_1
          min_w={0}
          text_size={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_INPUT_FONT_SIZE_PX}
          text_color={t.foreground}
          bg={TRANSPARENT}
        />
        {q ? (
          <div
            id={AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID}
            size={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_SIZE_PX}
            flex_none
            flex
            items_center
            justify_center
            rounded={layout.RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_RADIUS_PX}
            cursor_pointer
            text_color={t.muted}
            hover={(s: ReturnType<typeof h_flex>) => s.text_color(t.foreground).bg(t.hover)}
            on_click={(_e: unknown, clickCx: Context) => {
              this.search.set_value("");
              clickCx.notify();
            }}
          >
            <svg path={ICON.clear} size={layout.RIGHT_SIDEBAR_AGENTS__CLEAR_ICON_SIZE_PX} />
          </div>
        ) : null}
      </h_flex>
    );
  }

  controls(
    t: AgentsTheme,
    scope: string,
    workspaceAvailable: boolean,
    projectAvailable: boolean,
  ): NativeElement {
    return (
      <v_flex
        flex_none
        px={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_X_PX}
        py={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_Y_PX}
        gap={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_GAP_PX}
        border_b={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_BORDER_WIDTH_PX}
        border_color={t.border}
      >
        <v_flex w_full min_w={0}>
          <div
            truncate
            text_size={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_TITLE_FONT_SIZE_PX}
            font_semibold
          >
            Agent Session History
          </div>
          <div
            truncate
            text_size={layout.RIGHT_SIDEBAR_AGENTS__CONTROLS_DESCRIPTION_FONT_SIZE_PX}
            text_color={t.muted}
          >
            Resume past sessions
          </div>
        </v_flex>
        {this.agentSessionScopeToggleGroup(scope, workspaceAvailable, projectAvailable, t)}
        {this.searchBar(t)}
      </v_flex>
    );
  }

  close(): void {
    this.coordination.close();
  }

  render(): NativeElement {
    return rightSidebarFrame(this.renderBody());
  }

  renderBody(): NativeElement {
    const t = agentsTheme();
    const sp = discoverSpaces();
    const activeSpace = sp.find((s) => s.active);
    const workspaceAvailable = Boolean(activeSpace);
    const { projectFolder, projectPaths, isSameProject } = resolveProjectScope(activeSpace, sp);
    const projectAvailable = Boolean(projectFolder);
    const effectiveScope = effectiveScopeOf(this.scope, workspaceAvailable, projectAvailable);
    const filtered = liveAgents(
      discoverLiveAgents(),
      effectiveScope,
      activeSpace,
      sp,
      isSameProject,
    );
    const history = searchedHistory(
      scopedHistory(
        this.coordination.history,
        effectiveScope,
        activeSpace,
        projectAvailable ? projectPaths : null,
      ),
      this.search.value().trim().toLowerCase(),
    );

    return (
      <v_flex
        id={AGENT_SESSIONS__ROOT_ID}
        size_full
        min_h={0}
        overflow_hidden
        text_color={t.foreground}
      >
        {this.controls(t, effectiveScope, workspaceAvailable, projectAvailable)}
        {countBar(history.length, this.coordination.history.length, t)}
        {this.sessionList(t, filtered, history)}
      </v_flex>
    );
  }

  emptyState(t: AgentsTheme): NativeElement {
    return (
      <v_flex
        size_full
        items_center
        justify_center
        px={layout.RIGHT_SIDEBAR_AGENTS__EMPTY_STATE_PADDING_X_PX}
        text_color={t.muted}
      >
        <div
          mb={layout.RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_MARGIN_BOTTOM_PX}
          opacity={layout.RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_OPACITY}
        >
          <svg path={ICON.empty} size={layout.RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_SIZE_PX} />
        </div>
        <div
          text_size={layout.RIGHT_SIDEBAR_AGENTS__EMPTY_TITLE_FONT_SIZE_PX}
          font_medium
          text_center
        >
          {this.coordination.history.length
            ? "No sessions match the current filters"
            : "No agent sessions found"}
        </div>
      </v_flex>
    );
  }

  sessionList(t: AgentsTheme, filtered: AgentInfo[], history: Session[]): NativeElement {
    return (
      <v_flex id={AGENT_SESSIONS__LIVE_AGENTS_LIST_ID} flex_1 min_h={0} overflow_y_scrollbar>
        {this.groupHeader("Live agents", filtered.length, t)}
        {filtered.map((a) => this.row(a, t))}
        {!filtered.length ? noLiveAgentsLine(t) : null}
        {this.groupHeader("Past sessions", history.length, t)}
        {this.coordination.historyError ? errorLine(this.coordination.historyError ?? "", t) : null}
        {this.coordination.historyLoading && !this.coordination.history.length
          ? loadingLine(t)
          : null}
        {history.map((s) => this.historyRow(s, t))}
        {!this.coordination.historyLoading && !history.length ? this.emptyState(t) : null}
      </v_flex>
    );
  }
}
