import { STATUS_BAR__WATCHED_USAGE_FOLDERS } from "./status-bar-settings.js";
import { gatewayReadings } from "./gateway-usage.js";
import { probeLocal } from "./local-usage.js";
import { probeAllProviders } from "./usage.js";
import { appHome, exec, home, knownAgents, readTextFile, watchFolder } from "herdr";

                                      
async function readProviderUsage() {
	const { providers } = await probeAllProviders({
		exec,
		home: home()
	});
	const installed = await knownAgents().then((agents) => new Set(agents.filter((agent) => agent.installed).map((agent) => agent.run[0]))).catch(() => null);
	return [...await probeLocal(exec, installed), ...providers];
}
async function readGatewayUsage() {
	const root = `${appHome()}/litellm-gateway/events.jsonl`;
	const texts = await Promise.all([root + ".1", root].map((path) => readTextFile(path).catch(() => null)));
	return texts.every((text) => text === null) ? null : gatewayReadings(texts);
}
function watchUsageFolders(cx, onChange) {
	for (const dir of STATUS_BAR__WATCHED_USAGE_FOLDERS(home())) cx.spawn(async (jobCx) => {
		try {
			for (;;) {
				await watchFolder(dir);
				onChange(jobCx);
			}
		} catch {}
	});
}

export { readGatewayUsage, readProviderUsage, watchUsageFolders };
