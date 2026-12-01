import { TAB_BAR__WINDOW_RETRY_COUNT, TAB_BAR__WINDOW_RETRY_MS } from "./tab-bar.js";
import { window } from "herdr";

                                       
function seedWindowState(cx, current, onSeed) {
	let pending = null;
	const seed = (seedCx, tries) => {
		const w = window();
		if (w) {
			onSeed(w, seedCx);
			return;
		}
		if (tries > 0) pending = seedCx.timer.after(50, (retryCx) => seed(retryCx, tries - 1));
	};
	if (!current) pending = cx.timer.after(0, (firstCx) => seed(firstCx, 20));
	return {
		cancel: () => pending?.cancel(),
		is_done: () => pending?.is_done() ?? true
	};
}

export { seedWindowState };
