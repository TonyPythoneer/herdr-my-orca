function beginOperation(state, busyReason) {
	state.busy = true;
	if (busyReason !== void 0) state.busyReason = busyReason;
	state.note = null;
}
function endOperation(state) {
	state.busy = false;
	state.busyReason = null;
}

export { beginOperation, endOperation };
