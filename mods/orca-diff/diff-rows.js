import { DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT, DIFF_VIEWER__MAX_LINE_COUNT, DIFF_VIEWER__TAB_WIDTH_CHARACTER_COUNT, DIFF_VIEWER__UNTRACKED_PREVIEW_MAX_LINE_COUNT } from "./diff-viewer.js";

                                           
const DIFF_HEADER = "diff --git ";
const BLANK = " ";
const DIFF_ROW_KIND = {
	file: "F",
	hunk: "@",
	added: "+",
	removed: "-",
	context: " ",
	plain: ""
};
const untab = (text) => text.replace(/[^\t]*\t/g, (chunk) => chunk.slice(0, -1).padEnd(chunk.length - 1 - (chunk.length - 1) % 4 + 4));
function diffFileLabel(line) {
	const header = line.slice(11);
	const quoted = /^"a\/((?:\\.|[^"\\])*)" "b\/((?:\\.|[^"\\])*)"$/.exec(header);
	if (quoted && quoted[1] === quoted[2]) return `"${quoted[2]}"`;
	if (header.startsWith("a/")) {
		for (let i = header.indexOf(" b/"); i !== -1; i = header.indexOf(" b/", i + 1)) if (header.slice(2, i) === header.slice(i + 3)) return header.slice(i + 3);
	}
	return header;
}
function diffRows(lines) {
	let old = 0, next = 0;
	return lines.map((line) => {
		if (line.startsWith(DIFF_HEADER)) return {
			kind: DIFF_ROW_KIND.file,
			text: diffFileLabel(line)
		};
		const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
		if (match) {
			old = +match[1];
			next = +match[2];
			return {
				kind: DIFF_ROW_KIND.hunk,
				text: line
			};
		}
		const kind = line[0];
		if (kind === DIFF_ROW_KIND.removed) return {
			kind,
			number: old++,
			text: untab(line.slice(1)) || BLANK
		};
		if (kind === DIFF_ROW_KIND.added) return {
			kind,
			number: next++,
			text: untab(line.slice(1)) || BLANK
		};
		if (kind === DIFF_ROW_KIND.context) {
			old++;
			return {
				kind,
				number: next++,
				text: untab(line.slice(1)) || BLANK
			};
		}
		return {
			kind: DIFF_ROW_KIND.plain,
			text: line
		};
	});
}
const clipLine = (line) => line.length > 4e3 ? line.slice(0, DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT) + "…" : line;
function boundedLines(out, max) {
	if (!out.length) return ["No text diff available"];
	return out.length > max ? [...out.slice(0, max), `… diff cut at ${max} lines`] : out;
}
function diffLines(stdout, { files = false, max = DIFF_VIEWER__MAX_LINE_COUNT } = {}) {
	const out = [];
	let inHunk = false;
	for (const l of stdout.replace(/\n$/, "").split("\n")) {
		if (l.startsWith(DIFF_HEADER)) {
			inHunk = false;
			if (files) out.push(l);
			continue;
		}
		if (l.startsWith("@@")) inHunk = true;
		if (inHunk) out.push(clipLine(l));
		else if (/^(Binary files|GIT binary patch)/.test(l)) out.push("Binary file · no text diff");
		if (out.length > max) break;
	}
	return boundedLines(out, max);
}
function untrackedPreview(paths) {
	return {
		paths: paths.slice(0, 20),
		omitted: Math.max(0, paths.length - 20)
	};
}

export { DIFF_ROW_KIND, diffLines, diffRows, untrackedPreview };
