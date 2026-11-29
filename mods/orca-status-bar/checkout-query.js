import { STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS } from "./status-bar-settings.js";
import { isRecord } from "./usage.js";
import { parseCheckout } from "./wt-follow.js";
import { exec, hc } from "herdr";

                                           
const isAgentPane = (pane) => Boolean(pane.terminal && pane.program?.agent);
async function readCheckout(folder, cache) {
	const hit = cache?.get(folder);
	if (hit && Date.now() - hit.at < 6e4) return hit.value;
	let value = null;
	try {
		const r = await exec("git", [
			"-C",
			folder,
			"rev-parse",
			"--path-format=absolute",
			"--show-toplevel",
			"--git-dir",
			"--git-common-dir",
			"--abbrev-ref",
			"HEAD"
		]);
		if (r.code === 0) value = parseCheckout(r.stdout);
	} catch {}
	cache?.set(folder, {
		at: Date.now(),
		value
	});
	return value;
}
function foregroundCwd(stdout) {
	const parsed = JSON.parse(stdout);
	const foreground = isRecord(parsed) ? parsed.foreground : void 0;
	return (isRecord(foreground) ? foreground.cwd : void 0) ?? null;
}
async function readAgentCwds(agentPanes) {
	const cwds = {};
	for (const pane of agentPanes) {
		cwds[pane.terminal] = typeof pane.cwd === "string" && pane.cwd ? pane.cwd : null;
		if (cwds[pane.terminal]) continue;
		try {
			const r = await hc([
				"get",
				pane.terminal,
				"--json"
			]);
			if (r.code === 0) cwds[pane.terminal] = foregroundCwd(r.stdout);
		} catch {}
	}
	return cwds;
}
async function withCheckouts(snapshot, checkouts, read) {
	const known = [];
	for (const space of snapshot) {
		if (!space.machine && !checkouts.has(space.folder)) checkouts.set(space.folder, await read(space.folder));
		known.push({
			...space,
			checkout: space.machine ? null : checkouts.get(space.folder) ?? null
		});
	}
	return known;
}

export { isAgentPane, readAgentCwds, readCheckout, withCheckouts };
