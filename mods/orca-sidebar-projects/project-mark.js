import { REPO_MARK__FOLDER_ICON_ASSET_PATH } from "./repo-mark-assets.js";
import { REPO_MARK__BADGE_COLOR, REPO_MARK__FOLDER_ICON_SIZE_PX } from "./repo-mark.js";
import { avatarFile } from "./project.js";
import { image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";

                                              
function repoMark(size, avatarUrl) {
	const file = avatarFile(avatarUrl);
	return h_flex().size(size).flex_none().items_center().justify_center().rounded(4).overflow_hidden().child(file ? image(file).size(size) : svg(REPO_MARK__FOLDER_ICON_ASSET_PATH).size(14).text_color(REPO_MARK__BADGE_COLOR));
}

export { repoMark };
