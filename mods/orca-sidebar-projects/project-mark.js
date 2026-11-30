import { avatarFile } from "./project.js";
import { image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";

                                              
const REPO_BADGE_COLOR = "#737373";
function repoMark(size, avatarUrl) {
	const file = avatarFile(avatarUrl);
	return h_flex().size(size).flex_none().items_center().justify_center().rounded(4).overflow_hidden().child(file ? image(file).size(size) : svg("mods/orca-assets/folder--orca-sidebar-projects.svg").size(14).text_color(REPO_BADGE_COLOR));
}

export { repoMark };
