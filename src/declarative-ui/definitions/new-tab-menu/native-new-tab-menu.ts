import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__NEW_TAB_MENU,
  PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
  PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG,
  PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import {
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  MOD__HEADER_ID,
  MOD__NEW_TAB_MENU_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  KEYBOARD__ENTER_KEY,
  KEYBOARD__ESCAPE_KEY,
} from "../../../config/system-settings/keyboard.js";
import {
  NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID,
  NEW_TAB_MENU__MODEL_PICKER_ID,
  NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX,
  NEW_TAB_MENU__NEW_TERMINAL_TAB_ID,
  NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID,
  NEW_TAB_MENU__POPUP_ID,
  NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX,
  NEW_TAB_MENU__TIP_ID_PREFIX,
  NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID,
  NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID,
} from "../../../config/definitions/ui-ids/new-tab-menu-ids.js";
import { NEW_TAB_MENU__ASSET_PATHS } from "../../../config/definitions/new-tab-menu-assets.js";
import {
  FREEBUFF__AGENT_NAME,
  FREEBUFF__APP_ID,
  FREEBUFF__TERMINAL_LABEL,
} from "../../../config/definitions/freebuff.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__MAIN_CONTENT_ID,
} from "../../../config/definitions/layout-ids.js";
import {
  View,
  div,
  svg,
  image,
  type AsyncContext,
  type Color,
  type Context,
  type FocusHandle,
  type KeyEvent,
  type MouseMoveEvent,
  type NativeElement,
} from "gpui-kit";
import { v_flex, h_flex, InputState, Input, HoverCard } from "gpui-base";
import {
  checking,
  theme,
  spaces,
  run,
  props,
  closeOverlay,
  openOverlay,
  keys,
  window as appWindow,
  shared,
  setShared,
  exec,
} from "herdr";
import { NEW_TAB_MENU__MODEL_SPECS } from "../../../config/definitions/new-tab-models.js";
import { hasAgentLaunchOptions } from "../../../config/definitions/agent-catalog.js";
import {
  createNewTabMenuAgentCatalog,
  type NewTabMenuInventory,
} from "../../../composables/new-tab-menu/new-tab-menu-agent-catalog.js";
import { createNewTabMenuModelSelection } from "../../../composables/new-tab-menu/new-tab-menu-model-selection.js";
import { detectFreebuff } from "../../../services/agent-discovery/catalog.js";
import {
  emptyAgentState,
  freebuffRun,
  freebuffVisible,
  installedEnabledAgents,
  type AgentRow,
} from "./rows.js";
import { readManagerSettings } from "../../../services/agent-launch/manager-config.js";
import type { ModelRow } from "../../../services/new-tab-menu/model-cache.js";
import { buildLaunchArgv } from "../../../services/new-tab-menu/launch-args.js";
import {
  NEW_TAB_MENU__AGENT_MENU_WIDTH_PX,
  NEW_TAB_MENU__AGENT_ARROW_ICON_SIZE_PX,
  NEW_TAB_MENU__AGENT_ARROW_PX,
  NEW_TAB_MENU__AGENT_BUTTON_RADIUS_PX,
  NEW_TAB_MENU__AGENT_ARROW_RADIUS_PX,
  NEW_TAB_MENU__AGENT_CELL_WIDTH_PX,
  NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT,
  NEW_TAB_MENU__AGENT_GAP_PX,
  NEW_TAB_MENU__AGENT_VIEW_PADDING_PX,
  NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY,
  NEW_TAB_MENU__FILTER_INPUT_TEXT_SIZE_PX,
  NEW_TAB_MENU__FILTER_ROW_GAP_PX,
  NEW_TAB_MENU__FILTER_ROW_HEIGHT_PX,
  NEW_TAB_MENU__FILTER_ROW_MARGIN_BOTTOM_PX,
  NEW_TAB_MENU__FILTER_ROW_PADDING_X_PX,
  NEW_TAB_MENU__FILTER_ROW_RADIUS_PX,
  NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_GAP_PX,
  NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_HEIGHT_PX,
  NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_WIDTH_PX,
  NEW_TAB_MENU__HEADING_PADDING_BOTTOM_PX,
  NEW_TAB_MENU__HEADING_PADDING_TOP_PX,
  NEW_TAB_MENU__HEADING_PADDING_X_PX,
  NEW_TAB_MENU__HEADING_TEXT_SIZE_PX,
  NEW_TAB_MENU__HOVER_CARD_OPEN_DELAY_MS,
  NEW_TAB_MENU__HOVER_CARD_CLOSE_DELAY_MS,
  NEW_TAB_MENU__MENU_ROW_GAP_PX,
  NEW_TAB_MENU__MENU_ROW_HEIGHT_PX,
  NEW_TAB_MENU__MENU_ROW_HINT_MAX_WIDTH_PX,
  NEW_TAB_MENU__MENU_ROW_HINT_PADDING_LEFT_PX,
  NEW_TAB_MENU__MENU_ROW_ICON_SIZE_PX,
  NEW_TAB_MENU__MENU_ROW_PADDING_X_PX,
  NEW_TAB_MENU__MENU_ROW_RADIUS_PX,
  NEW_TAB_MENU__PADDING_PX,
  NEW_TAB_MENU__PANEL_GAP_PX,
  NEW_TAB_MENU__PANEL_RADIUS_PX,
  NEW_TAB_MENU__PANEL_SEPARATOR_HEIGHT_PX,
  NEW_TAB_MENU__PANEL_TEXT_SIZE_PX,
  NEW_TAB_MENU__PICKER_PADDING_PX,
  NEW_TAB_MENU__PROGRAM_IMAGE_RADIUS_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_HEIGHT_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_X_PX,
  NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_Y_PX,
  NEW_TAB_MENU__SEARCH_ICON_SIZE_PX,
  NEW_TAB_MENU__TIP_ARROW_HEIGHT_PX,
  NEW_TAB_MENU__TIP_ARROW_PADDING_TOP_PX,
  NEW_TAB_MENU__TIP_ARROW_WIDTH_PX,
  NEW_TAB_MENU__TIP_BUTTON_ICON_SIZE_PX,
  NEW_TAB_MENU__TIP_GAP_PX,
  NEW_TAB_MENU__TIP_HEIGHT_PX,
  NEW_TAB_MENU__TIP_KEY_GAP_PX,
  NEW_TAB_MENU__TIP_KEY_RADIUS_PX,
  NEW_TAB_MENU__TIP_KEY_SIZE_PX,
  NEW_TAB_MENU__TIP_KEY_TEXT_SIZE_PX,
  NEW_TAB_MENU__TIP_LABEL_TEXT_SIZE_PX,
  NEW_TAB_MENU__TIP_MARGIN_TOP_PX,
  NEW_TAB_MENU__TIP_PADDING_X_PX,
  NEW_TAB_MENU__TIP_RADIUS_PX,
  NEW_TAB_MENU__AGENT_LIST_TRANSITION_MS,
  NEW_TAB_MENU__VISIBLE_MODEL_COUNT,
  NEW_TAB_MENU__WINDOW_MARGIN_PX,
} from "../../../config/ui-settings/new-tab-menu.js";

type MenuTheme = {
  popover: Color;
  border: Color;
  dim: Color;
  ring: Color;
  input: Color;
  muted: Color;
  foreground: Color;
  selected: Color;
  hover: Color;
};
type Edge = { key: string; left: number; right: number; bottom: number };
type MenuEdge = { left: number; right: number; bottom: number };
type MenuRow = {
  label: string;
  icon?: string;
  image?: string;
  hint?: string;
  tip?: string;
  section?: string;
  settings?: boolean;
  disabled?: boolean;
  sep?: boolean;
  id: string;
  config?: AgentRow;
  program?: AgentRow;
  run?: () => void;
  stay?: (cx: Context) => void;
};

function uniqueModelRows(models: ModelRow[]): ModelRow[] {
  const seen = new Set(["default"]);
  return models.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function hintCaps(hint: string | undefined): string[] {
  if (!hint) return [];
  return hint.includes("+") ? hint.split("+") : [...hint];
}

type MenuState = {
  agents: AgentRow[] | null;
  disabled: Set<string>;
  herdrEnv: boolean;
  freebuff: boolean | undefined;
  ready: boolean;
};

const INVENTORY_KEY = "agent-manager.inventory";

let disabledAgents = new Set<string>();

const MENU_BOUNDS_KEY = `${MOD__NEW_TAB_MENU_ID}.bounds`;
const AGENT_VIEW =
  NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT * NEW_TAB_MENU__AGENT_CELL_WIDTH_PX +
  NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT * NEW_TAB_MENU__AGENT_GAP_PX +
  NEW_TAB_MENU__AGENT_VIEW_PADDING_PX;

function launchTarget(agent: AgentRow, unofficial: boolean, state: MenuState): AgentRow | null {
  if (unofficial) return freebuffVisible(state.freebuff) ? agent : null;
  return (
    installedEnabledAgents(state.agents, state.disabled).find((item) => item.key === agent.key) ??
    null
  );
}

function agentLaunchOptionsX(left: number, right: number, windowWidth: number): number {
  return Math.max(
    NEW_TAB_MENU__WINDOW_MARGIN_PX,
    Math.min(
      (left + right) / 2 - NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_WIDTH_PX / 2,
      windowWidth - NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_WIDTH_PX - NEW_TAB_MENU__WINDOW_MARGIN_PX,
    ),
  );
}

function menuWidth(n: number): number {
  if (n > NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT) return NEW_TAB_MENU__AGENT_MENU_WIDTH_PX;
  return (
    2 * NEW_TAB_MENU__PADDING_PX +
    Math.max(
      NEW_TAB_MENU__AGENT_CELL_WIDTH_PX,
      n * NEW_TAB_MENU__AGENT_CELL_WIDTH_PX + (n - 1) * NEW_TAB_MENU__AGENT_GAP_PX,
    )
  );
}

function unofficialAgentGroupOrder(rows: MenuRow[]): MenuRow[] {
  const saved = shared("rail.order") as { unofficial?: unknown } | null;
  const order = Array.isArray(saved?.unofficial) ? (saved?.unofficial as string[]) : [];
  const rank = (row: MenuRow): number => {
    const i = order.indexOf(row.tip ?? "");
    return i < 0 ? order.length : i;
  };
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

function shortcut(name: string): string {
  const k = keys().find((b) => b.section === "global" && b.action === name);
  if (!k?.keys.trim()) return "";
  const mac = appWindow()?.platform === "macos";
  const names: Record<string, string> = mac
    ? { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", fn: "fn" }
    : { ctrl: "Ctrl", alt: "Alt", shift: "Shift", cmd: "Super", fn: "Fn" };
  const alias: Record<string, string> = {
    secondary: mac ? "cmd" : "ctrl",
    super: "cmd",
    win: "cmd",
  };
  return k.keys
    .trim()
    .split(/\s+/)
    .map((stroke) => {
      const parts = stroke.split("-");
      let key = parts.pop() ?? "";
      if (key === "") {
        key = "-";
        parts.pop();
      }
      const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
      if (/^[A-Z]$/.test(key)) held.add("shift");
      const label =
        key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
      return [
        ...Object.keys(names)
          .filter((m) => held.has(m))
          .map((m) => names[m]),
        label,
      ].join(mac ? "" : "+");
    })
    .join(" ");
}

function resolveFreebuff(
  detected: boolean | undefined,
  inventory: NewTabMenuInventory | null,
  disabled: Set<string>,
): boolean | undefined {
  const found =
    detected === undefined && typeof inventory?.freebuff === "boolean"
      ? inventory.freebuff
      : detected;
  return found === true && disabled.has(FREEBUFF__APP_ID) ? false : found;
}

function firstPaintDisabled(
  machine: string | null,
  inventory: NewTabMenuInventory | null,
): Set<string> {
  if (machine) return new Set();
  return new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : disabledAgents);
}

export default class NewTabMenu extends View {
  catalog = createNewTabMenuAgentCatalog();
  modelSelection = createNewTabMenuModelSelection();
  at = 0;
  selectedItemId: string | null = null;
  hoveredItemId: string | null = null;
  focusedTarget: "menu" | "filter" | null = null;
  closed = false;
  agentAt = 0;
  tipHot: string | null = null;
  handle!: FocusHandle;
  input!: InputState;
  machine: string | null = null;
  disabled = new Set<string>();
  disabledReady = false;
  herdrEnv = true;
  herdrEnvReady = false;
  freebuff: boolean | undefined;
  hoverAgent: AgentRow | null = null;
  menuEdge: MenuEdge | null = null;
  rowEdge: Edge | null = null;

  get highlightedItemId(): string | null {
    return this.list()[this.at]?.id ?? null;
  }

  close(): void {
    this.closed = true;
  }

  init(_props: unknown, cx: AsyncContext): void {
    this.closed = false;
    this.at = 0;
    this.selectedItemId = null;
    this.hoveredItemId = null;
    this.agentAt = 0;
    this.tipHot = null;
    this.modelSelection.reset();
    this.handle = cx.focus_handle();
    this.focusedTarget = "menu";
    this.handle.focus();
    this.closeAgentLaunchOptions();
    this.input = InputState.new({ placeholder: "Search models…" });
    this.input.on("change", (_e, eventCx) => {
      this.modelSelection.state.filter = this.input.value();
      this.at = 0;
      eventCx.notify();
    });
    this.input.on("submit", (_e, eventCx) => this.choose(this.at, eventCx));

    const machine = spaces().find((s) => s.active)?.machine ?? null;
    this.machine = machine;
    const restored = this.catalog.restore(machine, machine ? null : shared(INVENTORY_KEY));
    const inventory = restored.inventory;
    this.restoreFirstPaint(machine, inventory);

    cx.spawn((taskCx) => this.loadManager(taskCx));
    if (!checking()) {
      cx.spawn(async (taskCx) => {
        const freebuff = await detectFreebuff(exec, machine);
        if (this.closed) return;
        this.freebuff = freebuff;
        taskCx.notify();
      });
    }
    cx.spawn(async (taskCx) => {
      const changed = await this.catalog.refresh(
        machine,
        inventory?.agents ?? restored.cached ?? null,
        () => this.machine === machine,
      );
      if (changed && !this.closed) taskCx.notify();
    });
  }

  restoreFirstPaint(machine: string | null, inventory: NewTabMenuInventory | null): void {
    this.disabled = firstPaintDisabled(machine, inventory);
    this.disabledReady = Array.isArray(inventory?.disabled) || Boolean(machine);
    this.restoreInventoryOptions(inventory);
  }

  restoreInventoryOptions(inventory: NewTabMenuInventory | null): void {
    this.herdrEnvReady = typeof inventory?.herdrEnv === "boolean";
    this.herdrEnv = this.herdrEnvReady ? Boolean(inventory?.herdrEnv) : true;
    this.freebuff = typeof inventory?.freebuff === "boolean" ? inventory.freebuff : undefined;
  }

  async loadManager(taskCx: Context): Promise<void> {
    const manager = await readManagerSettings();
    if (this.closed) return;
    this.disabled = this.machine ? new Set() : manager.disabled;
    this.herdrEnv = manager.herdrEnv;
    if (!this.machine) disabledAgents = new Set(this.disabled);
    this.disabledReady = true;
    this.herdrEnvReady = true;
    taskCx.notify();
  }

  machineChanged(): boolean {
    return (spaces().find((s) => s.active)?.machine ?? null) !== this.machine;
  }

  currentState(): MenuState {
    const inventoryValue = this.machine ? null : shared(INVENTORY_KEY);
    const inventory = this.catalog.inventory(inventoryValue);
    const agents = this.catalog.current(inventoryValue);
    const disabled = new Set(
      Array.isArray(inventory?.disabled) ? inventory.disabled : this.disabled,
    );
    const herdrEnv = typeof inventory?.herdrEnv === "boolean" ? inventory.herdrEnv : this.herdrEnv;
    return {
      agents,
      disabled,
      herdrEnv,
      freebuff: resolveFreebuff(this.freebuff, inventory, disabled),
      ready: this.disabledReady && this.herdrEnvReady && Boolean(agents),
    };
  }

  createRows(): MenuRow[] {
    const space = spaces().find((s) => s.active);
    return [
      {
        label: "New Terminal",
        icon: "square-terminal",
        hint: shortcut(`${MOD__HEADER_ID}.new-tab`),
        tip: "new-terminal",
        id: "new-terminal",
        run: () =>
          run(
            HERDR__COMMAND_ID.tabNew,
            space ? { space: space.id, ...(space.folder ? { folder: space.folder } : {}) } : {},
          ),
      },
    ];
  }

  agentRows(): MenuRow[] {
    const state = this.currentState();
    if (!state.ready) return [];
    const official = installedEnabledAgents(state.agents, state.disabled);
    const showFreebuff = freebuffVisible(state.freebuff);
    if (!official.length && state.freebuff === undefined) return [];
    const rows: MenuRow[] = official.map((a) => ({
      label: a.name ?? a.key ?? "",
      program: a,
      hint: "",
      id: a.key,
      ...this.agentAction(a),
    }));
    if (showFreebuff) {
      const freebuff = {
        key: FREEBUFF__APP_ID,
        name: FREEBUFF__AGENT_NAME,
        run: freebuffRun(state.agents),
      };
      rows.push({
        label: FREEBUFF__AGENT_NAME,
        hint: "",
        image: "freebuff.png",
        section: "Unofficial",
        tip: FREEBUFF__TERMINAL_LABEL,
        id: FREEBUFF__APP_ID,
        run: () => this.launch(freebuff, undefined, true),
      });
    }
    const settings: MenuRow = {
      label: "Agent Settings",
      icon: "bot",
      settings: true,
      id: "settings",
      run: () =>
        run(HERDR__COMMAND_ID.layoutSelect, {
          stack: LAYOUT__MAIN_CONTENT_ID,
          child: LAYOUT__AGENT_SETTINGS_PAGE_ID,
        }),
    };
    if (emptyAgentState(official.length, showFreebuff)) return [settings];
    return [...rows, settings];
  }

  agentAction(agent: AgentRow): Pick<MenuRow, "run" | "stay" | "config"> {
    if (hasAgentLaunchOptions(agent.key))
      return { run: () => this.launchConfigured(agent), config: agent };
    if (Object.hasOwn(NEW_TAB_MENU__MODEL_SPECS, agent.key ?? ""))
      return { stay: (cx) => this.pickModel(agent, cx) };
    return { run: () => this.launch(agent) };
  }

  modelRows(): MenuRow[] {
    const { agent, models, failed, filter } = this.modelSelection.state;
    if (!agent) return [];
    const seed = NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""];
    const modelRows = seed?.models ?? models;
    const rows: MenuRow[] = [
      {
        label: "Default",
        hint: "its own",
        id: `${agent.key}-default`,
        run: () => this.launch(agent),
      },
    ];
    if (!modelRows)
      return [
        ...rows,
        {
          label: failed ? "Could not list its models" : "Asking the agent…",
          disabled: true,
          id: `${agent.key}-error`,
        },
      ];
    const all = uniqueModelRows(modelRows);
    const q = filter.trim().toLowerCase();
    const matching = q ? all.filter((m) => `${m.label} ${m.id}`.toLowerCase().includes(q)) : all;
    return [
      ...rows,
      ...(all.length
        ? matching.map((m) => ({
            label: m.label,
            hint: m.id,
            id: `${agent.key}-${m.id}`,
            run: () => this.launch(agent, m.id),
          }))
        : [{ label: "No models listed", disabled: true, id: `${agent.key}-none` }]),
      ...(all.length && q && !matching.length
        ? [{ label: "No models match", disabled: true, id: `${agent.key}-no-match` }]
        : []),
    ];
  }

  list(): MenuRow[] {
    return this.modelSelection.state.agent
      ? this.modelRows()
      : [...this.createRows(), ...this.agentRows()];
  }

  wheel(rows: number): { start: number; rows: MenuRow[] } {
    const list = this.list();
    const start = Math.max(0, Math.min(this.at - rows + 1, list.length - rows));
    return { start, rows: list.slice(start, start + rows) };
  }

  move(dir: number): void {
    const list = this.list();
    for (let n = 0, i = this.at; n < list.length; n++) {
      i = (i + dir + list.length) % list.length;
      if (!list[i].disabled) {
        this.at = i;
        return;
      }
    }
  }

  edge(toEnd: boolean): void {
    const list = this.list();
    const i = toEnd
      ? list.map((r) => !r.disabled).lastIndexOf(true)
      : list.findIndex((r) => !r.disabled);
    if (i >= 0) this.at = i;
  }

  pickModel(agent: AgentRow, cx: Context): void {
    const request = this.modelSelection.select(agent, this.at);
    this.at = 0;
    this.input.set_value("");
    this.focusedTarget = "filter";
    this.input.focus();
    cx.timer.after(0, () => this.input.focus());
    if (request === null) return;
    cx.spawn(async (taskCx) => {
      await this.modelSelection.load(agent, request);
      if (!this.closed) taskCx.notify();
    });
  }

  back(): void {
    this.at = this.modelSelection.state.backAt;
    this.modelSelection.back();
    this.focusedTarget = "menu";
    this.handle.focus();
  }

  launchConfigured(agent: AgentRow): void {
    const state = this.currentState();
    const current = installedEnabledAgents(state.agents, state.disabled).find(
      (item) => item.key === agent.key,
    );
    if (!state.ready || !current || this.machineChanged()) return;
    this.hoverConfig(current, true, true);
  }

  launch(agent: AgentRow, model?: string, unofficial = false): void {
    const state = this.currentState();
    if (!state.ready || this.machineChanged()) return;
    const target = launchTarget(agent, unofficial, state);
    if (!target) return;
    const space = spaces().find((s) => s.active);
    run(HERDR__COMMAND_ID.tabNew, {
      space: space?.id,
      ...(space?.folder ? { folder: space.folder } : {}),
      argv: buildLaunchArgv(target, model, state.herdrEnv),
    });
  }

  choose(i: number, cx: Context): void {
    const row = this.list()[i];
    if (!row || row.disabled) return;
    this.selectedItemId = row.id;
    if (row.stay) {
      row.stay(cx);
      cx.notify();
      return;
    }
    this.closeMenu();
    row.run?.();
  }

  icon(row: MenuRow, size: number, t: MenuTheme): NativeElement {
    const p = row.program;
    if (p?.icon)
      return p.tint
        ? svg(String(p.icon)).size(size).flex_none().text_color(t.muted)
        : image(String(p.icon)).size(size).flex_none();
    if (row.image)
      return image(sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.image}`))
        .size(size)
        .flex_none()
        .rounded(NEW_TAB_MENU__PROGRAM_IMAGE_RADIUS_PX);
    if (row.icon)
      return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.icon}.svg`))
        .size(size)
        .flex_none()
        .text_color(t.muted);
    return div().w(size).flex_none();
  }

  heading(label: string, t: MenuTheme): NativeElement {
    return div()
      .px(NEW_TAB_MENU__HEADING_PADDING_X_PX)
      .pt(NEW_TAB_MENU__HEADING_PADDING_TOP_PX)
      .pb(NEW_TAB_MENU__HEADING_PADDING_BOTTOM_PX)
      .text_size(NEW_TAB_MENU__HEADING_TEXT_SIZE_PX)
      .text_color(t.dim)
      .child(label);
  }

  filterRow(t: MenuTheme): NativeElement {
    return h_flex()
      .w_full()
      .h(NEW_TAB_MENU__FILTER_ROW_HEIGHT_PX)
      .min_h(0)
      .px(NEW_TAB_MENU__FILTER_ROW_PADDING_X_PX)
      .gap(NEW_TAB_MENU__FILTER_ROW_GAP_PX)
      .items_center()
      .rounded(NEW_TAB_MENU__FILTER_ROW_RADIUS_PX)
      .mb(NEW_TAB_MENU__FILTER_ROW_MARGIN_BOTTOM_PX)
      .border_1()
      .border_color(t.ring)
      .bg(t.input)
      .child(
        svg(PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG)
          .size(NEW_TAB_MENU__SEARCH_ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted),
      )
      .child(
        Input.new(this.input)
          .flex_1()
          .min_w(0)
          .text_size(NEW_TAB_MENU__FILTER_INPUT_TEXT_SIZE_PX)
          .text_color(t.foreground)
          .bg("#00000000"),
      );
  }

  hoverConfig(agent: AgentRow, hovered: boolean, launchNow = false): void {
    if (!hovered) return;
    const open = shared(MOD__AGENT_LAUNCH_OPTIONS_ID) as { id?: string; key?: string } | null;
    if (open?.key === agent.key && !launchNow) return;
    if (open?.id) closeOverlay(open.id);
    const id = openOverlay({
      mod: MOD__AGENT_LAUNCH_OPTIONS_ID,
      kind: "window",
      width: NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_WIDTH_PX,
      at: this.agentLaunchOptionsAt(agent),
      props: {
        menu: (props() as { overlay?: string } | null)?.overlay,
        space: spaces().find((s) => s.active)?.id,
        name: agent.name,
        key: agent.key,
        argv: agent.run,
        icon: agent.icon,
        tint: agent.tint,
        launchNow,
      },
    });
    setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, { id, key: agent.key });
  }

  closeAgentLaunchOptions(): void {
    const open = shared(MOD__AGENT_LAUNCH_OPTIONS_ID) as { id?: string } | null;
    if (!open) return;
    if (open.id) closeOverlay(open.id);
    setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
  }

  closeMenu(): void {
    this.closeAgentLaunchOptions();
    const overlay = (props() as { overlay?: string } | null)?.overlay;
    if (overlay) closeOverlay(overlay);
    setShared(MENU_BOUNDS_KEY, null);
  }

  trackBounds(e: MouseMoveEvent): void {
    if (!e.local_position || !e.bounds) return;
    const left = e.position.x - e.local_position.x;
    const top = e.position.y - e.local_position.y;
    const bounds = {
      left,
      top,
      right: left + e.bounds.width,
      bottom: top + e.bounds.height,
    };
    const previous = shared(MENU_BOUNDS_KEY) as typeof bounds | null;
    if (
      previous?.left === bounds.left &&
      previous.top === bounds.top &&
      previous.right === bounds.right &&
      previous.bottom === bounds.bottom
    )
      return;
    setShared(MENU_BOUNDS_KEY, bounds);
  }

  trackMenu(e: MouseMoveEvent): void {
    if (!e.local_position || !e.bounds) return;
    const left = e.position.x - e.local_position.x;
    this.menuEdge = {
      left,
      right: left + e.bounds.width,
      bottom: e.position.y - e.local_position.y + e.bounds.height + NEW_TAB_MENU__PADDING_PX,
    };
    this.openHover();
  }

  openHover(): void {
    if (!this.hoverAgent || !this.menuEdge) return;
    this.rowEdge = {
      key: String(this.hoverAgent.key),
      left: this.menuEdge.left,
      right: this.menuEdge.right,
      bottom: this.menuEdge.bottom,
    };
    this.hoverConfig(this.hoverAgent, true);
  }

  agentLaunchOptionsAt(agent: AgentRow): "pointer" | { x: number; y: number } {
    const r = this.rowEdge;
    if (!r || r.key !== agent.key) return "pointer";
    const vp =
      (
        globalThis.window as unknown as
          | { viewport_size?(): { width: number; height: number } }
          | undefined
      )?.viewport_size?.() ?? null;
    const y = r.bottom + NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_GAP_PX;
    if (!vp) return { x: agentLaunchOptionsX(r.left, r.right, Number.MAX_SAFE_INTEGER), y };
    return {
      x: agentLaunchOptionsX(r.left, r.right, vp.width),
      y: Math.max(
        NEW_TAB_MENU__WINDOW_MARGIN_PX,
        Math.min(
          y,
          vp.height - NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_HEIGHT_PX - NEW_TAB_MENU__WINDOW_MARGIN_PX,
        ),
      ),
    };
  }

  iconButton(row: MenuRow, i: number, t: MenuTheme): NativeElement {
    let id: string;
    if (row.id === "new-terminal") id = NEW_TAB_MENU__NEW_TERMINAL_TAB_ID;
    else if (row.settings) id = NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID;
    else id = `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}${row.id}`;
    return h_flex()
      .id(id)
      .size(NEW_TAB_MENU__AGENT_CELL_WIDTH_PX)
      .flex_none()
      .items_center()
      .justify_center()
      .rounded(NEW_TAB_MENU__AGENT_BUTTON_RADIUS_PX)
      .cursor_pointer()
      .when(i === this.at, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover))
      .role("button")
      .accessibility_label(row.label)
      .when(!row.config && !row.tip, (el) =>
        el.tooltip(row.hint ? `${row.label}  ${row.hint}` : row.label),
      )
      .on_mouse_move((e, cx) => {
        if (!e.local_position || !e.bounds) return;
        if (!row.config) {
          this.hoverAgent = null;
          this.closeAgentLaunchOptions();
        } else {
          this.hoverAgent = row.config;
          this.openHover();
        }
        this.hoveredItemId = row.id;
        if (this.at !== i) {
          this.at = i;
          cx.notify();
        }
      })
      .on_hover((hovered, cx) => {
        if (hovered) this.hoveredItemId = row.id;
        else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
        if (row.tip) {
          const next = hovered ? row.tip : null;
          if (this.tipHot !== next) {
            this.tipHot = next;
            cx.notify();
          }
        }
        if (!hovered && this.hoverAgent === (row.config ?? null)) this.hoverAgent = null;
      })
      .on_click((_e, cx) => this.choose(i, cx))
      .child(this.icon(row, NEW_TAB_MENU__TIP_BUTTON_ICON_SIZE_PX, t));
  }

  operationBar(t: MenuTheme): NativeElement {
    const row = this.createRows()[0];
    return h_flex()
      .items_center()
      .child(this.tipButton(row, 0, t));
  }

  tipButton(row: MenuRow, i: number, t: MenuTheme): NativeElement {
    const button = this.iconButton(row, i, t);
    if (!row.tip) return button;
    return HoverCard.new(`${NEW_TAB_MENU__TIP_ID_PREFIX}${row.tip}`)
      .flex_none()
      .anchor("top_center")
      .open_delay(NEW_TAB_MENU__HOVER_CARD_OPEN_DELAY_MS)
      .close_delay(NEW_TAB_MENU__HOVER_CARD_CLOSE_DELAY_MS)
      .trigger(button)
      .content(this.tipHot === row.tip ? this.terminalTip(row) : div());
  }

  terminalTip(row: MenuRow): NativeElement {
    const caps = hintCaps(row.hint);
    const card = h_flex()
      .h(NEW_TAB_MENU__TIP_HEIGHT_PX)
      .px(NEW_TAB_MENU__TIP_PADDING_X_PX)
      .gap(NEW_TAB_MENU__TIP_GAP_PX)
      .items_center()
      .rounded(NEW_TAB_MENU__TIP_RADIUS_PX)
      .border_1()
      .border_color("#e4e4e7")
      .bg("#f4f4f5")
      .shadow_md()
      .child(
        div()
          .text_size(NEW_TAB_MENU__TIP_LABEL_TEXT_SIZE_PX)
          .font_medium()
          .text_color("#18181b")
          .child(row.label),
      )
      .when(caps.length > 0, (el) =>
        el.child(
          h_flex()
            .gap(NEW_TAB_MENU__TIP_KEY_GAP_PX)
            .children(
              caps.map((key) =>
                div()
                  .size(NEW_TAB_MENU__TIP_KEY_SIZE_PX)
                  .rounded(NEW_TAB_MENU__TIP_KEY_RADIUS_PX)
                  .bg("#a1a1aa")
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_size(NEW_TAB_MENU__TIP_KEY_TEXT_SIZE_PX)
                  .text_color("#18181b")
                  .child(key),
              ),
            ),
        ),
      );
    return div()
      .relative()
      .mt(NEW_TAB_MENU__TIP_MARGIN_TOP_PX)
      .pt(NEW_TAB_MENU__TIP_ARROW_PADDING_TOP_PX)
      .child(card)
      .child(
        div()
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .flex()
          .justify_center()
          .child(
            svg(PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG)
              .w(NEW_TAB_MENU__TIP_ARROW_WIDTH_PX)
              .h(NEW_TAB_MENU__TIP_ARROW_HEIGHT_PX)
              .flex_none(),
          ),
      );
  }

  agentGroups(): { official: MenuRow[]; unofficial: MenuRow[]; settings: MenuRow | undefined } {
    const rows = this.agentRows();
    return {
      official: rows.filter((row) => !row.section && !row.settings),
      unofficial: unofficialAgentGroupOrder(rows.filter((row) => row.section === "Unofficial")),
      settings: rows.find((row) => row.settings),
    };
  }

  agentBar(t: MenuTheme): NativeElement {
    const groups = this.agentGroups();
    const rows = [
      ...groups.official,
      ...groups.unofficial,
      ...(groups.settings ? [groups.settings] : []),
    ];
    const last = Math.max(0, rows.length - NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT);
    const at = Math.max(0, Math.min(this.agentAt, last));
    const overflow = rows.length > NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT;
    const icons = h_flex()
      .relative()
      .flex_none()
      .items_center()
      .gap(NEW_TAB_MENU__AGENT_GAP_PX)
      .left(-at * (NEW_TAB_MENU__AGENT_CELL_WIDTH_PX + NEW_TAB_MENU__AGENT_GAP_PX))
      .transition("left", { duration: NEW_TAB_MENU__AGENT_LIST_TRANSITION_MS, easing: "ease-out" })
      .children(rows.map((row, n) => this.tipButton(row, 1 + n, t)));
    const viewport = div().w(AGENT_VIEW).flex_none().overflow_x_hidden().child(icons);
    return h_flex()
      .w_full()
      .items_center()
      .justify_center()
      .gap(NEW_TAB_MENU__AGENT_GAP_PX)
      .on_mouse_move((e) => this.trackMenu(e))
      .on_scroll_wheel((e, cx) => {
        if (!e.delta.y || !overflow) return;
        this.agentAt = Math.max(0, Math.min(this.agentAt + (e.delta.y > 0 ? 1 : -1), last));
        cx.stop_propagation();
        cx.notify();
      })
      .when(overflow, (el) =>
        el
          .child(this.agentArrow(-1, at > 0, t))
          .child(viewport)
          .child(this.agentArrow(1, at < last, t)),
      )
      .when(!overflow, (el) =>
        el.child(
          h_flex()
            .items_center()
            .gap(NEW_TAB_MENU__AGENT_GAP_PX)
            .children(rows.map((row, n) => this.tipButton(row, 1 + n, t))),
        ),
      );
  }

  agentArrow(dir: number, enabled: boolean, t: MenuTheme): NativeElement {
    return div()
      .id(dir < 0 ? NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID : NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID)
      .size(NEW_TAB_MENU__AGENT_ARROW_PX)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(NEW_TAB_MENU__AGENT_ARROW_RADIUS_PX)
      .role("button")
      .accessibility_label(dir < 0 ? "Previous agents" : "More agents")
      .on_hover((hovered) => {
        if (!hovered) return;
        this.hoverAgent = null;
        this.closeAgentLaunchOptions();
      })
      .when(enabled, (el) =>
        el
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => {
            this.agentAt += dir;
            this.agentAt = Math.max(
              0,
              Math.min(
                this.agentAt,
                Math.max(0, this.agentRows().length - NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT),
              ),
            );
            cx.notify();
          }),
      )
      .opacity(enabled ? 1 : NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY)
      .child(
        svg(
          dir < 0
            ? PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG
            : PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
        )
          .size(NEW_TAB_MENU__AGENT_ARROW_ICON_SIZE_PX)
          .flex_none()
          .text_color(t.muted),
      );
  }

  row(row: MenuRow, i: number, t: MenuTheme, onActivate?: (cx: Context) => void): NativeElement {
    const id =
      row.id === "back"
        ? NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID
        : `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}${row.id}`;
    return v_flex()
      .when(row.sep, (el) =>
        el.child(
          div()
            .mx(NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_X_PX)
            .my(NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_Y_PX)
            .h(NEW_TAB_MENU__ROW_SEPARATOR_HEIGHT_PX)
            .bg(t.border),
        ),
      )
      .child(
        h_flex()
          .id(id)
          .h(NEW_TAB_MENU__MENU_ROW_HEIGHT_PX)
          .px(NEW_TAB_MENU__MENU_ROW_PADDING_X_PX)
          .gap(NEW_TAB_MENU__MENU_ROW_GAP_PX)
          .rounded(NEW_TAB_MENU__MENU_ROW_RADIUS_PX)
          .items_center()
          .whitespace_nowrap()
          .font_medium()
          .text_color(row.disabled ? t.dim : t.foreground)
          .when(i === this.at && !row.disabled, (el) => el.bg(t.selected))
          .when(!row.disabled, (el) =>
            el
              .on_hover((hovered, cx) => {
                if (hovered) this.hoveredItemId = row.id;
                else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
                if (!hovered || i < 0 || this.at === i) return;
                this.at = i;
                cx.notify();
              })
              .on_click((_e, cx) => (onActivate ? onActivate(cx) : this.choose(i, cx))),
          )
          .child(this.icon(row, NEW_TAB_MENU__MENU_ROW_ICON_SIZE_PX, t))
          .child(div().flex_1().min_w(0).truncate().child(row.label))
          .child(
            div()
              .flex_none()
              .pl(NEW_TAB_MENU__MENU_ROW_HINT_PADDING_LEFT_PX)
              .max_w(NEW_TAB_MENU__MENU_ROW_HINT_MAX_WIDTH_PX)
              .truncate()
              .text_color(t.muted)
              .child(row.hint ?? ""),
          ),
      );
  }

  handleKeyDown(e: KeyEvent, cx: Context, picking: AgentRow | null): void {
    if (e.key === "down" || e.key === "right") this.move(1);
    else if (e.key === "up" || e.key === "left") this.move(-1);
    else if (e.key === "home") this.edge(false);
    else if (e.key === "end") this.edge(true);
    else if (e.key === KEYBOARD__ENTER_KEY || e.key === "space") this.choose(this.at, cx);
    else if (e.key === KEYBOARD__ESCAPE_KEY) {
      if (!picking) return this.closeMenu();
      this.back();
    } else return;
    cx.notify();
  }

  render(): NativeElement {
    const t = theme() as unknown as MenuTheme;
    return this.modelSelection.state.agent ? this.renderPicker(t) : this.renderPalette(t);
  }

  // The popup is frame "none" and fixed at 288px, so this panel draws its own box and sizes
  // itself to its rows. A press outside the panel closes the menu.
  renderPalette(t: MenuTheme): NativeElement {
    return v_flex()
      .id(NEW_TAB_MENU__POPUP_ID)
      .track_focus(this.handle)
      .w(menuWidth(this.agentRows().length))
      .p(NEW_TAB_MENU__PADDING_PX)
      .gap(NEW_TAB_MENU__PANEL_GAP_PX)
      .bg(t.popover)
      .rounded(NEW_TAB_MENU__PANEL_RADIUS_PX)
      .border_1()
      .border_color(t.border)
      .shadow_md()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_move((e) => this.trackBounds(e))
      .on_mouse_down_out(() => {
        if (!shared(MOD__AGENT_LAUNCH_OPTIONS_ID)) this.closeMenu();
      })
      .text_size(NEW_TAB_MENU__PANEL_TEXT_SIZE_PX)
      .on_key_down((e, cx) => this.handleKeyDown(e, cx, null))
      .on_scroll_wheel((e, cx) => {
        if (!e.delta.y) return;
        this.move(e.delta.y > 0 ? 1 : -1);
        cx.notify();
      })
      .child(this.operationBar(t))
      .child(div().w_full().h(NEW_TAB_MENU__PANEL_SEPARATOR_HEIGHT_PX).bg(t.border))
      .child(this.agentBar(t));
  }

  renderPicker(t: MenuTheme): NativeElement {
    const picking = this.modelSelection.state.agent;
    const page = this.wheel(NEW_TAB_MENU__VISIBLE_MODEL_COUNT);
    return v_flex()
      .id(NEW_TAB_MENU__MODEL_PICKER_ID)
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(NEW_TAB_MENU__PICKER_PADDING_PX)
      .bg(t.popover)
      .rounded(NEW_TAB_MENU__PANEL_RADIUS_PX)
      .border_1()
      .border_color(t.border)
      .shadow_md()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_move((e) => this.trackBounds(e))
      .on_mouse_down_out(() => {
        if (!shared(MOD__AGENT_LAUNCH_OPTIONS_ID)) this.closeMenu();
      })
      .text_size(NEW_TAB_MENU__PANEL_TEXT_SIZE_PX)
      .on_key_down((e, cx) => this.handleKeyDown(e, cx, picking))
      .on_scroll_wheel((e, cx) => {
        if (!e.delta.y) return;
        this.move(e.delta.y > 0 ? 1 : -1);
        cx.notify();
      })
      .child(this.heading(picking?.name ?? "", t))
      .child(this.filterRow(t))
      .children(page.rows.map((row, j) => this.row(row, page.start + j, t)))
      .child(
        this.row(
          { label: "Back", icon: "chevron-left", sep: true, id: "back" },
          -1,
          t,
          (clickCx) => {
            this.back();
            clickCx.notify();
          },
        ),
      );
  }
}

function sharedAsset(path: string): string {
  return (
    NEW_TAB_MENU__ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
