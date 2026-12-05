export type OperationState = {
  busy: boolean;
  busyReason: string | null;
  note: string | null;
};

export function beginOperation(state: OperationState, busyReason?: string | null): void {
  state.busy = true;
  if (busyReason !== undefined) state.busyReason = busyReason;
  state.note = null;
}

export function endOperation(state: OperationState): void {
  state.busy = false;
  state.busyReason = null;
}
