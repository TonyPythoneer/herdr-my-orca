import { PRODUCT_ASSET_PREFIX__CHANGES } from "./../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./../../config/definitions/herdr-commands.js";
import { MOD__ORCA_FILES_ID } from "./../../config/definitions/mod-ids.js";
import { SOURCE_CONTROL__DISABLED_OPACITY, SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX } from "./../../config/ui-settings/source-control-layout.js";
import { SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX, SOURCE_CONTROL__ENTRY_MENU_ID } from "./../../config/definitions/ui-ids/source-control-ids.js";
import { conflictResolutions, isKeepDeletion } from "./../../services/source-control/change-status.js";
import { copyText, reveal } from "./../../services/desktop/clip.js";
import { themeColor } from "./../../primitives/theme-color.js";
import { hostProps, location } from "./workspace-location.js";
import { getMainChangesView } from "./main-changes-view.js";
import { RESOLUTION, absolutePath, platformRevealLabel, relPath, sharedAsset } from "./change-presentation.js";
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, run } from "herdr";

function overlayCloser(overlay) {
	return () => {
		if (overlay) closeOverlay(overlay);
	};
}
function entryPathCaption(t, path) {
	return div().px(8).py(4).text_size(11).text_color(themeColor(t.dim)).child(path);
}
function viewEntryDiff(target, entry) {
	const main = getMainChangesView();
	if (main?.matchesTarget(target)) main.openDiff(entry, target.root, target.on);
}
function openEntryInExplorer(target, entry, abs) {
	if (!getMainChangesView()?.matchesTarget(target)) return;
	const cwd = location().cwd;
	const file = cwd ? relPath(cwd, abs) : entry.path;
	run(HERDR__COMMAND_ID.tabNew, {
		mod: MOD__ORCA_FILES_ID,
		props: { file }
	});
}
function menuSeparator(t) {
	return div().h(1).my(3).mx(4).bg(themeColor(t.border));
}
function entryMenuItem(t, close, item) {
	const enabled = item.enabled ?? true;
	return h_flex().id(`${SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX}${item.id}`).h(28).flex_none().px(8).gap(8).items_center().rounded(6).when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(themeColor(t.hover))).on_click((_e, clickCx) => {
		item.onActivate(clickCx);
		close();
	})).when(!enabled, (s) => s.opacity(SOURCE_CONTROL__DISABLED_OPACITY)).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${item.icon}.svg`)).size(14).flex_none().text_color(themeColor(t.muted))).child(div().child(item.label));
}
function entryMenuView(host, t, cx) {
	const { entry, target } = hostProps() ?? {};
	if (!entry || !target) return div();
	const abs = absolutePath(target.root, entry.path);
	const close = overlayCloser(hostProps()?.overlay);
	const item = (spec) => entryMenuItem(t, close, spec);
	const revealLabel = platformRevealLabel();
	const resolutions = entry.section === "conflicts" ? conflictResolutions(entry.xy) : [];
	return v_flex().id(SOURCE_CONTROL__ENTRY_MENU_ID).w_full().min_h(0).p(5).bg(themeColor(t.popover)).text_size(SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX).text_color(themeColor(t.foreground)).child(entryPathCaption(t, entry.path)).child(item({
		id: 0,
		label: "View",
		icon: "eye",
		onActivate: () => viewEntryDiff(target, entry)
	})).when(resolutions.length > 0, (el) => el.child(menuSeparator(t)).children(resolutionItems(host, item, entry, target, resolutions))).child(menuSeparator(t)).child(item({
		id: 1,
		label: "Copy Path",
		icon: "copy",
		onActivate: (clickCx) => void copyText(abs, clickCx)
	})).child(item({
		id: 2,
		label: "Copy Relative Path",
		icon: "copy",
		onActivate: (clickCx) => void copyText(entry.path, clickCx)
	})).child(menuSeparator(t)).child(item({
		id: 3,
		label: revealLabel,
		icon: "external-link",
		onActivate: () => void reveal(abs, false),
		enabled: entry.status !== "D"
	})).child(menuSeparator(t)).child(item({
		id: 4,
		label: "Open in File Explorer",
		icon: "folder-open",
		onActivate: () => openEntryInExplorer(target, entry, abs)
	}));
}
function resolutionItems(host, item, entry, target, resolutions) {
	return resolutions.map((r) => {
		const [icon, title] = RESOLUTION[r];
		return item({
			id: `resolution-${r}`,
			label: title,
			icon: icon.replace(/\.svg$/, ""),
			onActivate: (clickCx) => {
				const main = getMainChangesView();
				if (main?.matchesTarget(target)) main.resolveConflict(entry, r, clickCx, target);
			},
			enabled: !isKeepDeletion(r)
		});
	});
}

export { entryMenuView, resolutionItems };
