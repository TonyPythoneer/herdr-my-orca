import {
  BOTTOM_PORTS__BAR_PADDING_RIGHT_PX,
  BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX,
  BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX,
  BOTTOM_PORTS__BUTTON_GAP_PX,
  BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX,
  BOTTOM_PORTS__BUTTON_ICON_SIZE_PX,
  BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS,
  BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
  BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
  BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX,
} from "../../config/ui-settings/bottom-ports-layout.js";
import {
  BOTTOM_PORTS__CLOSE_BUTTON_ID,
  BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX,
  BOTTOM_PORTS__PORTS_BUTTON_ID,
  BOTTOM_PORTS__PORTS_POPOVER_ID,
  BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX,
} from "../../config/definitions/ui-ids/bottom-ports-ids.js";
import {
  PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID,
  PORTS__LIST_ITEM_ID_PREFIX,
} from "../../config/definitions/ui-ids/ports-ids.js";
import {
  View,
  div,
  svg,
  type AsyncContext,
  type ClickEvent,
  type Color,
  type Context,
  type Task,
} from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  checking,
  closeOverlay,
  nextCommand,
  notify,
  openOverlay,
  panes,
  props,
  run,
  setShared,
  settings,
  shared,
  spaces,
  theme,
  window as appWindow,
} from "herdr";
import {
  PANEL,
  addressForPort,
  browserUrlForPort,
  buildPorts,
  knownSpaces,
  openPortUrlInBrowser,
  panelAt,
  panelHeight,
  scanListeningProcesses,
  sections,
  terminatePortProcess,
  type Port,
} from "../../services/ports/scan.js";
import { copyText } from "../../services/desktop/clip.js";
import { IconButton } from "../../primitives/icon-button.js";
import { themeColor } from "../../primitives/theme-color.js";
import {
  PORTS__CACHE_TTL_MS,
  PORTS__SCAN_INTERVAL_MS,
} from "../../config/system-settings/ports.js";

const MOD = "orca-status-ports";
const SCAN_KEY = "orca-status-ports.scan";
const OVERLAY_KEY = "orca-status-ports.overlay";
const ICON = "mods/orca-assets";
const PLUG_ICON = `${ICON}/plug--orca-right-sidebar-placeholders.svg`;

type Anchor = { x: number; bottom: number };
type PanelProps = { panel?: boolean; externalOpen?: boolean; overlay?: string; anchor?: Anchor };
type ScanCache = { at: number; ports: Port[] };
type HostWindow = {
  viewport_size?(): { width?: number; height?: number } | null | undefined;
};
type PortSections = ReturnType<typeof sections>;
type PortTheme = {
  surface: Color;
  border: Color;
  hover: Color;
  muted: Color;
  foreground: Color;
  raised: Color;
  dim: Color;
  popover: Color;
  background: Color;
};

function panelProps(): PanelProps | null | undefined {
  return props() as PanelProps | null | undefined;
}

function savedScan(): ScanCache | null | undefined {
  return shared(SCAN_KEY) as ScanCache | null | undefined;
}

function savedOverlay(): string | null | undefined {
  return shared(OVERLAY_KEY) as string | null | undefined;
}

function messageOf(error: unknown): unknown {
  return (error as { message?: unknown } | null | undefined)?.message;
}

function portTheme(): PortTheme {
  const raw = theme();
  return {
    surface: themeColor(raw.surface),
    border: themeColor(raw.border),
    hover: themeColor(raw.hover),
    muted: themeColor(raw.muted),
    foreground: themeColor(raw.foreground),
    raised: themeColor(raw.raised),
    dim: themeColor(raw.dim),
    popover: themeColor(raw.popover),
    background: themeColor(raw.background),
  };
}

function fade(hex: Color | undefined, alpha: number): Color {
  const value = String(hex ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(value)) return value as Color;
  return `${value}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}` as Color;
}

export default class Ports extends View {
  timers: Task[] = [];
  declare hoveredPortId: string | null;
  declare scanError: string | null;
  declare scanning: boolean;
  declare externalOpen: boolean;
  declare scanned: Port[] | null;
  declare lastSignature: string | undefined;

  init(_props: unknown, cx: AsyncContext): void {
    this.hoveredPortId = null;
    this.scanError = null;
    this.scanning = false;
    this.externalOpen = panelProps()?.externalOpen === true;

    const saved = savedScan();
    this.scanned = saved && Date.now() - saved.at < PORTS__CACHE_TTL_MS ? saved.ports : null;
    if (checking()) return;
    this.refresh(cx);

    if (this.isPanel()) return;
    this.timers.push(cx.timer.every(PORTS__SCAN_INTERVAL_MS, (cxInner) => this.refresh(cxInner)));

    cx.spawn(async (cxInner) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "open") this.openPanel();
        else if (command === "refresh") this.refresh(cxInner);
      }
    });
  }

  isPanel(): boolean {
    return panelProps()?.panel === true;
  }

  get ports(): Port[] {
    return this.scanned ?? [];
  }

  async refresh(cx: AsyncContext): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    this.scanError = null;
    cx.notify();
    try {
      const { listeners, cwds } = await scanListeningProcesses();
      this.scanned = buildPorts(listeners, cwds, knownSpaces(spaces(), panes()));
      const signature = this.scanned.map((port) => `${port.id}:${port.kind}`).join("|");
      if (signature !== this.lastSignature) {
        this.lastSignature = signature;
        setShared(SCAN_KEY, { at: Date.now(), ports: this.scanned });
      }
    } catch (error: unknown) {
      this.scanError = String(messageOf(error) ?? error ?? "port scan failed");
    } finally {
      this.scanning = false;
      cx.notify();
    }
  }

  renderButton(cx: Context) {
    const t = portTheme();
    const view = sections(this.ports);
    const label =
      view.externalCount > 0
        ? `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"} · ${view.externalCount} external`
        : `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`;
    return h_flex()
      .w_full()
      .h_full()
      .items_center()
      .justify_center()
      .pr(BOTTOM_PORTS__BAR_PADDING_RIGHT_PX)
      .bg(t.surface)
      .border_t(1)
      .border_color(t.border)
      .child(
        h_flex()
          .id(BOTTOM_PORTS__PORTS_BUTTON_ID)
          .items_center()
          .gap(BOTTOM_PORTS__BUTTON_GAP_PX)
          .px(BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX)
          .py(BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX)
          .rounded(BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX)
          .role("button")
          .cursor_pointer()
          .accessibility_label(
            `Ports, ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`,
          )
          .tooltip(label)
          .hover((style) => style.bg(t.hover))
          .on_click(() => this.openPanel())
          .child(
            this.scanning
              ? svg(`${ICON}/loader-circle.svg`)
                  .size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX)
                  .flex_none()
                  .text_color(t.muted)
                  .spin(BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS)
              : svg(PLUG_ICON)
                  .size(BOTTOM_PORTS__BUTTON_ICON_SIZE_PX)
                  .flex_none()
                  .text_color(t.muted),
          )
          .child(
            div()
              .text_size(BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX)
              .text_color(t.muted)
              .child(String(view.workspaceCount)),
          ),
      );
  }

  openPanel(): void {
    const open = savedOverlay();
    if (open) closeOverlay(open);
    const size =
      (globalThis.window as unknown as HostWindow | undefined)?.viewport_size?.() ?? null;
    const height = panelHeight(sections(this.ports), false);
    const at = panelAt(size?.width ?? 1440, size?.height ?? 900, height);
    const id = openOverlay({
      mod: MOD,
      kind: "popup",
      width: PANEL.width,
      height,
      at,
      props: {
        panel: true,
        externalOpen: false,
        anchor: { x: at.x, bottom: (size?.height ?? 900) - PANEL.bar - PANEL.margin },
      },
    });
    setShared(OVERLAY_KEY, id);
  }

  toggleExternal(): void {
    const overlay = panelProps()?.overlay;
    const anchor = panelProps()?.anchor;
    this.externalOpen = !this.externalOpen;
    if (!overlay) return;
    closeOverlay(overlay);
    const height = panelHeight(sections(this.ports), this.externalOpen);
    openOverlay({
      mod: MOD,
      kind: "popup",
      width: PANEL.width,
      height,
      at: anchor ? { x: anchor.x, y: Math.max(PANEL.margin, anchor.bottom - height) } : "pointer",
      props: { panel: true, externalOpen: this.externalOpen, anchor },
    });
  }

  closePanel(): void {
    closeOverlay(panelProps()?.overlay as string);
  }

  goToSpace(spaceId: string): void {
    run("space.select", { id: spaceId });
    this.closePanel();
  }

  openInBrowser(port: Port): void {
    const url = browserUrlForPort(port);
    openPortUrlInBrowser(url, (appWindow() as { platform: string }).platform).catch(
      (error: unknown) =>
        notify({
          title: "Failed to open browser",
          body: String(messageOf(error) ?? error),
          level: "error",
        }),
    );
  }

  copyAddress(port: Port, cx: Context): void {
    copyText(addressForPort(port), cx);
    notify({ title: `Copied ${addressForPort(port)}`, level: "success" });
  }

  canStop(port: Port): boolean {
    return port.kind === "workspace" && Boolean(port.pid) && port.processName !== "Electron";
  }

  stop(port: Port, cx: AsyncContext): void {
    if (!this.canStop(port)) return;
    terminatePortProcess(port.pid!)
      .then(() => {
        notify({ title: `Stopped process on :${port.port}`, level: "success" });
        return this.refresh(cx);
      })
      .catch((error: unknown) =>
        notify({
          title: `Could not stop :${port.port}`,
          body: String(messageOf(error) ?? error),
          level: "error",
        }),
      );
  }

  mono(): string {
    return (settings()?.font_family ?? "JetBrains Mono") as string;
  }

  iconButton(
    id: string,
    icon: string,
    label: string,
    onActivate: (event: ClickEvent, cx: Context) => void,
  ) {
    return IconButton(
      id,
      label,
      svg(`${ICON}/${icon}.svg`).size(BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX).flex_none(),
      {
        t: portTheme(),
        size: BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX,
        radius: BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX,
        tooltip: label,
        onActivate,
      },
    );
  }

  header(t: PortTheme, view: PortSections) {
    return h_flex()
      .w_full()
      .h(PANEL.header)
      .flex_none()
      .items_center()
      .justify_between()
      .gap(8)
      .px(12)
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .items_center()
          .gap(6)
          .min_w(0)
          .child(svg(PLUG_ICON).size(12).flex_none().text_color(t.muted))
          .child(
            div()
              .min_w(0)
              .truncate()
              .text_size(11)
              .font_medium()
              .text_color(t.foreground)
              .child("Ports"),
          ),
      )
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(8)
          .child(
            div()
              .text_size(11)
              .text_color(t.muted)
              .child(`${view.workspaceCount} workspace · ${view.externalCount} external`),
          )
          .child(
            IconButton(BOTTOM_PORTS__CLOSE_BUTTON_ID, "Close", "×", {
              t,
              size: 24,
              radius: 6,
              border: t.border,
              bg: t.raised,
              color: t.foreground,
              textSize: 14,
              tooltip: "Close",
              onActivate: () => this.closePanel(),
            }),
          ),
      );
  }

  groupHeader(t: PortTheme, group: PortSections["groups"][number], first: boolean) {
    return h_flex()
      .w_full()
      .h(PANEL.group)
      .flex_none()
      .items_center()
      .justify_between()
      .gap(8)
      .px(12)
      .border_b(1)
      .border_color(fade(t.border, 0.4))
      .when(!first, (element) => element.border_t(1).border_color(fade(t.border, 0.4)))
      .child(
        div()
          .min_w(0)
          .truncate()
          .text_size(12)
          .font_medium()
          .text_color(t.foreground)
          .child(group.displayName || "Workspace"),
      )
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(6)
          .child(
            this.iconButton(
              `${BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX}${group.spaceId}`,
              "folder-open",
              "Go to Worktree",
              () => this.goToSpace(group.spaceId),
            ),
          )
          .child(
            div()
              .font_family(this.mono())
              .text_size(10)
              .text_color(t.dim)
              .child(String(group.ports.length)),
          ),
      );
  }

  ExternalPortsCollapsibleTrigger(t: PortTheme, view: PortSections) {
    const chevron = this.externalOpen
      ? `${ICON}/chevron-down--orca-files.svg`
      : "mods/orca-assets/chevron-right--orca-agent-settings.svg";
    return h_flex()
      .id(PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID)
      .w_full()
      .h(PANEL.group)
      .flex_none()
      .items_center()
      .gap(6)
      .px(12)
      .border_t(1)
      .border_color(fade(t.border, 0.6))
      .role("button")
      .cursor_pointer()
      .hover((style) => style.bg(t.hover))
      .on_click(() => this.toggleExternal())
      .child(svg(chevron).size(12).flex_none().text_color(t.muted))
      .child(div().text_size(11).font_medium().text_color(t.muted).child("EXTERNAL PORTS"))
      .child(div().flex_1())
      .child(
        div()
          .flex_none()
          .font_family(this.mono())
          .text_size(10)
          .text_color(t.dim)
          .child(String(view.externalCount)),
      );
  }

  portListItem(t: PortTheme, port: Port, external: boolean) {
    const hovered = this.hoveredPortId === port.id;
    const name = port.processName ?? (port.pid ? `PID ${port.pid}` : "Unknown process");
    const address = addressForPort(port);
    return h_flex()
      .id(`${PORTS__LIST_ITEM_ID_PREFIX}${port.id}`)
      .w_full()
      .h(PANEL.row)
      .flex_none()
      .items_start()
      .gap(8)
      .px(8)
      .py(5)
      .rounded(6)
      .when(hovered, (element) => element.bg(t.hover))
      .on_hover((isHovered, cx) => {
        let next = this.hoveredPortId;
        if (isHovered) next = port.id;
        else if (this.hoveredPortId === port.id) next = null;
        if (next !== this.hoveredPortId) {
          this.hoveredPortId = next;
          cx.notify();
        }
      })
      .child(
        div()
          .w(72)
          .flex_none()
          .pt(1)
          .font_family(this.mono())
          .text_size(12)
          .font_semibold()
          .text_color(t.foreground)
          .child(String(port.port)),
      )
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .gap(2)
          .child(
            h_flex()
              .relative()
              .w_full()
              .h(18)
              .items_center()
              .child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(name))
              .when(hovered, (element) => element.child(this.rowActions(t, port))),
          )
          .child(
            div()
              .min_w(0)
              .truncate()
              .text_size(10)
              .text_color(t.dim)
              .child(external ? port.kind : address),
          ),
      );
  }

  rowActions(t: PortTheme, port: Port) {
    const actions = [
      this.iconButton(
        `${BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX}${port.id}`,
        "external-link",
        "Open in Browser",
        () => this.openInBrowser(port),
      ),
      this.iconButton(
        `${BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX}${port.id}`,
        "copy",
        `Copy ${addressForPort(port)}`,
        (event, cx) => this.copyAddress(port, cx),
      ),
    ];
    if (this.canStop(port)) {
      actions.push(
        this.iconButton(
          `${BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX}${port.id}`,
          "trash",
          "Stop Process",
          (event, cx) => this.stop(port, cx),
        ),
      );
    }
    return h_flex()
      .absolute()
      .right(0)
      .top(0)
      .bottom(0)
      .items_center()
      .gap(1)
      .px(2)
      .rounded(6)
      .border_1()
      .border_color(fade(t.border, 0.4))
      .bg(t.popover)
      .children(actions);
  }

  emptyBody(t: PortTheme, view: PortSections) {
    if (this.scanError) {
      return div()
        .px(12)
        .py(12)
        .text_size(11)
        .text_color(t.muted)
        .child(`Port scan unavailable: ${this.scanError}`);
    }
    if (view.groups.length > 0) return null;
    return div()
      .px(12)
      .py(16)
      .w_full()
      .text_size(11)
      .text_center()
      .text_color(t.muted)
      .child(
        this.scanning || this.scanned === null
          ? "Scanning for workspace ports..."
          : "No workspace ports detected",
      );
  }

  renderPanel(cx: Context) {
    const t = portTheme();
    const view = sections(this.ports);
    const empty = this.emptyBody(t, view);
    const rows = [];
    for (const [index, group] of view.groups.entries()) {
      rows.push(this.groupHeader(t, group, index === 0));
      for (const port of group.ports) rows.push(this.portListItem(t, port, false));
    }
    const externalRows = () => {
      if (!this.externalOpen) return [];
      if (view.external.length === 0)
        return [
          div().px(12).py(8).text_size(11).text_color(t.muted).child("No external ports detected"),
        ];
      return view.external.map((port) => this.portListItem(t, port, true));
    };
    const body = [
      ...(empty ? [empty] : []),
      ...rows,
      this.ExternalPortsCollapsibleTrigger(t, view),
      ...externalRows(),
    ];

    return v_flex()
      .id(BOTTOM_PORTS__PORTS_POPOVER_ID)
      .w(PANEL.width)
      .child(this.header(t, view))
      .child(v_flex().max_h(PANEL.maxBody).overflow_y_scrollbar().children(body));
  }

  close(): void {
    for (const timer of this.timers) timer.cancel();
  }

  render(cx: Context) {
    return this.isPanel() ? this.renderPanel(cx) : this.renderButton(cx);
  }
}
