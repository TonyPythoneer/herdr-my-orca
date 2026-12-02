import { APP_PREFIX } from "../../../config/definitions/app.js";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "vite-plus/test";

const MIGRATED_IDS: ReadonlyArray<readonly [previous: string, current: string]> = [
  ["sidebar-projects--select-agent-", "agent-settings--select-agent-"],
  ["sidebar-projects--select-provider-", "agent-settings--select-provider-"],
  ["sidebar-projects--agent-enable-switch-", "agent-settings--agent-enable-switch-"],
  ["sidebar-projects--install-agent-", "agent-settings--sidebar-install-agent-"],
  ["sidebar-projects--agent-row-", "agent-settings--agent-row-"],
  ["sidebar-projects--agent-row-provider-", "agent-settings--provider-row-"],
  ["sidebar-projects--avatar-highlight-", "agent-settings--avatar-highlight-"],
  ["sidebar-projects--selection-indicator-global", "agent-settings--global-selection-indicator"],
  [
    "sidebar-projects--selection-indicator-provider-",
    "agent-settings--provider-selection-indicator-",
  ],
  ["sidebar-projects--selection-indicator-", "agent-settings--agent-selection-indicator-"],
  ["sidebar-projects--group-trigger-", "agent-settings--group-trigger-"],
  ["sidebar-projects--group-panel-", "agent-settings--group-panel-"],
  ["header--panel-native-clock", "right-sidebar--width-transition-driver"],
  ["header--sidebar-native-clock", "left-sidebar--width-transition-driver"],
  ["agent-settings--select-provider-add", "agent-settings--add-more-selection-provider"],
  ["source-control--change-list", "source-control--change-list-viewport"],
  [`${APP_PREFIX}-diff-rows`, "diff--rows-list"],
  [`${APP_PREFIX}-diff-x`, "diff--horizontal-scroll-area"],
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
  [`${APP_PREFIX}-float-close`, "float-workspace--hide-button"],
  [`${APP_PREFIX}-float-start-agent`, "float-workspace--start-agent-button"],
  ["sidebar-toggle", "header--left-sidebar-visibility-toggle-button"],
  ["panel-toggle", "header--right-sidebar-visibility-toggle-button"],
  ["titlebar-collapse", "header--titlebar-collapse-button-"],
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
  ["am-litellm-api-key", "agent-settings--litellm-api-key-field"],
  ["am-litellm-replace-key", "agent-settings--litellm-replace-api-key-button"],
  ["am-litellm-local", "agent-settings--litellm-managed-mode-button"],
  ["am-litellm-quickstart", "agent-settings--litellm-quickstart-mode-button"],
  ["am-litellm-remote", "agent-settings--litellm-existing-mode-button"],
  ["am-litellm-repo", "agent-settings--litellm-repository-link"],
  ["am-litellm-refresh", "agent-settings--litellm-refresh-status-button"],
  ["am-litellm-host", "agent-settings--litellm-api-host-field"],
  ["am-litellm-save-remote", "agent-settings--litellm-save-remote-settings-button"],
  ["am-permission-use-default", "agent-settings--permission-apply-default-button"],
  ["am-permission-retry", "agent-settings--permission-retry-button"],
  ["am-refresh", "agent-settings--agent-list-refresh-button"],
  ["am-reload-all", "agent-settings--reload-agent-settings-button"],
  ["am-conflict-dismiss", "agent-settings--dismiss-external-conflict-button"],
  ["am-retry-detection", "agent-settings--retry-agent-detection-button"],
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
