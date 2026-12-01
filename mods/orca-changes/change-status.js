const isKeepDeletion = (resolution) => resolution === "keep_deletion";
function conflictResolutions(xy) {
	if (xy === "DD") return ["keep_deletion"];
	if (xy === "DU" || xy === "UD") return ["keep_file", "keep_deletion"];
	return ["mark_resolved"];
}
function parseNumstat(stdout) {
	const stats = {};
	for (const entry of stdout.split("\0")) {
		const [a, d, ...parts] = entry.split("	");
		if (!parts.length) continue;
		stats[parts.join("	")] = {
			add: Number(a) || 0,
			del: Number(d) || 0,
			binary: a === "-"
		};
	}
	return stats;
}
async function readNumstat(git, args) {
	const r = await git(args);
	if (r.code !== 0) throw new Error(r.stderr);
	return parseNumstat(r.stdout);
}
const rowStatus = (letter) => letter === "A" || letter === "D" ? letter : "M";
function statusRows(entry, stagedStats, unstagedStats) {
	const xy = entry.slice(0, 2), path = entry.slice(3);
	if (xy === "??") return [{
		path,
		section: "changes",
		status: "U",
		fresh: true,
		add: 0,
		del: 0
	}];
	if (xy.includes("U") || xy === "AA" || xy === "DD") return [{
		path,
		section: "conflicts",
		status: "!",
		xy,
		fresh: false,
		add: 0,
		del: 0
	}];
	const rows = [];
	if (xy[0] !== " " && xy[0] !== "?") rows.push({
		path,
		section: "staged",
		status: rowStatus(xy[0]),
		fresh: false,
		...stagedStats[path] ?? {
			add: 0,
			del: 0
		}
	});
	if (xy[1] !== " " && xy[1] !== "?") rows.push({
		path,
		section: "changes",
		status: rowStatus(xy[1]),
		fresh: false,
		...unstagedStats[path] ?? {
			add: 0,
			del: 0
		}
	});
	return rows;
}

export { conflictResolutions, isKeepDeletion, parseNumstat, readNumstat, statusRows };
