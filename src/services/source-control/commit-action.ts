import type { Entry } from "./change-status.js";

export type CommitAction = {
  kind: "commit" | "stage";
  label: string;
  disabled: boolean;
  reason: string | null;
};

type CommitActionInput = {
  files: Entry[];
  message: string;
  busy: boolean;
  busyReason: string | null;
};

const disabledCommit = (reason: string | null): CommitAction => ({
  kind: "commit",
  label: "Commit",
  disabled: true,
  reason,
});

export function commitActionFor({
  files,
  message,
  busy,
  busyReason,
}: CommitActionInput): CommitAction {
  const staged = files.some((f) => f.section === "staged");
  const changes = files.some((f) => f.section === "changes");
  const conflicts = files.some((f) => f.section === "conflicts");
  if (busy) return disabledCommit(busyReason);
  if (conflicts) return disabledCommit("Resolve conflicts before committing");
  if (staged && message.trim())
    return { kind: "commit", label: "Commit", disabled: false, reason: null };
  if (staged) return disabledCommit("Enter a commit message to commit");
  if (changes) return { kind: "stage", label: "Stage All", disabled: false, reason: null };
  return disabledCommit("Stage at least one file to commit");
}
