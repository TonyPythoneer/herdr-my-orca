const FOLLOW_EVERY_MS = 3e3;
const FOLLOW_STATE_KEY = "wt-follow.moved";
function parseCheckout(out) {
	const lines = String(out ?? "").trim().split(/\r?\n/);
	if (lines.length < 3 || !lines[0]) return null;
	const [top, gitdir, common, branch] = lines;
	if (!gitdir) return null;
	return {
		top,
		gitdir,
		common: common || gitdir,
		branch: branch || null
	};
}
const isLinked = (checkout) => Boolean(checkout?.top && checkout.gitdir !== checkout.common);
function linkedCheckoutOf(pane, cwds, cwdCheckouts) {
	if (!pane.terminal || !pane.program?.agent) return null;
	const cwd = cwds[pane.terminal];
	const there = cwd ? cwdCheckouts[cwd] : null;
	return isLinked(there) ? there : null;
}
function ownSpaceOf(pane, spaces) {
	const space = spaces.find((s) => (s.tabs ?? []).some((t) => t.id === pane.tab));
	return space && !space.machine ? space : null;
}
function moveFor(pane, terminal, there, space, panes) {
	const tab = (space.tabs ?? []).find((t) => t.id === pane.tab);
	return {
		terminal,
		app: pane.program?.name || pane.app || "Agent",
		to: there.top,
		branch: there.branch,
		from: {
			space: space.id,
			folder: space.folder,
			tab: pane.tab,
			active: Boolean(space.active),
			tabName: tab?.named ? tab.name : null,
			onlyTerminal: panes.filter((p) => p.terminal && (space.tabs ?? []).some((t) => t.id === p.tab)).length === 1
		}
	};
}
function planPane(pane, input) {
	const there = linkedCheckoutOf(pane, input.cwds, input.cwdCheckouts);
	if (!there || !pane.terminal) return null;
	const space = ownSpaceOf(pane, input.spaces);
	if (!space) return null;
	const from = space.checkout;
	if (!from?.top || from.common !== there.common) return null;
	if (there.top === from.top) return null;
	if (input.moved[pane.terminal] === there.top) return null;
	return moveFor(pane, pane.terminal, there, space, input.panes);
}
function planFollow({ spaces = [], panes = [], cwds = {}, cwdCheckouts = {}, moved = {} }) {
	for (const pane of panes) {
		const move = planPane(pane, {
			spaces,
			panes,
			cwds,
			cwdCheckouts,
			moved
		});
		if (move) return move;
	}
	return null;
}

export { FOLLOW_EVERY_MS, FOLLOW_STATE_KEY, isLinked, parseCheckout, planFollow };
