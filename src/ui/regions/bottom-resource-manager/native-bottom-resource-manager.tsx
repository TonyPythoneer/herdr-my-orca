import { Button as ButtonBuilder } from "gpui-base";
import type { Context, MouseButtonEvent, NativeElement } from "gpui-kit";
import { closeOverlay, hc, props, shared, theme } from "herdr";
import { nextCommand, openOverlay } from "@/apis/native/herdr/core-routing";
import { LAYOUT__BOTTOM_RESOURCE_MANAGER_ID } from "@/config/definitions/layout-ids";
import { MOD__BOTTOM_RESOURCE_MANAGER_ID } from "@/config/definitions/mod-ids";
import {
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
  type BottomStatusBarSegmentVisibility,
} from "@/config/definitions/bottom-status-bar-state";
import {
  RESOURCE_MANAGER__POPOVER_HEIGHT_PX,
  RESOURCE_MANAGER__POPOVER_WIDTH_PX,
  RESOURCE_MANAGER__POLL_INTERVAL_MS,
  RESOURCE_MANAGER__TRIGGER_ICON_SIZE_PX,
} from "@/config/ui-settings/bottom-resource-manager-layout";
import {
  RESOURCE_MANAGER__TRIGGER_ID,
  RESOURCE_MANAGER__TRIGGER_TOOLTIP_ID,
} from "@/config/definitions/ui-ids/resource-manager-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
} from "@/config/definitions/product-assets";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "@/ui/regions/bottom-status-bar/footer-panel-state";
import { activeIconButtonStyle } from "@/ui/components/icon-button";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  FooterSegmentFit,
  footerControlHover,
} from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { footerPanelFrame, openFooterPanel } from "@/ui/regions/bottom-status-bar/footer-panel";
import { openVisibilityMenu } from "@/ui/regions/bottom-status-bar/footer-visibility-menu";
import {
  resourceManager,
  terminalCount,
  type ResourceTerminal,
  type ResourceSnapshot,
  type ResourceEndError,
} from "@/services/workspace/resource-manager";
import {
  RESOURCE_MANAGER_COPY as COPY,
  triggerTooltip,
} from "@/ui/regions/bottom-resource-manager/resource-manager-copy";
import {
  ResourceManagerEndTerminalsDialog,
  ResourceManagerDropdownMenu,
  type ResourcePopoverActions,
  type ResourceSort,
  type ResourceTab,
} from "@/ui/regions/bottom-resource-manager/resource-manager-popover";
import { WorkspaceCleanupDialog } from "@/ui/regions/bottom-resource-manager/workspace-cleanup-dialog";
import {
  closeActionsMenu,
  ResourceManagerActionsDropdownMenu,
  ResourceManagerActionConfirmDialog,
  type ResourceManagerAction,
} from "@/ui/regions/bottom-resource-manager/resource-manager-actions-menu";
import { workspaceSpaceScanReady } from "@/ui/regions/bottom-resource-manager/workspace-space-row";

let pendingEndAll: ResourceTerminal[] = [];
let pendingAction: ResourceManagerAction | null = null;
let actionError: string | null = null;

export const overlayRoute = (): string | undefined => (props() as { route?: string } | null)?.route;
const overlayId = (): string => String((props() as { overlay?: string } | null)?.overlay ?? "");
type PopupEvent = Pick<MouseButtonEvent, "position"> & Partial<Pick<MouseButtonEvent, "bounds">>;

function actionCopy(action: ResourceManagerAction): {
  question: string;
  warning: string;
  confirm: string;
  failed: string;
} {
  switch (action) {
    case "restart-daemon":
      return {
        question: "Restart the terminal service?",
        warning:
          "Open terminals and agents will restart. Terminals on remote hosts are not affected.",
        confirm: "Restart",
        failed: "Could not restart the local daemon.",
      };
    case "kill-all":
      return {
        question: "Kill all terminal sessions?",
        warning:
          "Ends every terminal session and its agents, including ones with no open tab. Unsaved work is lost.",
        confirm: "Kill all sessions",
        failed: COPY.unverifiable,
      };
    case "kill-non-agents":
      return {
        question: "Kill all terminals except agents?",
        warning:
          "Agent sessions keep running. Other terminal processes stop and can lose unsaved work.",
        confirm: "Kill terminals",
        failed: COPY.unverifiable,
      };
  }
}

function endErrorCopy(error: ResourceEndError): string {
  switch (error) {
    case "agent-owns":
      return COPY.agentOwns;
    case "client-attached":
      return COPY.clientAttached;
    case "unverifiable":
      return COPY.unverifiable;
  }
}

function nextSortDirection(sort: ResourceSort, column: "name" | "cpu" | "memory") {
  if (sort.column === column) return sort.direction === "asc" ? "desc" : "asc";
  return column === "name" ? "asc" : "desc";
}

function resourceTriggerContent(
  count: number | null,
  { iconSizePx = RESOURCE_MANAGER__TRIGGER_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex items_center gap={6}>
      <svg path={PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG} size={iconSizePx} flex_none />
      <svg path={PRODUCT_ASSET__TERMINAL_SVG} size={iconSizePx} flex_none />
      <div text_size={11}>{count === null ? "–" : String(count)}</div>
    </h_flex>
  );
}

export function ResourceManagerWorkspacesDialog(dialog: WorkspaceCleanupDialog): NativeElement {
  const screen = dialog.render();
  return screen;
}

export default class ResourceManagerButton {
  private readonly workspaceCleanup = new WorkspaceCleanupDialog();
  private timer?: { cancel(): void };
  private releasePanelState?: () => void;
  private arrow = new HoverTooltipArrow();
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_RESOURCE_MANAGER_ID);
  private pointer?: PopupEvent;
  private snapshot: ResourceSnapshot | null = null;
  private tab: ResourceTab = "resources";
  private sort: ResourceSort = { column: "memory", direction: "desc" };
  private ending = new Set<string>();
  private collapsed = new Set<string>();
  private hoveredTerminalId: string | null = null;
  private focusedTerminalRowId: string | null = null;
  private hoveredPtyGroupId: string | null = null;
  private focusedPtyGroupRowId: string | null = null;
  private closed = false;
  private error: string | null = null;
  private width = RESOURCE_MANAGER__POPOVER_WIDTH_PX;
  private height = RESOURCE_MANAGER__POPOVER_HEIGHT_PX;

  init(_props: unknown, cx: Context): void {
    const route = overlayRoute();
    if (route === "space-manager") {
      this.workspaceCleanup.init(overlayId(), cx);
      return;
    }

    if (route !== "resource-manager") {
      this.timer = cx.timer.every(RESOURCE_MANAGER__POLL_INTERVAL_MS, (tickCx: Context) =>
        tickCx.notify(),
      );

      cx.spawn(async () => {
        while (!this.closed) {
          if ((await nextCommand()) === "open" && !this.closed) this.openPopover();
        }
      });
      return;
    }
    this.closed = false;
    const overlay = overlayId();
    if (overlay)
      this.releasePanelState = trackFooterPanel(MOD__BOTTOM_RESOURCE_MANAGER_ID, overlay);
    cx.spawn(async (jobCx: Context) => this.refresh(jobCx));
    this.timer = cx.timer.every(RESOURCE_MANAGER__POLL_INTERVAL_MS, (tickCx: Context) => {
      void this.refresh(tickCx);
    });
  }

  close(): void {
    this.closed = true;
    this.workspaceCleanup.dispose();
    this.releasePanelState?.();
    this.timer?.cancel();
    this.timer = undefined;
    if (overlayRoute() === "resource-manager") resourceManager.cancel();
  }

  render(): NativeElement {
    const route = overlayRoute();
    if (route === "space-manager") return ResourceManagerWorkspacesDialog(this.workspaceCleanup);
    if (route === "actions-menu")
      return ResourceManagerActionsDropdownMenu((action) => void this.chooseAction(action));
    if (route === "action-confirm") return this.renderActionConfirmation();
    if (route === "end-terminals-confirm") return this.renderEndConfirmation();
    if (route === "resource-manager") return this.renderResourcePanel();
    return this.renderTrigger();
  }

  private renderActionConfirmation(): NativeElement {
    const copy = pendingAction ? actionCopy(pendingAction) : null;
    return (
      <ResourceManagerActionConfirmDialog
        title={copy?.question ?? COPY.endAllQuestion}
        body={copy?.warning ?? COPY.endAllWarning}
        confirmLabel={copy?.confirm ?? COPY.endAll}
        onConfirm={() => void this.confirmAction()}
        onCancel={() => {
          closeOverlay(overlayId());
          pendingAction = null;
        }}
        destructive={pendingAction === "restart-daemon"}
      />
    );
  }

  private renderEndConfirmation(): NativeElement {
    return ResourceManagerEndTerminalsDialog(
      pendingEndAll,
      () => void this.confirmEndAll(),
      () => {
        closeOverlay(overlayId());
        pendingEndAll = [];
      },
    );
  }

  private renderResourcePanel(): NativeElement {
    const config = props() as { panelWidth?: number; panelHeight?: number } | null;
    this.width = config?.panelWidth ?? this.width;
    this.height = Math.min(RESOURCE_MANAGER__POPOVER_HEIGHT_PX, config?.panelHeight ?? this.height);
    return footerPanelFrame(overlayId(), this.renderPopover());
  }

  private renderTrigger(): NativeElement {
    const visible =
      (
        shared(
          BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
        ) as Partial<BottomStatusBarSegmentVisibility> | null
      )?.resourceManager !== false;
    if (!visible) return this.fit.render(null);
    const count = terminalCount();
    const scanReady = workspaceSpaceScanReady();
    const lines = triggerTooltip(count, scanReady);
    const t = theme();
    const expanded = footerPanelIsOpen(MOD__BOTTOM_RESOURCE_MANAGER_ID);
    const trigger = this.triggerButton(lines, count, expanded, t);
    return this.fit.render(
      <h_flex items_center on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}>
        {hoverTooltip(
          trigger,
          lines.map((text, i) => ({ text, emphasis: i === 1 && scanReady })),
          { id: RESOURCE_MANAGER__TRIGGER_TOOLTIP_ID, arrow: this.arrow },
        )}
      </h_flex>,
    );
  }

  private triggerButton(
    lines: string[],
    count: number | null,
    expanded: boolean,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return ButtonBuilder.new(RESOURCE_MANAGER__TRIGGER_ID)
      .h_full()
      .px(4)
      .py(2)
      .rounded(4)
      .role("button")
      .accessibility_label(lines.join(", "))
      .cursor_pointer()
      .when(expanded, (el) => activeIconButtonStyle(el, t.foreground, t.background))
      .when(!expanded, (el) => el.text_color(themeColor(t.muted)).hover(footerControlHover))
      .on_mouse_down("left", (event) => {
        this.pointer = { position: event.position, bounds: event.bounds };
      })
      .on_click(() => this.openPopover(this.pointer?.bounds))
      .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
      .child(resourceTriggerContent(count));
  }

  private openPopover(trigger?: PopupEvent["bounds"]): void {
    openFooterPanel({
      mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,
      key: "resource-manager",
      width: RESOURCE_MANAGER__POPOVER_WIDTH_PX,
      trigger,
      props: { route: "resource-manager" },
    });
  }

  private renderPopover(): NativeElement {
    const actions: ResourcePopoverActions = {
      tab: this.tab,
      sort: this.sort,
      onTab: (tab: ResourceTab) => {
        this.tab = tab;
      },
      onSort: (column: "name" | "cpu" | "memory") => {
        this.sort = {
          column,
          direction: nextSortDirection(this.sort, column),
        };
      },
      onRefresh: () => {
        void this.refresh();
      },
      onEndAll: () => this.askEndAll(),
      onEndGroup: (terminals) => this.askEndAll(terminals),
      onFocus: (terminal: ResourceTerminal) => resourceManager.focus(terminal),
      onEnd: (terminal: ResourceTerminal) => {
        void this.endTerminal(terminal);
      },
      ending: this.ending,

      error: this.error ?? actionError,
      collapsed: this.collapsed,
      onToggleRow: (id: string) => {
        if (this.collapsed.has(id)) this.collapsed.delete(id);
        else this.collapsed.add(id);
      },
      hoveredTerminalId: this.hoveredTerminalId,
      focusedTerminalRowId: this.focusedTerminalRowId,
      hoveredPtyGroupId: this.hoveredPtyGroupId,
      focusedPtyGroupRowId: this.focusedPtyGroupRowId,
      onHoverTerminal: (id: string | null) => {
        this.hoveredTerminalId = id;
      },
      onFocusTerminalRow: (id: string | null) => {
        this.focusedTerminalRowId = id;
      },
      onHoverPtyGroup: (id: string | null) => {
        this.hoveredPtyGroupId = id;
      },
      onFocusPtyGroupRow: (id: string | null) => {
        this.focusedPtyGroupRowId = id;
      },
    };
    return ResourceManagerDropdownMenu(this.snapshot ?? resourceManager.current(), actions, {
      width: this.width,
      height: this.height,
    });
  }

  private askEndAll(terminals: readonly ResourceTerminal[] = this.snapshot?.terminals ?? []): void {
    pendingEndAll = [...terminals];
    if (!pendingEndAll.length) return;
    openOverlay({
      mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,
      kind: "dialog",

      key: "end-terminals-confirm",
      modal: true,
      props: {
        route: "end-terminals-confirm",
        terminalIds: pendingEndAll.map((item) => item.id),
      },
    });
  }

  private async chooseAction(action: ResourceManagerAction): Promise<void> {
    actionError = null;
    closeActionsMenu();
    if (action === "kill-all") {
      await this.runAction(action);
      return;
    }
    pendingAction = action;
    openOverlay({
      mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,
      kind: "dialog",
      key: "resource-manager-action-confirm",
      width: 420,
      height: 180,
      modal: true,
      props: { route: "action-confirm" },
    });
  }

  private async confirmAction(): Promise<void> {
    const action = pendingAction;
    pendingAction = null;
    closeOverlay(overlayId());
    if (!action) return;
    await this.runAction(action);
  }

  private async runAction(action: ResourceManagerAction): Promise<void> {
    if (action === "restart-daemon") {
      const result = await hc(["server", "restart"]).catch(() => null);
      this.error =
        result && result.code === 0 ? null : result?.stderr.trim() || actionCopy(action).failed;
      actionError = this.error;
      await this.refresh();
      return;
    }
    const snapshot = await resourceManager.refresh();
    const targets = snapshot.terminals.filter(
      (terminal) => action === "kill-all" || !terminal.agent,
    );
    await this.endMany(targets, action === "kill-non-agents");
  }

  private async endMany(
    terminals: readonly ResourceTerminal[],
    protectAgents = false,
  ): Promise<void> {
    this.ending = new Set(terminals.map((terminal) => terminal.id));
    for (const terminal of terminals) {
      const error = await resourceManager.end(terminal, protectAgents);
      if (error) this.error = endErrorCopy(error);
    }
    actionError = this.error;
    this.ending = new Set();
    await this.refresh();
  }

  private async confirmEndAll(): Promise<void> {
    const terminals = pendingEndAll;
    pendingEndAll = [];
    closeOverlay(overlayId());
    await this.endMany(terminals);
  }

  private async endTerminal(terminal: ResourceTerminal): Promise<void> {
    this.ending = new Set([...this.ending, terminal.id]);
    const error = await resourceManager.end(terminal);
    this.error = error ? endErrorCopy(error) : null;
    await this.refresh();
  }

  private async refresh(cx?: Context): Promise<void> {
    if (this.closed) return;
    const visibility = shared(
      BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
    ) as Partial<BottomStatusBarSegmentVisibility> | null;
    if (visibility?.resourceManager === false) {
      this.closed = true;
      this.timer?.cancel();
      resourceManager.cancel();
      closeOverlay(overlayId());
      return;
    }
    this.snapshot = await resourceManager.refresh();
    for (const id of this.ending)
      if (!this.snapshot.terminals.some((terminal) => terminal.id === id)) this.ending.delete(id);
    cx?.notify();
  }
}
