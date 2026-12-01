const disabledCommit = (reason) => ({
	kind: "commit",
	label: "Commit",
	disabled: true,
	reason
});
function commitActionFor({ files, message, busy, busyReason }) {
	const staged = files.some((f) => f.section === "staged");
	const changes = files.some((f) => f.section === "changes");
	const conflicts = files.some((f) => f.section === "conflicts");
	if (busy) return disabledCommit(busyReason);
	if (conflicts) return disabledCommit("Resolve conflicts before committing");
	if (staged && message.trim()) return {
		kind: "commit",
		label: "Commit",
		disabled: false,
		reason: null
	};
	if (staged) return disabledCommit("Enter a commit message to commit");
	if (changes) return {
		kind: "stage",
		label: "Stage All",
		disabled: false,
		reason: null
	};
	return disabledCommit("Stage at least one file to commit");
}

export { commitActionFor };
