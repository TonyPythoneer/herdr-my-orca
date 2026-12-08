import { REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH } from "@/config/definitions/repository-logo-icon-assets";
import {
  REPOSITORY_LOGO_ICON__BADGE_COLOR,
  REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX,
} from "@/config/ui-settings/repository-logo-icon-style";
import { themeColor } from "@/ui/runtime/theme-color";
import { tint } from "@/models/project";
import { avatarFile } from "@/services/workspace/project-avatar";
import type { NativeElement } from "gpui-kit";

function logoElement(
  size: number,
  file: ReturnType<typeof avatarFile>,
  repositoryName: string | undefined,
  initials: string | undefined,
  {
    folderIconSizePx = REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX,
  }: { folderIconSizePx?: number } = {},
): NativeElement {
  if (file) return <img path={file} size={size} />;
  if (repositoryName && initials)
    return (
      <div
        size_full
        flex
        items_center
        justify_center
        bg={themeColor(`${tint(repositoryName, false)}54`)}
        text_color={themeColor(tint(repositoryName, true))}
        text_size={10}
        font_semibold
      >
        {initials}
      </div>
    );
  return (
    <svg
      path={REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH}
      size={folderIconSizePx}
      text_color={REPOSITORY_LOGO_ICON__BADGE_COLOR}
    />
  );
}

export function repositoryLogoIcon(
  size: number,
  avatarUrl: string | null | undefined,
  repositoryName?: string,
) {
  const file = avatarFile(avatarUrl);
  const initials = repositoryName
    ?.split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => [...part][0])
    .join("")
    .toLocaleUpperCase();
  return (
    <h_flex size={size} flex_none items_center justify_center rounded={4} overflow_hidden>
      {logoElement(size, file, repositoryName, initials)}
    </h_flex>
  );
}
