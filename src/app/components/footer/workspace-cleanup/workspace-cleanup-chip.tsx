import { Button as ButtonBuilder } from "gpui-base";
import { type Color, type MouseButtonEvent, type NativeElement } from "gpui-kit";
import {
  PRODUCT_ASSET__ALERT_CIRCLE_SVG,
  PRODUCT_ASSET__CHECK_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
} from "@/settings/definitions/product-assets";
import {
  WORKSPACE_CLEANUP_CHIP__BUTTON_ID,
  WORKSPACE_CLEANUP_CHIP__DISMISS_BUTTON_ID,
  WORKSPACE_CLEANUP_CHIP__PROGRESS_ID,
} from "@/settings/definitions/ui-ids/workspace-cleanup-chip-ids";
import type { WorkspaceCleanupSnapshot } from "@/settings/definitions/workspace-cleanup-state";
import * as UI from "@/settings/ui-settings/bottom-workspace-cleanup-layout";
import { hoverTooltip } from "@/app/components/hover-tooltip";
import { readTheme } from "@/app/runtime/theme-color";
import { footerPanelFrame } from "@/app/components/footer/status-bar/footer-panel";
import { openVisibilityMenu } from "@/app/components/footer/status-bar/footer-visibility-menu";
import {
  WORKSPACE_CLEANUP_CHIP_COPY as COPY,
  finishedTitle,
  progressText,
} from "@/app/components/footer/workspace-cleanup/workspace-cleanup-chip-copy";

const TRANSPARENT = "transparent" as Color;

export type WorkspaceCleanupPopupEvent = Pick<MouseButtonEvent, "position"> &
  Partial<Pick<MouseButtonEvent, "bounds">>;

type WorkspaceCleanupChipHandlers = {
  onPointer: (event: WorkspaceCleanupPopupEvent) => void;
  pointer: () => WorkspaceCleanupPopupEvent | undefined;
  onTrigger: (snapshot: WorkspaceCleanupSnapshot, event: WorkspaceCleanupPopupEvent) => void;
};

function chipIconPath(snapshot: WorkspaceCleanupSnapshot): string {
  if (!snapshot.finished) return PRODUCT_ASSET__LOADER_CIRCLE_SVG;
  return snapshot.failures > 0 ? PRODUCT_ASSET__ALERT_CIRCLE_SVG : PRODUCT_ASSET__CHECK_SVG;
}

function chipRing(isMinimized: boolean): NativeElement {
  return (
    <div
      absolute
      inset_0
      rounded_full
      border_1
      border_color={readTheme().foreground}
      opacity={isMinimized ? 0 : 0.15}
    />
  );
}

function cleanupChipButton(
  snapshot: WorkspaceCleanupSnapshot,
  isMinimized: boolean,
  handlers: WorkspaceCleanupChipHandlers,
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
    .border_color(TRANSPARENT)
    .bg(TRANSPARENT)
    .relative()
    .role("check_box")
    .checked(!isMinimized)
    .accessibility_label(running ? `${COPY.deleting} ${amount}` : finishedTitle(snapshot))
    .cursor_pointer()
    .hover((style) => style.text_color(readTheme().foreground))
    .on_mouse_down("left", (event) =>
      handlers.onPointer({ position: event.position, bounds: event.bounds }),
    )
    .on_click((_event, _cx) =>
      handlers.onTrigger(snapshot, handlers.pointer() ?? { position: { x: 0, y: 0 } }),
    )
    .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
    .child(
      <div
        absolute
        inset_0
        rounded_full
        bg={readTheme().foreground}
        opacity={isMinimized ? 0.06 : 0.12}
        hover={(style) => style.opacity(isMinimized ? 0.1 : 0.16)}
      />,
    )
    .child(<svg path={chipIconPath(snapshot)} size={iconSizePx} flex_none />)
    .child(
      <div
        id={WORKSPACE_CLEANUP_CHIP__PROGRESS_ID}
        text_size={11}
        text_color={readTheme().foreground}
      >
        {amount}
      </div>,
    )
    .child(chipRing(isMinimized));
}

function cleanupCard(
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
      bg={$theme.popover}
      border_1
      border_color={$theme.border}
    >
      <div font_medium>{title}</div>
      {progress}
      {minimizeButton}
    </v_flex>
  );
}

export function workspaceCleanupBar(
  snapshot: WorkspaceCleanupSnapshot,
  isMinimized: boolean,
  fading: boolean,
  handlers: WorkspaceCleanupChipHandlers,
): NativeElement {
  const running = !snapshot.finished;
  const title = running ? COPY.deleting : finishedTitle(snapshot);
  const amount = progressText(snapshot);
  const chip = hoverTooltip(
    cleanupChipButton(snapshot, isMinimized, handlers),
    `${title} · ${amount}`,
    {
      side: "top",
      offset: 6,
    },
  );
  return (
    <h_flex
      items_center
      gap={12}
      opacity={fading ? 0 : undefined}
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

export function workspaceCleanupCardPanel(
  overlay: string,
  snapshot: WorkspaceCleanupSnapshot | null,
  dismiss: () => void,
): NativeElement {
  if (snapshot === null) return <div />;
  const running = !snapshot.finished;
  const title = running ? COPY.deleting : finishedTitle(snapshot);
  return footerPanelFrame(
    overlay,
    cleanupCard(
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
