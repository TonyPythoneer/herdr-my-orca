import { PRODUCT_ASSET_PREFIX__ASSETS } from "./../../config/definitions/product-assets.js";
import { ORCA_CHANGES__SHARED_ASSET_PATHS } from "./../../config/definitions/orca-changes-assets.js";
import { SOURCE_CONTROL__ADDED_COLOR, SOURCE_CONTROL__CONFLICT_COLOR, SOURCE_CONTROL__DELETED_COLOR, SOURCE_CONTROL__MODIFIED_COLOR, SOURCE_CONTROL__RENAMED_COLOR } from "./../../config/ui-settings/source-control-status-colors.js";
import { themeColor } from "./../../primitives/theme-color.js";
import { windowValue } from "./dialog-shell.js";
import { window } from "herdr";

function relPath(from, to) {
	const a = from.replace(/\/+$/, "").split("/"), b = to.split("/");
	let i = 0;
	while (i < a.length && i < b.length && a[i] === b[i]) i++;
	return [...Array(a.length - i).fill(".."), ...b.slice(i)].join("/");
}
function changeStatusColor(statusCode, t) {
	switch (statusCode) {
		case "A": return SOURCE_CONTROL__ADDED_COLOR;
		case "D": return SOURCE_CONTROL__DELETED_COLOR;
		case "M": return SOURCE_CONTROL__MODIFIED_COLOR;
		case "R":
		case "U":
		case "C": return SOURCE_CONTROL__RENAMED_COLOR;
		case "!": return SOURCE_CONTROL__CONFLICT_COLOR;
		default: return themeColor(t.dim);
	}
}
const RESOLUTION = {
	mark_resolved: ["check.svg", "Mark as resolved"],
	keep_file: ["file-check.svg", "Keep file"],
	keep_deletion: ["file-x.svg", "Keep deletion"]
};
const absolutePath = (root, path) => root ? `${root.replace(/\/+$/, "")}/${path}` : path;
function platformRevealLabel() {
	const platform = typeof windowValue() === "function" ? window()?.platform : null;
	if (platform === "macos") return "Reveal in Finder";
	return platform === "windows" ? "Reveal in File Explorer" : "Open Containing Folder";
}
function sharedAsset(path) {
	return ORCA_CHANGES__SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets/"}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { RESOLUTION, absolutePath, changeStatusColor, platformRevealLabel, relPath, sharedAsset };
