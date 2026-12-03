# UI Picker

Press Ctrl+F12 in the product layout or run `herdr-app do mod.open --name orca-ui-picker`.
Hover a layout block, click or press Space/Enter to copy its locator and attempt a marked screenshot.
Escape dismisses the overlay. Screenshots are saved locally in `<App home>/.ui-picker/`; if capture fails, the locator is still copied.
The locator identifies generated mod paths (map to source via `src/build-entries.json`) and estimated logical coordinates.
This is not a GPUI element-tree inspector. Popup positions, weighted/minimum constraints, floating blocks, nested terminal pane headers, and window decorations can differ from the estimate. Unknown overlay placement is explicitly reported. No k-float or other essentials mods are installed.

Adapted from [k-pick](https://github.com/kirinchen/herdr-essentials/tree/c8b9ac649ddaf1bc75e52faa1033e60d3fbe8bf8/k-pick), Apache-2.0; license and notice accompany the delivered mod.

## Verification

Run `node_modules/.bin/vp run discovery`, `node_modules/.bin/vp run check:ui-ids`, applicable architecture/type/lint checks, `node_modules/.bin/vp run deploy`, and `node_modules/.bin/vp test run` before merging. Native acceptance: NOT RUN.
