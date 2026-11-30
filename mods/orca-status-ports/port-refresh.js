import { PORTS__SCAN_INTERVAL_MS } from "./ports.js";
import { nextCommand } from "herdr";

                                               
function startPortRefresh(cx, handlers) {
	const timer = cx.timer.every(PORTS__SCAN_INTERVAL_MS, (tickCx) => handlers.refresh(tickCx));
	cx.spawn(async (jobCx) => {
		for (;;) {
			const command = await nextCommand();
			if (command === "open") handlers.openPanel();
			else if (command === "refresh") handlers.refresh(jobCx);
		}
	});
	return timer;
}

export { startPortRefresh };
