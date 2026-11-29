function newTabArgs(space) {
	if (!space?.id) return {};
	return {
		space: space.id,
		...space.folder ? { folder: space.folder } : {}
	};
}

export { newTabArgs };
