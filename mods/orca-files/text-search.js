import { FILES__MAX_SEARCH_HIT_COUNT } from "./files-policy.js";

                                    
function splitGlobs(text) {
	const globs = [];
	let pattern = "", braces = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === "\\") {
			pattern += text.slice(i, i + 2);
			i++;
		} else if (ch === "[") {
			const start = i;
			const first = i + ("!^".includes(text[i + 1]) ? 2 : 1);
			const end = text.indexOf("]", first + 1);
			i = end < 0 ? text.length - 1 : end;
			pattern += text.slice(start, i + 1);
		} else if (ch === "," && !braces) {
			if (pattern.trim()) globs.push(pattern.trim());
			pattern = "";
		} else {
			if (ch === "{") braces++;
			if (ch === "}") braces = Math.max(0, braces - 1);
			pattern += ch;
		}
	}
	if (pattern.trim()) globs.push(pattern.trim());
	return globs;
}
function searchResults(stdout) {
	const groups =                 new Map();
	let totalMatches = 0;
	for (const l of stdout.split("\n")) {
		const [file, lineS, colS, ...rest] = l.split(":");
		if (!file || !lineS) continue;
		totalMatches += 1;
		if (totalMatches > 200) continue;
		let group = groups.get(file);
		if (!group) {
			group = {
				path: file,
				matches: []
			};
			groups.set(file, group);
		}
		group.matches.push({
			line: Number(lineS),
			column: Number(colS) || 1,
			text: rest.join(":").trim()
		});
	}
	const files = [...groups.values()];
	return {
		totalMatches,
		fileCount: files.length,
		files,
		truncated: totalMatches > 200
	};
}

export { searchResults, splitGlobs };
