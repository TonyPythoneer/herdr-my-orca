import type { Context, FocusHandle, MouseButtonEvent } from "gpui-kit";
import type { HoverTooltipArrow } from "@/app/components/hover-tooltip";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import type { Port, PortSections } from "@/app/services/workspace/ports";
import { fillPortsCopy, PORTS_COPY as COPY } from "@/app/components/footer/ports/ports-copy";

export const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
export const PLUG_ICON = `${ICON}plug--right-sidebar-placeholders.svg`;

export function buttonTooltip(view: PortSections): string {
  if (view.externalCount > 0)
    return fillPortsCopy(
      view.workspaceCount === 1 ? COPY.tooltipExternalOne : COPY.tooltipExternal,
      {
        count: view.workspaceCount,
        externalCount: view.externalCount,
      },
    );
  return fillPortsCopy(view.workspaceCount === 1 ? COPY.tooltipCountOne : COPY.tooltipCount, {
    count: view.workspaceCount,
  });
}

export type PortsRow =
  | { kind: "error"; text: string }
  | { kind: "empty"; text: string }
  | { kind: "header"; group: PortSections["groups"][number]; first: boolean }
  | { kind: "trigger" }
  | { kind: "external-empty"; text: string }
  | { kind: "port"; port: Port; external: boolean };

export type PortsPanelModel = {
  overlay: string;
  panelWidth: number | undefined;
  focusHandle: FocusHandle | undefined;
  monoFont: string;
  workspaceCount: number;
  externalCount: number;
  externalOpen: boolean;
  bodyHeight: number;
  rows: readonly PortsRow[];
  hoveredPortId: string | null;
  focusFor(portId: string): FocusHandle | undefined;
  setHovered(port: Port, hovered: boolean, cx: Context): void;
  openPort(port: Port, cx: Context): void;
  copyPort(port: Port, cx: Context): void;
  stopPort(port: Port, cx: Context): void;
  goToSpace(spaceId: string): void;
  toggleExternal(cx: Context): void;
  closePanel(): void;
};

export type PortsTriggerModel = {
  scanning: boolean;
  workspaceCount: number;
  label: string;
  expanded: boolean;
  monoFont: string;
  arrow: HoverTooltipArrow;
  trackFocus: FocusHandle | undefined;
  onPointer: (event: Pick<MouseButtonEvent, "bounds" | "position">) => void;
  onOpen: () => void;
};
