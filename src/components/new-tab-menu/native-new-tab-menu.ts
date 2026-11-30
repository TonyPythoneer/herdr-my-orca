import {
  NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID,
  NEW_TAB_MENU__MODEL_PICKER_ID,
  NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX,
  NEW_TAB_MENU__NEW_TERMINAL_TAB_ID,
  NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID,
  NEW_TAB_MENU__POPUP_ID,
  NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX,
  NEW_TAB_MENU__TIP_ID_PREFIX,
} from "../../config/definitions/ui-ids/new-tab-menu-ids.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__CENTER_STACK_ID,
} from "../../config/definitions/layout-ids.js";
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
import { MODELS } from "../../config/definitions/new-tab-models.js";
import {
  currentInventory,
  emptyAgentState,
  freebuffRun,
  freebuffVisible,
  installedEnabledAgents,
  mergeInventory,
  type AgentRow,
} from "./rows.js";
import { detectFreebuff } from "../../services/agent-launch/freebuff.js";
import { readManagerSettings } from "../../services/agent-launch/manager-config.js";
import {
  cachedModels,
  probeModels,
  type ModelRow,
} from "../../services/new-tab-menu/model-cache.js";
import { fetchAgentCatalog } from "../../services/new-tab-menu/catalog.js";
import { buildLaunchArgv } from "../../services/new-tab-menu/launch-args.js";
import {
  NEW_TAB_MENU__AGENT_MENU_WIDTH_PX,
  NEW_TAB_MENU__AGENT_ARROW_PX,
  NEW_TAB_MENU__AGENT_CELL_WIDTH_PX,
  NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT,
  NEW_TAB_MENU__AGENT_GAP_PX,
  NEW_TAB_MENU__AGENT_VIEW_PADDING_PX,
  NEW_TAB_MENU__FLYOUT_GAP_PX,
  NEW_TAB_MENU__FLYOUT_HEIGHT_PX,
  NEW_TAB_MENU__FLYOUT_WIDTH_PX,
  NEW_TAB_MENU__HOVER_CARD_OPEN_DELAY_MS,
  NEW_TAB_MENU__PADDING_PX,
  NEW_TAB_MENU__AGENT_RAIL_TRANSITION_MS,
  NEW_TAB_MENU__VISIBLE_MODEL_COUNT,
  NEW_TAB_MENU__WINDOW_MARGIN_PX,
} from "../../config/ui-settings/new-tab-menu.js";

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

type InventoryState = {
  at?: number;
  agents?: AgentRow[];
  disabled?: string[];
  freebuff?: boolean;
  herdrEnv?: boolean;
};
type MenuState = {
  agents: AgentRow[] | null;
  disabled: Set<string>;
  herdrEnv: boolean;
  freebuff: boolean | undefined;
  ready: boolean;
};

const agentsByMachine = new Map<string, AgentRow[]>();
const agentsFailedByMachine = new Map<string, boolean>();
const INVENTORY_KEY = "agent-manager.inventory";

let disabledAgents = new Set<string>();

function recentInventory(): InventoryState | null {
  return currentInventory(shared(INVENTORY_KEY)) as InventoryState | null;
}

const MENU_BOUNDS_KEY = "orca-tab-dropdown.bounds";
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
      (left + right) / 2 - NEW_TAB_MENU__FLYOUT_WIDTH_PX / 2,
      windowWidth - NEW_TAB_MENU__FLYOUT_WIDTH_PX - NEW_TAB_MENU__WINDOW_MARGIN_PX,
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

// The rail's Unofficial swap order (shared key "rail.order", set by orca-sidebar-projects) decides
// this group's order. A row's tip is its agent key. Unsaved rows keep their place after saved ones.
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
  inventory: InventoryState | null,
  disabled: Set<string>,
): boolean | undefined {
  const found =
    detected === undefined && typeof inventory?.freebuff === "boolean"
      ? inventory.freebuff
      : detected;
  return found === true && disabled.has("freebuff") ? false : found;
}

function firstPaintDisabled(machine: string | null, inventory: InventoryState | null): Set<string> {
  if (machine) return new Set();
  return new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : disabledAgents);
}

export default class NewMenu extends View {
  at = 0;
  backAt = 0;
  agentAt = 0;
  tipHot: string | null = null;
  picking: AgentRow | null = null;
  models: ModelRow[] | null = null;
  modelsFailed = false;
  filter = "";
  handle!: FocusHandle;
  input!: InputState;
  machine: string | null = null;
  agents: AgentRow[] | null = null;
  agentsFailed = false;
  disabled = new Set<string>();
  disabledReady = false;
  herdrEnv = true;
  herdrEnvReady = false;
  freebuff: boolean | undefined;
  hoverAgent: AgentRow | null = null;
  menuEdge: MenuEdge | null = null;
  rowEdge: Edge | null = null;

  init(_props: unknown, cx: AsyncContext): void {
    this.at = 0;
    this.backAt = 0;
    this.agentAt = 0;
    this.tipHot = null;
    this.picking = null;
    this.models = null;
    this.modelsFailed = false;
    this.filter = "";
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.closeAgentLaunchOptions();
    this.input = InputState.new({ placeholder: "Search models…" });
    this.input.on("change", (_e, eventCx) => {
      this.filter = this.input.value();
      this.at = 0;
      eventCx.notify();
    });
    this.input.on("submit", (_e, eventCx) => this.choose(this.at, eventCx));

    const machine = spaces().find((s) => s.active)?.machine ?? null;
    this.machine = machine;
    const key = machine ?? "__local__";
    const inventory = machine ? null : recentInventory();
    const cached = agentsByMachine.get(key);
    this.restoreFirstPaint(machine, key, inventory, cached);

    cx.spawn((taskCx) => this.loadManager(taskCx));
    if (!checking()) {
      cx.spawn(async (taskCx) => {
        this.freebuff = await detectFreebuff(exec, machine);
        taskCx.notify();
      });
    }
    cx.spawn((taskCx) => this.refreshCatalog(taskCx, { machine, key, inventory, cached }));
  }

  restoreFirstPaint(
    machine: string | null,
    key: string,
    inventory: InventoryState | null,
    cached: AgentRow[] | undefined,
  ): void {
    this.agents = cached?.length
      ? mergeInventory(cached, inventory?.agents)
      : (inventory?.agents ?? cached ?? null);
    this.agentsFailed = agentsFailedByMachine.get(key) ?? false;
    this.disabled = firstPaintDisabled(machine, inventory);
    this.disabledReady = Array.isArray(inventory?.disabled) || Boolean(machine);
    this.restoreInventoryOptions(inventory);
  }

  restoreInventoryOptions(inventory: InventoryState | null): void {
    this.herdrEnvReady = typeof inventory?.herdrEnv === "boolean";
    this.herdrEnv = this.herdrEnvReady ? Boolean(inventory?.herdrEnv) : true;
    this.freebuff = typeof inventory?.freebuff === "boolean" ? inventory.freebuff : undefined;
  }

  async loadManager(taskCx: Context): Promise<void> {
    const manager = await readManagerSettings();
    this.disabled = this.machine ? new Set() : manager.disabled;
    this.herdrEnv = manager.herdrEnv;
    if (!this.machine) disabledAgents = new Set(this.disabled);
    this.disabledReady = true;
    this.herdrEnvReady = true;
    taskCx.notify();
  }

  async refreshCatalog(
    taskCx: Context,
    {
      machine,
      key,
      inventory,
      cached,
    }: {
      machine: string | null;
      key: string;
      inventory: InventoryState | null;
      cached: AgentRow[] | undefined;
    },
  ): Promise<void> {
    let known: AgentRow[];
    try {
      known = await fetchAgentCatalog(machine);
    } catch {
      agentsFailedByMachine.set(key, true);
      if (this.machine === machine) {
        this.agentsFailed = true;
        if (!this.agents) this.agents = inventory?.agents ?? cached ?? null;
        taskCx.notify();
      }
      return;
    }
    agentsByMachine.set(key, known);
    agentsFailedByMachine.set(key, false);
    if (this.machine === machine) {
      this.agents = known;
      this.agentsFailed = false;
      taskCx.notify();
    }
  }

  machineChanged(): boolean {
    return (spaces().find((s) => s.active)?.machine ?? null) !== this.machine;
  }

  currentState(): MenuState {
    const inventory = this.machine ? null : recentInventory();
    const agents = inventory?.agents
      ? mergeInventory(this.agents ?? [], inventory.agents)
      : this.agents;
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
        hint: shortcut("orca-header.new-tab"),
        tip: "new-terminal",
        id: "new-terminal",
        run: () =>
          run(
            "tab.new",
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
      const freebuff = { key: "freebuff", name: "FreeBuff CLI", run: freebuffRun(state.agents) };
      rows.push({
        label: "FreeBuff CLI",
        hint: "",
        image: "freebuff.png",
        section: "Unofficial",
        tip: "freebuff",
        id: "freebuff",
        run: () => this.launch(freebuff, undefined, true),
      });
    }
    const settings: MenuRow = {
      label: "Agent Settings",
      icon: "bot",
      settings: true,
      id: "settings",
      run: () =>
        run("layout.select", {
          stack: LAYOUT__CENTER_STACK_ID,
          child: LAYOUT__AGENT_SETTINGS_PAGE_ID,
        }),
    };
    if (emptyAgentState(official.length, showFreebuff)) return [settings];
    return [...rows, settings];
  }

  agentAction(agent: AgentRow): Pick<MenuRow, "run" | "stay" | "config"> {
    const seed = MODELS[agent.key ?? ""];
    if (seed?.launchOptions) return { run: () => this.launchConfigured(agent), config: agent };
    if (seed) return { stay: (cx) => this.pickModel(agent, cx) };
    return { run: () => this.launch(agent) };
  }

  modelRows(): MenuRow[] {
    const agent = this.picking;
    if (!agent) return [];
    const seed = MODELS[agent.key ?? ""];
    const models = seed?.models ?? this.models;
    const rows: MenuRow[] = [
      {
        label: "Default",
        hint: "its own",
        id: `${agent.key}-default`,
        run: () => this.launch(agent),
      },
    ];
    if (!models)
      return [
        ...rows,
        {
          label: this.modelsFailed ? "Could not list its models" : "Asking the agent…",
          disabled: true,
          id: `${agent.key}-error`,
        },
      ];
    const all = uniqueModelRows(models);
    const q = this.filter.trim().toLowerCase();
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
    return this.picking ? this.modelRows() : [...this.createRows(), ...this.agentRows()];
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
    this.backAt = this.at;
    this.picking = agent;
    this.at = 0;
    this.filter = "";
    this.input.set_value("");
    this.models = cachedModels(agent.key ?? "");
    this.modelsFailed = false;
    this.input.focus();
    cx.timer.after(0, () => this.input.focus());
    const probe = MODELS[agent.key ?? ""].probe;
    if (this.models || !probe) return;
    cx.spawn(async (taskCx) => {
      try {
        const models = await probeModels(agent.key ?? "", probe);
        if (!models) return;
        if (this.picking === agent) this.models = models;
      } catch {
        if (this.picking === agent) this.modelsFailed = true;
      }
      taskCx.notify();
    });
  }

  back(): void {
    this.picking = null;
    this.at = this.backAt;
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
    run("tab.new", {
      space: space?.id,
      ...(space?.folder ? { folder: space.folder } : {}),
      argv: buildLaunchArgv(target, model, state.herdrEnv),
    });
  }

  choose(i: number, cx: Context): void {
    const row = this.list()[i];
    if (!row || row.disabled) return;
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
      return image(sharedAsset(`mods/orca-tab-dropdown/${row.image}`))
        .size(size)
        .flex_none()
        .rounded(4);
    if (row.icon)
      return svg(sharedAsset(`mods/orca-tab-dropdown/${row.icon}.svg`))
        .size(size)
        .flex_none()
        .text_color(t.muted);
    return div().w(size).flex_none();
  }

  heading(label: string, t: MenuTheme): NativeElement {
    return div().px(8).pt(8).pb(4).text_size(11).text_color(t.dim).child(label);
  }

  filterRow(t: MenuTheme): NativeElement {
    return h_flex()
      .w_full()
      .h(32)
      .min_h(0)
      .px(8)
      .gap(6)
      .items_center()
      .rounded(8)
      .mb(4)
      .border_1()
      .border_color(t.ring)
      .bg(t.input)
      .child(
        svg("mods/orca-assets/search--orca-tab-dropdown.svg")
          .size(14)
          .flex_none()
          .text_color(t.muted),
      )
      .child(
        Input.new(this.input)
          .flex_1()
          .min_w(0)
          .text_size(12)
          .text_color(t.foreground)
          .bg("#00000000"),
      );
  }

  hoverConfig(agent: AgentRow, hovered: boolean, launchNow = false): void {
    if (!hovered) return;
    const open = shared("orca-agent-flyout") as { id?: string; key?: string } | null;
    if (open?.key === agent.key && !launchNow) return;
    if (open?.id) closeOverlay(open.id);
    const id = openOverlay({
      mod: "orca-agent-flyout",
      kind: "window",
      width: NEW_TAB_MENU__FLYOUT_WIDTH_PX,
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
    setShared("orca-agent-flyout", { id, key: agent.key });
  }

  closeAgentLaunchOptions(): void {
    const open = shared("orca-agent-flyout") as { id?: string } | null;
    if (!open) return;
    if (open.id) closeOverlay(open.id);
    setShared("orca-agent-flyout", null);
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
    const y = r.bottom + NEW_TAB_MENU__FLYOUT_GAP_PX;
    if (!vp) return { x: agentLaunchOptionsX(r.left, r.right, Number.MAX_SAFE_INTEGER), y };
    return {
      x: agentLaunchOptionsX(r.left, r.right, vp.width),
      y: Math.max(
        NEW_TAB_MENU__WINDOW_MARGIN_PX,
        Math.min(y, vp.height - NEW_TAB_MENU__FLYOUT_HEIGHT_PX - NEW_TAB_MENU__WINDOW_MARGIN_PX),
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
      .size(36)
      .flex_none()
      .items_center()
      .justify_center()
      .rounded(7)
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
        if (this.at !== i) {
          this.at = i;
          cx.notify();
        }
      })
      .on_hover((hovered, cx) => {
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
      .child(this.icon(row, 18, t));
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
      .close_delay(0)
      .trigger(button)
      .content(this.tipHot === row.tip ? this.terminalTip(row) : div());
  }

  terminalTip(row: MenuRow): NativeElement {
    let caps: string[] = [];
    if (row.hint) caps = row.hint.includes("+") ? row.hint.split("+") : [...row.hint];
    const card = h_flex()
      .h(34)
      .px(10)
      .gap(10)
      .items_center()
      .rounded(8)
      .border_1()
      .border_color("#e4e4e7")
      .bg("#f4f4f5")
      .shadow_md()
      .child(div().text_size(13).font_medium().text_color("#18181b").child(row.label))
      .when(caps.length > 0, (el) =>
        el.child(
          h_flex()
            .gap(4)
            .children(
              caps.map((key) =>
                div()
                  .size(20)
                  .rounded(4)
                  .bg("#a1a1aa")
                  .flex()
                  .items_center()
                  .justify_center()
                  .text_size(12)
                  .text_color("#18181b")
                  .child(key),
              ),
            ),
        ),
      );
    return div()
      .relative()
      .mt(4)
      .pt(7)
      .child(card)
      .child(
        div()
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .flex()
          .justify_center()
          .child(svg("mods/orca-assets/tip-arrow--orca-tab-dropdown.svg").w(14).h(8).flex_none()),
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
      .left(-at * (36 + NEW_TAB_MENU__AGENT_GAP_PX))
      .transition("left", { duration: NEW_TAB_MENU__AGENT_RAIL_TRANSITION_MS, easing: "ease-out" })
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
      .size(NEW_TAB_MENU__AGENT_ARROW_PX)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(5)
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
      .opacity(enabled ? 1 : 0.35)
      .child(
        svg(
          dir < 0
            ? "mods/orca-assets/chevron-left--orca-header.svg"
            : "mods/orca-assets/chevron-right--orca-header.svg",
        )
          .size(14)
          .flex_none()
          .text_color(t.muted),
      );
  }

  row(row: MenuRow, i: number, t: MenuTheme, onClick?: (cx: Context) => void): NativeElement {
    const id =
      row.id === "back"
        ? NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID
        : `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}${row.id}`;
    return v_flex()
      .when(row.sep, (el) => el.child(div().mx(6).my(5).h(1).bg(t.border)))
      .child(
        h_flex()
          .id(id)
          .h(32)
          .px(8)
          .gap(8)
          .rounded(7)
          .items_center()
          .whitespace_nowrap()
          .font_medium()
          .text_color(row.disabled ? t.dim : t.foreground)
          .when(i === this.at && !row.disabled, (el) => el.bg(t.selected))
          .when(!row.disabled, (el) =>
            el
              .on_hover((hovered, cx) => {
                if (!hovered || i < 0 || this.at === i) return;
                this.at = i;
                cx.notify();
              })
              .on_click((_e, cx) => (onClick ? onClick(cx) : this.choose(i, cx))),
          )
          .child(this.icon(row, 16, t))
          .child(div().flex_1().min_w(0).truncate().child(row.label))
          .child(
            div()
              .flex_none()
              .pl(16)
              .max_w(110)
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
    else if (e.key === "enter" || e.key === "space") this.choose(this.at, cx);
    else if (e.key === "escape") {
      if (!picking) return this.closeMenu();
      this.back();
    } else return;
    cx.notify();
  }

  render(): NativeElement {
    const t = theme() as unknown as MenuTheme;
    return this.picking ? this.renderPicker(t) : this.renderPalette(t);
  }

  // The popup is frame "none" and fixed at 288px, so this panel draws its own box and sizes
  // itself to its rows. A press outside the panel closes the menu.
  renderPalette(t: MenuTheme): NativeElement {
    return v_flex()
      .id(NEW_TAB_MENU__POPUP_ID)
      .track_focus(this.handle)
      .w(menuWidth(this.agentRows().length))
      .p(NEW_TAB_MENU__PADDING_PX)
      .gap(6)
      .bg(t.popover)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .shadow_md()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_move((e) => this.trackBounds(e))
      .on_mouse_down_out(() => {
        if (!shared("orca-agent-flyout")) this.closeMenu();
      })
      .text_size(12)
      .on_key_down((e, cx) => this.handleKeyDown(e, cx, null))
      .on_scroll_wheel((e, cx) => {
        if (!e.delta.y) return;
        this.move(e.delta.y > 0 ? 1 : -1);
        cx.notify();
      })
      .child(this.operationBar(t))
      .child(div().w_full().h(1).bg(t.border))
      .child(this.agentBar(t));
  }

  renderPicker(t: MenuTheme): NativeElement {
    const picking = this.picking;
    const page = this.wheel(NEW_TAB_MENU__VISIBLE_MODEL_COUNT);
    return v_flex()
      .id(NEW_TAB_MENU__MODEL_PICKER_ID)
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(4)
      .bg(t.popover)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .shadow_md()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_move((e) => this.trackBounds(e))
      .on_mouse_down_out(() => {
        if (!shared("orca-agent-flyout")) this.closeMenu();
      })
      .text_size(12)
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

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
  "mods/orca-tab-dropdown/chevron-left.svg":
    "mods/orca-assets/chevron-left--orca-agent-settings.svg",
  "mods/orca-tab-dropdown/chevron-right.svg":
    "mods/orca-assets/chevron-right--orca-agent-settings.svg",
  "mods/orca-tab-dropdown/freebuff.png": "mods/orca-assets/freebuff--orca-tab-dropdown.png",
  "mods/orca-tab-dropdown/git-branch-plus.svg":
    "mods/orca-assets/git-branch-plus--orca-context-menu.svg",
  "mods/orca-tab-dropdown/search.svg": "mods/orca-assets/search--orca-tab-dropdown.svg",
  "mods/orca-tab-dropdown/square-terminal.svg":
    "mods/orca-assets/square-terminal--orca-agent-flyout.svg",
  "mods/orca-tab-dropdown/workflow.svg": "mods/orca-assets/workflow--orca-context-menu.svg",
});
function sharedAsset(path: string): string {
  return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}
