const sameWorkspace = (target, current) => JSON.stringify({
	cwd: target.cwd,
	on: target.on,
	space: target.space
}) === JSON.stringify(current);
const hasUnsafePart = (relative) => relative.split("/").some((part) => !part || part === "." || part === "..");

export { hasUnsafePart, sameWorkspace };
