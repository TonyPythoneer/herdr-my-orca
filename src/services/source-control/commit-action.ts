import type { Entry, Section } from "../../models/source-control/change-status.js";

export type CommitAction = {
  kind: "commit" | "stage";
  label: string;
  disabled: boolean;
  reason: string | null;
};

type CommitActionInput = {
  files: Entry[];
  hiddenSections?: ReadonlySet<Section>;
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
  hiddenSections,
  message,
  busy,
  busyReason,
}: CommitActionInput): CommitAction {
  const hasSection = (section: Section) =>
    hiddenSections?.has(section) || files.some((file) => file.section === section);
  if (busy) return disabledCommit(busyReason);
  if (hasSection("conflicts")) return disabledCommit("Resolve conflicts before committing");
  if (hasSection("staged"))
    return message.trim()
      ? { kind: "commit", label: "Commit", disabled: false, reason: null }
      : disabledCommit("Enter a commit message to commit");
  if (hasSection("changes"))
    return { kind: "stage", label: "Stage All", disabled: false, reason: null };
  return disabledCommit("Stage at least one file to commit");
}
