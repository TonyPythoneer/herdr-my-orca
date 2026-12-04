import { Button, h_flex } from "gpui-base";
import { div, svg, type NativeElement } from "gpui-kit";
import { setShared, shared, theme } from "herdr";
import { openOverlay } from "../../../services/host-roles/core-routing.js";
import { PRODUCT_ASSET__HARD_DRIVE_SVG } from "../../../config/definitions/product-assets.js";
import { MOD__BOTTOM_RESOURCE_MANAGER_ID } from "../../../config/definitions/mod-ids.js";
import { WORKSPACE_CLEANUP__SCAN_READY_KEY } from "../../../config/definitions/workspace-cleanup-state.js";
import {
  WORKSPACE_SPACE__ROW_ID,
  WORKSPACE_SPACE__WORKSPACE_ROW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/workspace-space-ids.js";
import {
  WORKSPACE_SPACE__PANEL_HEIGHT_PX,
  WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
  WORKSPACE_SPACE__PANEL_HORIZONTAL_MARGIN_PX,
  WORKSPACE_SPACE__PANEL_WIDTH_PX,
  WORKSPACE_SPACE__ICON_SIZE_PX,
  WORKSPACE_SPACE__ROW_GAP_PX,
  WORKSPACE_SPACE__ROW_PADDING_X_PX,
  WORKSPACE_SPACE__ROW_PADDING_Y_PX,
} from "../../../config/ui-settings/workspace-space-layout.js";
import { hoverTooltip, type HoverTooltipLine } from "../../extensions/hover-tooltip.js";
import { themeColor } from "../../extensions/theme-color.js";
import {
  workspaceSpaceScan,
  type WorkspaceSpaceSnapshot,
} from "../../../services/workspace-space/workspace-space.js";

const MANAGER_BUTTON_IDENTITY = "open-manager";

export const WORKSPACE_SPACE_COPY = {
  label: "Clean up workspaces",
  notScanned: "Not scanned",
  scanned: "Scanned",
  scanFailed: "Scan failed",
  updated: "Updated",
  scan: "Scan",
  rescan: "Rescan",
  retry: "Retry",
  cancel: "Cancel",
  seeStorage: "See where workspace storage goes",
  review: "Review",
  noScan: "Workspace disk usage is not scanned.",
  scanning: "Scanning workspace sizes.",
  scanningShort: "Scanning",
  cancelling: "Cancelling scan",
  reclaimable: "{{size}} reclaimable",
  linked: "Linked worktrees",
  noRows: "No workspace rows were available from the scan.",
} as const;

export function buildWorkspaceSpaceRow(snapshot = workspaceSpaceScan.snapshot): NativeElement {
  const label = spaceRowLabel(snapshot);
  const action = spaceRowAction(snapshot);
  const lines = spaceTooltipLines(snapshot, label);
  const t = theme();
  return h_flex()
    .items_center()
    .gap(WORKSPACE_SPACE__ROW_GAP_PX)
    .px(WORKSPACE_SPACE__ROW_PADDING_X_PX)
    .py(WORKSPACE_SPACE__ROW_PADDING_Y_PX)
    .child(svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(WORKSPACE_SPACE__ICON_SIZE_PX).flex_none())
    .child(div().flex_none().child(WORKSPACE_SPACE_COPY.label))
    .child(
      hoverTooltip(
        div().flex_1().min_w(0).truncate().text_color(themeColor(t.muted)).child(label),
        lines,
        { side: "top", offset: 6, maxWidth: 260 },
      ),
    )
    .child(
      Button.new(WORKSPACE_SPACE__ROW_ID)
        .role("button")
        .accessibility_label(action)
        .on_click((_event, cx) => {
          if (snapshot.state === "scanning") workspaceSpaceScan.cancel();
          else if (snapshot.state !== "cancelling")
            void workspaceSpaceScan.start().then(() => cx.notify());
          cx.notify();
        })
        .disabled(snapshot.state === "cancelling")
        .child(action),
    )
    .child(
      Button.new(`${WORKSPACE_SPACE__WORKSPACE_ROW_ID_PREFIX}${MANAGER_BUTTON_IDENTITY}`)
        .role("button")
        .accessibility_label(WORKSPACE_SPACE_COPY.review)
        .on_click(() => openSpaceManager())
        .child(WORKSPACE_SPACE_COPY.review),
    );
}

function spaceRowLabel(snapshot: WorkspaceSpaceSnapshot): string {
  if (snapshot.state === "scanning") return WORKSPACE_SPACE_COPY.scanningShort;
  if (snapshot.state === "cancelling") return WORKSPACE_SPACE_COPY.cancelling;
  if (snapshot.state === "failed") return WORKSPACE_SPACE_COPY.scanFailed;
  if (snapshot.scannedAt === null) return WORKSPACE_SPACE_COPY.notScanned;
  if (snapshot.workspaces.length === 0) return WORKSPACE_SPACE_COPY.noRows;
  const total = snapshot.workspaces
    .filter((row) => !row.main && row.changedFiles?.length === 0)
    .reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0);
  return WORKSPACE_SPACE_COPY.reclaimable.replace("{{size}}", formatSpaceSize(total));
}

function spaceRowAction(snapshot: WorkspaceSpaceSnapshot): string {
  if (snapshot.state === "scanning") return WORKSPACE_SPACE_COPY.cancel;
  if (snapshot.state === "cancelling") return WORKSPACE_SPACE_COPY.cancelling;
  if (snapshot.state === "failed") return WORKSPACE_SPACE_COPY.retry;
  return snapshot.scannedAt === null ? WORKSPACE_SPACE_COPY.scan : WORKSPACE_SPACE_COPY.rescan;
}

function spaceTooltipLines(snapshot: WorkspaceSpaceSnapshot, label: string): HoverTooltipLine[] {
  if (snapshot.scannedAt === null)
    return [
      { text: snapshot.error ?? WORKSPACE_SPACE_COPY.noScan },
      { text: WORKSPACE_SPACE_COPY.seeStorage },
    ];
  const total = snapshot.workspaces
    .filter((row) => !row.main && row.changedFiles?.length === 0)
    .reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0);
  return [
    { text: snapshot.error ?? label },
    { text: `${WORKSPACE_SPACE_COPY.scanned} ${snapshot.workspaces.length}` },
    { text: `${WORKSPACE_SPACE_COPY.linked} · ${formatSpaceSize(total)}` },
    {
      text: `${WORKSPACE_SPACE_COPY.updated} ${new Date(snapshot.scannedAt).toLocaleString()}`,
    },
  ];
}

export function setWorkspaceSpaceScanReady(ready: boolean): void {
  setShared(WORKSPACE_CLEANUP__SCAN_READY_KEY, ready);
}

export function workspaceSpaceScanReady(): boolean {
  return shared(WORKSPACE_CLEANUP__SCAN_READY_KEY) === true;
}

export function openSpaceManager(): void {
  const viewport = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.();
  openOverlay({
    mod: MOD__BOTTOM_RESOURCE_MANAGER_ID,

    kind: "dialog",

    key: "space-manager",
    modal: false,
    width: viewport
      ? Math.max(
          1,
          Math.min(
            WORKSPACE_SPACE__PANEL_WIDTH_PX,
            viewport.width - WORKSPACE_SPACE__PANEL_HORIZONTAL_MARGIN_PX * 2,
          ),
        )
      : 0.9,
    height: viewport
      ? Math.max(
          1,
          Math.min(
            WORKSPACE_SPACE__PANEL_HEIGHT_PX,
            viewport.height * WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
          ),
        )
      : WORKSPACE_SPACE__PANEL_HEIGHT_SHARE,
    props: { route: "space-manager" },
  });
}

export function formatSpaceSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
