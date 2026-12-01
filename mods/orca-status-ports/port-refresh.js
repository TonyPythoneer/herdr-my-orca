import { PORTS__SCAN_INTERVAL_MS } from "./ports.js";
import { nextCommand } from "herdr";

                                               
function startPortRefresh(cx, handlers) {
	let active = true;
	const timer = cx.timer.every(PORTS__SCAN_INTERVAL_MS, (tickCx) => {
		if (active) handlers.refresh(tickCx);
	});
	cx.spawn(async (jobCx) => {
		while (active) {
			const command = await nextCommand();
			if (!active) return;
			if (command === "open") handlers.openPanel();
			else if (command === "refresh") handlers.refresh(jobCx);
		}
	});
	return () => {
		active = false;
		timer.cancel();
	};
}

export { startPortRefresh };
