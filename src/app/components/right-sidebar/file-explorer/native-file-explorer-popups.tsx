type FileLocation = { cwd: string | null; on: string | null; space: string | undefined };
type FileRequestTarget = {
  location: FileLocation & { cwd: string; space: string };
  path: string;
  dir: boolean;
};
type FileExplorerOwner = {
  root: string;
  rowEdge: { left: number; right: number; y: number } | null;
  openApps: Awaited<ReturnType<typeof openInApps>> | undefined;
  act(name: string, cx: UiContext): unknown;
  openIn(): void;
  closeOpenIn(): void;
  closeOpenInPopup(menu: string | undefined): void;
};
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__FILES,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__EYE_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILES_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG,
  PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG,
  PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG,
  PRODUCT_ASSET_SOURCE__FILES__X_SVG,
  PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  PRODUCT_ASSET__EYE_CHANGES_SVG,
  PRODUCT_ASSET__FILES_FILES_SVG,
  PRODUCT_ASSET__FILE_BRACES_SVG,
  PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
  PRODUCT_ASSET__FOLDER_FILES_SVG,
  PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
  PRODUCT_ASSET__PENCIL_FILES_SVG,
  PRODUCT_ASSET__PLUS_CHANGES_SVG,
  PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
  PRODUCT_ASSET__X_FILES_SVG,
} from "@/settings/definitions/product-assets";
import {
  FILES__CONTEXT_MENU_ITEM_ID_PREFIX,
  FILES__MENU_ID,
  FILES__OPEN_IN_APP_ITEM_ID_PREFIX,
  FILES__OPEN_IN_MENU_ID,
} from "@/settings/definitions/ui-ids/files-ids";
import { FILE_EXPLORER__MENU_TEXT_SIZE_PX } from "@/settings/ui-settings/file-explorer-layout";
import { customizeApps, openInApps, openWithApp } from "@/app/apis/system/files/open-in-apps";
import { type Context as UiContext, type MouseMoveEvent, type NativeElement } from "gpui-kit";
import { props, window } from "herdr";
import { fileOpenInState } from "@/app/stores/files/file-explorer-state";

type FileContextMenuItem = {
  identity: string;
  label: string;
  icon: string;
  name: string;
  shortcut?: string;
  destructive?: boolean;
  chevron?: boolean;
  onActivate?: () => void;
  track?: (event: MouseMoveEvent) => void;
};
type FileActionRow = {
  id: string;
  label: string;
  icon: string;
  height: number;
  onActivate: () => void;
};
type FilePopupProps = { target?: FileRequestTarget; menu?: string; root?: string };

export type { FileContextMenuItem };

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object";

export const plat = (): string | null =>
  typeof window === "function" ? (window()?.platform ?? null) : null;

export const byPlatform = <T,>(table: Record<string, T>, defaultValue: T): T => {
  const platform = String(plat());
  return Object.hasOwn(table, platform) ? table[platform] : defaultValue;
};

export function isFileRequestTarget(value: unknown): value is FileRequestTarget {
  if (!isRecord(value) || !isRecord(value.location)) return false;
  const targetLocation = value.location;
  return (
    typeof targetLocation.cwd === "string" &&
    typeof targetLocation.space === "string" &&
    (targetLocation.on === undefined ||
      targetLocation.on === null ||
      typeof targetLocation.on === "string") &&
    typeof value.path === "string" &&
    typeof value.dir === "boolean"
  );
}

function filePopupProps(value: unknown): FilePopupProps {
  if (!isRecord(value)) return {};
  return {
    target: isFileRequestTarget(value.target) ? value.target : undefined,
    menu: typeof value.menu === "string" ? value.menu : undefined,
    root: typeof value.root === "string" ? value.root : undefined,
  };
}

const SHARED_ASSET_PATHS: Record<string, string> = Object.freeze({
  [PRODUCT_ASSET_SOURCE__FILES__CHEVRON_DOWN_SVG]: PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__ELLIPSIS_SVG]: PRODUCT_ASSET__ELLIPSIS_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__EYE_SVG]: PRODUCT_ASSET__EYE_CHANGES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILE_JSON_SVG]: PRODUCT_ASSET__FILE_BRACES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILE_TEXT_SVG]: PRODUCT_ASSET__FILE_TEXT_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FILES_SVG]: PRODUCT_ASSET__FILES_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FOLDER_PLUS_SVG]: PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__FOLDER_SVG]: PRODUCT_ASSET__FOLDER_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__PENCIL_SVG]: PRODUCT_ASSET__PENCIL_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__PLUS_SVG]: PRODUCT_ASSET__PLUS_CHANGES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__SQUARE_PEN_SVG]: PRODUCT_ASSET__SQUARE_PEN_FILES_SVG,
  [PRODUCT_ASSET_SOURCE__FILES__X_SVG]: PRODUCT_ASSET__X_FILES_SVG,
});
export function sharedAsset(path: string): string {
  return (
    SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export function fileActionRow(
  { id, label, icon, height, onActivate }: FileActionRow,
  { iconSizePx = 14 }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      id={id}
      h={height}
      flex_none
      px={8}
      gap={8}
      items_center
      rounded={6}
      cursor_pointer
      hover={(s) => s.bg($theme.hover)}
      on_click={onActivate}
    >
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`)}
        size={iconSizePx}
        flex_none
        text_color={$theme.muted}
      />
      <div flex_1 text_color={$theme.foreground}>
        {label}
      </div>
    </h_flex>
  );
}

function menuItemMouseMove(
  owner: FileExplorerOwner,
  track: FileContextMenuItem["track"],
): (e: MouseMoveEvent) => void {
  return (e) => {
    if (track) {
      track(e);
      if (!fileOpenInState.get()) owner.openIn();
    } else owner.closeOpenIn();
  };
}

type MenuItemSizes = { rowHeightPx?: number; iconSizePx?: number };

export function renderMenuItem(
  owner: FileExplorerOwner,
  item: FileContextMenuItem,
  { rowHeightPx = 26, iconSizePx = 14 }: MenuItemSizes = {},
): NativeElement {
  const {
    identity,
    label,
    icon,
    name,
    shortcut,
    destructive = false,
    chevron = false,
    onActivate,
    track,
  } = item;
  return (
    <h_flex
      id={`${FILES__CONTEXT_MENU_ITEM_ID_PREFIX}${identity}`}
      h={rowHeightPx}
      flex_none
      px={8}
      gap={8}
      items_center
      rounded={6}
      cursor_pointer
      hover={(s) => s.bg($theme.hover)}
      on_click={(_e, cx) => (onActivate ? onActivate() : owner.act(name, cx))}
      on_mouse_move={menuItemMouseMove(owner, track)}
    >
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__FILES}${icon}.svg`)}
        size={iconSizePx}
        flex_none
        text_color={destructive ? "#ff6568" : $theme.muted}
      />
      <div flex_1 text_color={destructive ? "#ff6568" : $theme.foreground}>
        {label}
      </div>
      {Boolean(shortcut) && (
        <div flex_none text_size={12} text_color={$theme.muted}>
          {shortcut ?? ""}
        </div>
      )}
      {chevron && (
        <svg
          path={PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG}
          size={iconSizePx}
          flex_none
          text_color={$theme.muted}
        />
      )}
    </h_flex>
  );
}

function trackRowEdge(owner: FileExplorerOwner): (e: MouseMoveEvent) => void {
  return (e) => {
    if (e.local_position && e.bounds) {
      const left = e.position.x - e.local_position.x;
      owner.rowEdge = {
        left,
        right: left + e.bounds.width,
        y: e.position.y - e.local_position.y,
      };
    }
  };
}

export function renderMenuView(
  owner: FileExplorerOwner,
  { separatorHeightPx = 1 }: { separatorHeightPx?: number } = {},
): NativeElement {
  const value: unknown = props()?.target;
  const dir = isRecord(value) && value.dir === true;
  const revealLabel = byPlatform(
    { macos: "Reveal in Finder", windows: "Reveal in File Explorer" },
    "Open Containing Folder",
  );
  const item = (
    identity: string,
    label: string,
    icon: string,
    name: string,
    options?: Omit<FileContextMenuItem, "identity" | "label" | "icon" | "name">,
  ) => renderMenuItem(owner, { identity, label, icon, name, ...options });
  const sep = (): NativeElement => <div h={separatorHeightPx} my={3} mx={4} bg={$theme.border} />;

  return (
    <v_flex
      id={FILES__MENU_ID}
      w_full
      min_h={0}
      p={4}
      bg={$theme.popover}
      text_size={FILE_EXPLORER__MENU_TEXT_SIZE_PX}
      text_color={$theme.foreground}
    >
      {item("new-file", "New File", "file-plus", "new-file")}
      {item("new-folder", "New Folder", "folder-plus", "new-folder")}
      {sep()}
      {item("copy-file", "Copy", "copy", "copy-file")}
      {item("copy-path", "Copy Path", "copy", "copy-path")}
      {item("copy-relative-path", "Copy Relative Path", "copy", "copy-rel")}
      {!dir && item("duplicate-file", "Duplicate", "files", "duplicate")}
      {dir && item("open-in-terminal", "Open in Terminal", "terminal", "terminal")}
      {!dir && item("view-file", "View File", "file", "view-file")}
      {item("open-in", "Open in", "folder-open", "open-in", {
        chevron: true,
        track: trackRowEdge(owner),
        onActivate: () => {
          if (!fileOpenInState.get()) owner.openIn();
        },
      })}
      {item("reveal", revealLabel, "external-link", "reveal")}
      {sep()}
      {item("rename", "Rename", "pencil", "rename")}
      {item("delete", "Delete", "trash", "delete", { destructive: true })}
    </v_flex>
  );
}

type OpenInSizes = { rowHeightPx?: number; separatorHeightPx?: number };

export function renderOpenInView(
  owner: FileExplorerOwner,
  cx: UiContext,
  { rowHeightPx = 26, separatorHeightPx = 1 }: OpenInSizes = {},
): NativeElement {
  const { target, menu, root: propRoot } = filePopupProps(props());
  const root = propRoot ?? owner.root;
  const full = root ? `${root}/${target?.path ?? ""}` : (target?.path ?? "");

  if (!owner.openApps) {
    owner.openApps = [];
    cx.spawn(async (taskCx) => {
      owner.openApps = await openInApps(full);
      taskCx.notify();
    });
  }
  const close = () => owner.closeOpenInPopup(menu);

  return (
    <v_flex
      id={FILES__OPEN_IN_MENU_ID}
      w_full
      min_h={0}
      p={4}
      bg={$theme.popover}
      text_size={FILE_EXPLORER__MENU_TEXT_SIZE_PX}
      text_color={$theme.foreground}
    >
      {owner.openApps.map((a) =>
        fileActionRow({
          id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}${a.app}`,
          label: a.label,
          icon: "folder-open",
          height: rowHeightPx,
          onActivate: () => {
            void openWithApp(a.app, full);
            close();
          },
        }),
      )}
      <div h={separatorHeightPx} my={3} mx={4} bg={$theme.border} />
      {fileActionRow({
        id: `${FILES__OPEN_IN_APP_ITEM_ID_PREFIX}customize`,
        label: "Customize apps…",
        icon: "square-pen",
        height: rowHeightPx,
        onActivate: () => {
          void customizeApps(owner.openApps ?? []).then(close);
        },
      })}
    </v_flex>
  );
}
