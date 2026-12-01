const RANK = {
	D: 5,
	M: 4,
	A: 3,
	U: 3,
	R: 2,
	C: 1
};
function trackedStatusCode(xy) {
	let best = "M", rank = 0;
	for (const char of xy) {
		if (char === " " || char === ".") continue;
		const letter = "DMARC".includes(char) ? char : "M";
		if (RANK[letter] > rank) {
			best = letter;
			rank = RANK[letter];
		}
	}
	return best;
}
function folderStatuses(statusCodes) {
	const folders = {};
	for (const [path, letter] of Object.entries(statusCodes)) {
		if (letter === "!" || letter === "D") continue;
		let folder = "";
		for (const name of path.split("/").slice(0, -1)) {
			folder = folder ? `${folder}/${name}` : name;
			const current = folders[folder];
			if (!current || RANK[letter] > (RANK[current] ?? 1)) folders[folder] = letter;
		}
	}
	return folders;
}
function parseStatus(stdout, base, root, limit) {
	const statusCodes = {}, ignored =                 new Set();
	const fields = stdout.split("\0").filter(Boolean);
	for (let i = 0; i < fields.length && i < limit; i++) {
		const entry = fields[i], xy = entry.slice(0, 2);
		const absolute = `${base}/${entry.slice(3).replace(/\/$/, "")}`;
		if (!absolute.startsWith(root + "/")) continue;
		const path = absolute.slice(root.length + 1);
		if (xy === "!!") {
			statusCodes[path] = "!";
			ignored.add(path);
			continue;
		}
		if (xy === "??") {
			statusCodes[path] = "U";
			continue;
		}
		statusCodes[path] = trackedStatusCode(xy);
		if (xy[0] === "R" || xy[0] === "C") i++;
	}
	return {
		statusCodes,
		folderStatusCodes: folderStatuses(statusCodes),
		ignored
	};
}

export { parseStatus };
