function worktreeFacts(target, git) {
	const known = typeof target.linked === "boolean";
	return {
		linked: known ? Boolean(target.linked) : git === "linked",
		repo: known || git !== null
	};
}

export { worktreeFacts };
