import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH } from "../../../config/definitions/repository-logo-icon-assets.js";
import {
  REPOSITORY_LOGO_ICON__BADGE_COLOR,
  REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX,
} from "../../../config/ui-settings/repository-logo-icon-style.js";
import { themeColor } from "../../runtime/theme-color.js";
import { tint } from "../../../models/project.js";
import { avatarFile } from "../../../services/workspace/project-avatar.js";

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
  let logo = svg(REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH)
    .size(REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX)
    .text_color(REPOSITORY_LOGO_ICON__BADGE_COLOR);
  if (file) logo = image(file).size(size);
  else if (repositoryName && initials)
    logo = div()
      .size_full()
      .flex()
      .items_center()
      .justify_center()
      .bg(themeColor(`${tint(repositoryName, false)}54`))
      .text_color(themeColor(tint(repositoryName, true)))
      .text_size(10)
      .font_semibold()
      .child(initials);
  return h_flex()
    .size(size)
    .flex_none()
    .items_center()
    .justify_center()
    .rounded(4)
    .overflow_hidden()
    .child(logo);
}
