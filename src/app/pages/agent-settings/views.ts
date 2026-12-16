import type { Context } from "gpui-kit";
import { KEYBOARD__ESCAPE_KEY } from "@/settings/system-settings/keyboard";
import { draftRun, formatArgv } from "@/app/stores/agent/state";
import { installMethodFor } from "@/app/services/agent/install";
import { errorText, sameRun } from "@/app/models/agent-settings";
import type {
  AgentEditor,
  AgentSettingRow,
  AgentSettingsViewOwner,
} from "@/app/pages/agent-settings/agent-settings-types";

export type DraftResult = { run: string[] } | { error: string };

export function draftSummary(
  editor: AgentEditor,
  row: AgentSettingRow,
): { draft: DraftResult; preview: string; dirty: boolean; saveLabel: string } {
  const draft = draftRun(editor.command.value(), editor.args.value(), editor.originalArgs);
  const hasRun = "run" in draft;
  return {
    draft,
    preview: hasRun ? formatArgv(draft.run) : "",
    dirty: hasRun ? !sameRun(draft.run, row.run) : true,
    saveLabel: editor.conflict ? "Overwrite" : "Save",
  };
}

export function previewText(draft: DraftResult, preview: string): string {
  if (preview) return `Runs: ${preview}`;
  if ("error" in draft) return draft.error;
  return "Runs: (nothing yet)";
}

function cancelEditing(owner: AgentSettingsViewOwner, row: AgentSettingRow, cx: Context): void {
  cx.stop_propagation();
  owner.typing = false;
  owner.cancelEdit(row, cx);
  owner.handle.focus();
}

export function editorKeyDown(owner: AgentSettingsViewOwner, row: AgentSettingRow) {
  return (event: { key: string; keystroke?: string }, cx: Context) => {
    if (event.keystroke === "cmd-enter" || event.keystroke === "ctrl-enter") {
      cx.stop_propagation();
      owner.typing = false;
      owner.save(row, cx).catch((error: unknown) => {
        owner.writeError = errorText(error);
        cx.notify();
      });
    } else if (event.key === KEYBOARD__ESCAPE_KEY) {
      cancelEditing(owner, row, cx);
    }
  };
}

export function uninstallState(owner: AgentSettingsViewOwner, row: AgentSettingRow) {
  const request = owner.uninstall?.key === row.key ? owner.uninstall : null;
  const action =
    owner.action?.key === row.key && owner.action.kind === "uninstall" ? owner.action : null;
  return {
    request,
    action,
    phase: request?.phase,
    method: installMethodFor(row.key),
  };
}
