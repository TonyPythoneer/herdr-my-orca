export type ConfirmProps = {
  overlay: string;
  command: { name: string; args?: Record<string, unknown> };
  confirmShared?: { stateKey: string; value: unknown };
  title?: string;
  detail?: string;
};

export const ROOT_ID = "confirm";
export const CANCEL_ID = "no";
export const CONFIRM_ID = "yes";
export const DEFAULT_TITLE = "Are you sure?";
export const CANCEL_LABEL = "Cancel";
export const CONFIRM_LABEL = "Confirm";
export const ESCAPE_HINT = "Esc";
