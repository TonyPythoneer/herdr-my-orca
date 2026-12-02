import { image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH } from "../../../config/definitions/repository-logo-icon-assets.js";
import {
  REPOSITORY_LOGO_ICON__BADGE_COLOR,
  REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX,
} from "../../../config/ui-settings/repository-logo-icon-style.js";
import { avatarFile } from "../../../services/projects/project.js";

export function repositoryLogoIcon(size: number, avatarUrl: string | null | undefined) {
  const file = avatarFile(avatarUrl);
  return h_flex()
    .size(size)
    .flex_none()
    .items_center()
    .justify_center()
    .rounded(4)
    .overflow_hidden()
    .child(
      file
        ? image(file).size(size)
        : svg(REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH)
            .size(REPOSITORY_LOGO_ICON__FOLDER_ICON_SIZE_PX)
            .text_color(REPOSITORY_LOGO_ICON__BADGE_COLOR),
    );
}
