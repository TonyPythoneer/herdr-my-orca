import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "vite-plus/test";

const MIGRATED_IDS: ReadonlyArray<readonly [previous: string, current: string]> = [
  ["orca-diff-rows", "diff--rows-list"],
  ["orca-diff-x", "diff--horizontal-scroll-area"],
  ["tm-add", "tasks--add-task-button"],
  ["tm-json", "tasks--toggle-json-editor-button"],
  ["tm-save", "tasks--save-json-button"],
  ["tm-cancel", "tasks--cancel-json-edit-button"],
  ["wt-list", "worktree--checkout-list"],
  ["br-list", "worktree--branch-list"],
  ["proj-collapse-all", "workspace-settings--toggle-all-projects-button"],
  ["proj-options", "workspace-settings--open-options-button"],
  ["proj-add-repo", "workspace-settings--add-project-button"],
  ["ports-close", "bottom-ports--close-button"],
  ["orca-float-close", "float-workspace--hide-button"],
  ["btn-copy-prompt", "handoff--copy-prompt-button"],
  ["btn-start-action", "handoff--start-action-button"],
  ["header--tab-drag-drop-target", "header--tab-drag-drop-target-"],
  ["am-back", "agent-settings--back-to-terminals-button"],
  ["am-cancel-new", "agent-settings--cancel-new-provider-button"],
  ["am-provider-check-", "agent-settings--check-provider-button-"],
  ["am-provider-edit-", "agent-settings--edit-provider-button-"],
  ["am-key-replace-", "agent-settings--replace-api-key-button-"],
  ["am-key-", "agent-settings--api-key-field-"],
  ["am-name-", "agent-settings--provider-name-field-"],
  ["am-host-", "agent-settings--provider-host-field-"],
  ["am-link-", "agent-settings--provider-link-field-"],
  ["am-save-", "agent-settings--save-provider-button-"],
  ["am-delete-", "agent-settings--delete-provider-button-"],
  ["am-reload-", "agent-settings--reload-agent-button-"],
  ["am-force-", "agent-settings--overwrite-agent-button-"],
  ["am-guide-", "agent-settings--install-guide-link-"],
  ["am-reset-", "agent-settings--reset-agent-button-"],
  ["am-cancel-", "agent-settings--cancel-agent-edit-button-"],
  ["am-save-", "agent-settings--save-agent-button-"],
  ["am-uninstall-guide-", "agent-settings--uninstall-guide-link-"],
  ["am-uninstall-cancel-", "agent-settings--cancel-uninstall-button-"],
  ["am-uninstall-confirm-", "agent-settings--confirm-uninstall-button-"],
  ["am-uninstall-", "agent-settings--uninstall-agent-button-"],
  ["tm-run-", "tasks--run-task-button-"],
  ["tm-del-", "tasks--delete-task-button-"],
  ["tm-on-", "tasks--toggle-task-enabled-switch-"],
  ["go-", "bottom-ports--go-to-worktree-button-"],
  ["open-", "bottom-ports--open-port-button-"],
  ["copy-", "bottom-ports--copy-port-address-button-"],
  ["stop-", "bottom-ports--stop-port-process-button-"],
];

const definedValues = (): Set<string> => {
  const directory = "src/config/definitions/ui-ids";
  return new Set(
    readdirSync(directory).flatMap((file) =>
      [...readFileSync(`${directory}/${file}`, "utf8").matchAll(/=\s*"([^"]+)";/g)].map(
        ([, value]) => value,
      ),
    ),
  );
};

test("every migrated id is a defined constant value and the mapping is reversible", () => {
  const defined = definedValues();
  for (const [, current] of MIGRATED_IDS) assert.ok(defined.has(current), current);
  const current = MIGRATED_IDS.map(([, id]) => id);
  assert.equal(new Set(current).size, current.length);
});
