import { GIT_DIFF__MAX_ARGUMENT_BYTES, GIT_DIFF__MAX_PATHS_PER_COMMAND_COUNT } from "./git-diff.js";

                                             
const GIT_OPTIONS = [
	"--no-optional-locks",
	"--literal-pathspecs",
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false"
];
const BYTES_PER_CHARACTER = 3;
function chunkPaths(paths) {
	const chunks = [];
	let current = [], bytes = 0;
	for (const path of paths) {
		const size = path.length * BYTES_PER_CHARACTER + 1;
		if (current.length && (current.length === 200 || bytes + size > 16e3)) {
			chunks.push(current);
			current = [];
			bytes = 0;
		}
		current.push(path);
		bytes += size;
	}
	if (current.length) chunks.push(current);
	return chunks;
}

export { GIT_OPTIONS, chunkPaths };
