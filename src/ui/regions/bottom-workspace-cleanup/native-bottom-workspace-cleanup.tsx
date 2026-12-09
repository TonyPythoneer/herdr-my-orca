import { coreModRef } from "@/config/definitions/core-mod-roles";
import { Button as ButtonBuilder } from "gpui-base";
import type { Context, MouseButtonEvent, NativeElement } from "gpui-kit";
import { closeOverlay, props, setShared, shared, theme } from "herdr";
import { LAYOUT__BOTTOM_WORKSPACE_CLEANUP_ID } from "@/config/definitions/layout-ids";
import { MOD__BOTTOM_WORKSPACE_CLEANUP_ID } from "@/config/definitions/mod-ids";
import {
  PRODUCT_ASSET__ALERT_CIRCLE_SVG,
  PRODUCT_ASSET__CHECK_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
} from "@/config/definitions/product-assets";
import {
  WORKSPACE_CLEANUP_CHIP__BUTTON_ID,
  WORKSPACE_CLEANUP_CHIP__DISMISS_BUTTON_ID,
  WORKSPACE_CLEANUP_CHIP__PROGRESS_ID,
} from "@/config/definitions/ui-ids/workspace-cleanup-chip-ids";
import {
  WORKSPACE_CLEANUP__ACTION_KEY,
  WORKSPACE_CLEANUP__SNAPSHOT_KEY,
  type WorkspaceCleanupSnapshot,
} from "@/config/definitions/workspace-cleanup-state";
import * as UI from "@/config/ui-settings/bottom-workspace-cleanup-layout";
import { hoverTooltip } from "@/ui/components/hover-tooltip";
import { themeColor } from "@/ui/runtime/theme-color";
import { FooterSegmentFit } from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { footerPanelFrame, openFooterPanel } from "@/ui/regions/bottom-status-bar/footer-panel";
import { openVisibilityMenu } from "@/ui/regions/bottom-status-bar/footer-visibility-menu";
import {
  WORKSPACE_CLEANUP_CHIP_COPY as COPY,
  finishedTitle,
  progressText,
} from "@/ui/regions/bottom-workspace-cleanup/workspace-cleanup-chip-copy";

type PopupEvent = Pick<MouseButtonEvent, "position"> & Partial<Pick<MouseButtonEvent, "bounds">>;

let minimizedOverride: { runId: string; value: boolean } | null = null;
let openCardRunId: string | null = null;
let openCardOverlay: string | null = null;

function isSnapshot(value: unknown): value is WorkspaceCleanupSnapshot {
  if (value === null || typeof value !== "object") return false;
  const snapshot = value as Partial<WorkspaceCleanupSnapshot>;
  return (
    typeof snapshot.runId === "string" &&
    Number.isFinite(snapshot.done) &&
    Number.isFinite(snapshot.total) &&
    Number.isFinite(snapshot.failures) &&
    typeof snapshot.finished === "boolean" &&
    typeof snapshot.minimized === "boolean"
  );
}

function minimized(snapshot: WorkspaceCleanupSnapshot): boolean {
  return minimizedOverride?.runId === snapshot.runId ? minimizedOverride.value : snapshot.minimized;
}

function triggerCleanupProgress(snapshot: WorkspaceCleanupSnapshot, event: PopupEvent): void {
  const nextMinimized = !minimized(snapshot);
  minimizedOverride = { runId: snapshot.runId, value: nextMinimized };
  const nextSnapshot = { ...snapshot, minimized: nextMinimized };
  setShared(WORKSPACE_CLEANUP__ACTION_KEY, { type: "toggle-card", runId: snapshot.runId });
  setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, nextSnapshot);
  if (nextMinimized) {
    openCardRunId = null;
    closeCleanupCard();
    return;
  }
  openCleanupCard(snapshot, event);
}

function openCleanupCard(snapshot: WorkspaceCleanupSnapshot, event: PopupEvent): void {
  openCardOverlay = openFooterPanel({
    ...coreModRef(MOD__BOTTOM_WORKSPACE_CLEANUP_ID, {
      route: "cleanup-progress",
      runId: snapshot.runId,
    }),
    key: "cleanup-progress",
    width: UI.WORKSPACE_CLEANUP__CARD_WIDTH_PX,
    trigger: event.bounds,
  });
  openCardRunId = snapshot.runId;
}

function closeCleanupCard(): void {
  if (openCardOverlay) closeOverlay(openCardOverlay);
  openCardOverlay = null;
}

function chipIconPath(snapshot: WorkspaceCleanupSnapshot): string {
  if (!snapshot.finished) return PRODUCT_ASSET__LOADER_CIRCLE_SVG;
  return snapshot.failures > 0 ? PRODUCT_ASSET__ALERT_CIRCLE_SVG : PRODUCT_ASSET__CHECK_SVG;
}

function footerAnchor(): PopupEvent {
  const viewport = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.() ?? { width: 1280, height: 800 };
  return { position: { x: viewport.width - 8, y: viewport.height - 32 } };
}

function chipRing(isMinimized: boolean): NativeElement {
  return (
    <div
      absolute
      inset_0
      rounded_full
      border_1
      border_color={themeColor(theme().foreground)}
      opacity={isMinimized ? 0 : 0.15}
    />
  );
}

function cleanupChipButton(
  snapshot: WorkspaceCleanupSnapshot,
  isMinimized: boolean,
  onPointer: (event: PopupEvent) => void,
  pointer: () => PopupEvent | undefined,
  { iconSizePx = UI.WORKSPACE_CLEANUP__CHIP_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  const running = !snapshot.finished;
  const amount = progressText(snapshot);
  return ButtonBuilder.new(WORKSPACE_CLEANUP_CHIP__BUTTON_ID)
    .h(UI.WORKSPACE_CLEANUP__CHIP_HEIGHT_PX)
    .px(UI.WORKSPACE_CLEANUP__CHIP_PADDING_X_PX)
    .gap(UI.WORKSPACE_CLEANUP__CHIP_GAP_PX)
    .items_center()
    .rounded_full()
    .border_1()
    .border_color(themeColor("transparent"))
    .bg(themeColor("transparent"))
    .relative()
    .role("check_box")
    .checked(!isMinimized)
    .accessibility_label(running ? `${COPY.deleting} ${amount}` : finishedTitle(snapshot))
    .cursor_pointer()
    .hover((style) => style.text_color(themeColor(theme().foreground)))
    .on_mouse_down("left", (event) => onPointer({ position: event.position, bounds: event.bounds }))
    .on_click((_event, _cx) =>
      triggerCleanupProgress(snapshot, pointer() ?? { position: { x: 0, y: 0 } }),
    )
    .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
    .child(
      <div
        absolute
        inset_0
        rounded_full
        bg={themeColor(theme().foreground)}
        opacity={isMinimized ? 0.06 : 0.12}
        hover={(style) => style.opacity(isMinimized ? 0.1 : 0.16)}
      />,
    )
    .child(<svg path={chipIconPath(snapshot)} size={iconSizePx} flex_none />)
    .child(
      <div
        id={WORKSPACE_CLEANUP_CHIP__PROGRESS_ID}
        text_size={11}
        text_color={themeColor(theme().foreground)}
      >
        {amount}
      </div>,
    )
    .child(chipRing(isMinimized));
}

function cleanupCard(
  t: ReturnType<typeof theme>,
  title: string,
  progress: string,
  minimizeButton: NativeElement,
  { widthPx = UI.WORKSPACE_CLEANUP__CARD_WIDTH_PX }: { widthPx?: number } = {},
): NativeElement {
  return (
    <v_flex
      w={widthPx}
      p={12}
      gap={8}
      rounded_md
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
    >
      <div font_medium>{title}</div>
      {progress}
      {minimizeButton}
    </v_flex>
  );
}

export function WorkspaceCleanupDropdownMenu({
  overlay,
  snapshot,
  title,
  dismiss,
}: {
  overlay: string;
  snapshot: WorkspaceCleanupSnapshot;
  title: string;
  dismiss: () => void;
}): NativeElement {
  const t = theme();
  return footerPanelFrame(
    overlay,
    cleanupCard(
      t,
      title,
      progressText(snapshot),
      <Button
        id={WORKSPACE_CLEANUP_CHIP__DISMISS_BUTTON_ID}
        role="button"
        accessibility_label={COPY.minimize}
        on_click={dismiss}
      >
        {COPY.minimize}
      </Button>,
    ),
  );
}

export default class WorkspaceCleanupButton {
  private overlay = false;
  private fading = false;
  private finishRunId: string | null = null;
  private fadeTimer?: { cancel(): void };
  private dismissTimer?: { cancel(): void };
  private pointer?: PopupEvent;
  private context?: Context;
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_WORKSPACE_CLEANUP_ID);

  init(_props: unknown, cx: Context): void {
    this.context = cx;
    this.overlay = (props() as { route?: string } | null)?.route === "cleanup-progress";
  }

  close(): void {
    this.fadeTimer?.cancel();
    this.dismissTimer?.cancel();
    if (this.overlay) {
      const value = shared(WORKSPACE_CLEANUP__SNAPSHOT_KEY);
      if (isSnapshot(value) && !minimized(value)) {
        minimizedOverride = { runId: value.runId, value: true };
        setShared(WORKSPACE_CLEANUP__ACTION_KEY, { type: "toggle-card", runId: value.runId });
        setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, { ...value, minimized: true });
      }
      openCardRunId = null;
    }
    this.context = undefined;
  }

  render(): NativeElement {
    const input = props() as { route?: string } | null;
    if (this.overlay || input?.route === "cleanup-progress") return this.renderCard();
    const value = shared(WORKSPACE_CLEANUP__SNAPSHOT_KEY);
    if (!isSnapshot(value)) return this.fit.render(null);
    this.scheduleCleanFinish(value);
    const isMinimized = minimized(value);
    if (!isMinimized && openCardRunId !== value.runId) openCleanupCard(value, footerAnchor());
    return this.fit.render(this.renderBar(value, isMinimized));
  }

  private renderBar(snapshot: WorkspaceCleanupSnapshot, isMinimized: boolean): NativeElement {
    const running = !snapshot.finished;
    const title = running ? COPY.deleting : finishedTitle(snapshot);
    const amount = progressText(snapshot);
    const chip = hoverTooltip(
      cleanupChipButton(
        snapshot,
        isMinimized,
        (event) => {
          this.pointer = event;
        },
        () => this.pointer,
      ),
      `${title} · ${amount}`,
      { side: "top", offset: 6 },
    );
    return (
      <h_flex
        items_center
        gap={12}
        opacity={this.fading ? 0 : undefined}
        on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}
      >
        {chip}
        {isMinimized && (
          <div absolute size={0} opacity={0} role="status">
            {running ? COPY.deleting : title}
          </div>
        )}
      </h_flex>
    );
  }

  private renderCard(): NativeElement {
    const value = shared(WORKSPACE_CLEANUP__SNAPSHOT_KEY);
    if (!isSnapshot(value)) return <div />;
    const snapshot = value;
    const running = !snapshot.finished;
    const title = running ? COPY.deleting : finishedTitle(snapshot);
    return (
      <WorkspaceCleanupDropdownMenu
        overlay={String((props() as { overlay?: string } | null)?.overlay ?? "")}
        snapshot={snapshot}
        title={title}
        dismiss={() => {
          minimizedOverride = { runId: snapshot.runId, value: true };
          openCardRunId = null;
          setShared(WORKSPACE_CLEANUP__ACTION_KEY, {
            type: "toggle-card",
            runId: snapshot.runId,
          });
          setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, { ...snapshot, minimized: true });
          closeCleanupCard();
        }}
      />
    );
  }

  private scheduleCleanFinish(snapshot: WorkspaceCleanupSnapshot): void {
    const shouldExpire = snapshot.finished && snapshot.failures === 0 && minimized(snapshot);
    if (!shouldExpire) {
      this.cancelFinishTimers();
      return;
    }
    if (this.finishRunId === snapshot.runId) return;
    this.cancelFinishTimers();
    this.finishRunId = snapshot.runId;
    this.fadeTimer = this.context?.timer.after(UI.WORKSPACE_CLEANUP__FINISH_HOLD_MS, (cx) => {
      this.fading = true;
      cx.notify();
      this.dismissTimer = cx.timer.after(UI.WORKSPACE_CLEANUP__FADE_MS, (dismissCx) => {
        if (minimizedOverride?.runId === snapshot.runId) minimizedOverride = null;
        setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, null);
        this.fading = false;
        this.finishRunId = null;
        dismissCx.notify();
      });
    });
  }

  private cancelFinishTimers(): void {
    this.fadeTimer?.cancel();
    this.dismissTimer?.cancel();
    this.fadeTimer = undefined;
    this.dismissTimer = undefined;
    this.finishRunId = null;
    this.fading = false;
  }
}
