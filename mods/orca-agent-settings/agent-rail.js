function agentListRows(rows) {
	return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}
const railRows = agentListRows;

export { agentListRows, railRows };
