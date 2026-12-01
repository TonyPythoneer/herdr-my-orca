import { image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { REPO_MARK__FOLDER_ICON_ASSET_PATH } from "../../config/definitions/repo-mark-assets.js";
import {
  REPO_MARK__BADGE_COLOR,
  REPO_MARK__FOLDER_ICON_SIZE_PX,
} from "../../config/ui-settings/repo-mark.js";
import { avatarFile } from "../../services/projects/project.js";

export function repoMark(size: number, avatarUrl: string | null | undefined) {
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
        : svg(REPO_MARK__FOLDER_ICON_ASSET_PATH)
            .size(REPO_MARK__FOLDER_ICON_SIZE_PX)
            .text_color(REPO_MARK__BADGE_COLOR),
    );
}
