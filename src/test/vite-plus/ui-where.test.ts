import { APP_PREFIX } from "@/settings/definitions/app";
import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { cmdWhere } from "@/vite-plus/tasks/discovery/ui";
import { buildIndex } from "@/vite-plus/tasks/discovery/ui-index";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const index = await buildIndex(ROOT);

let logged: string[] = [];
const origLog = console.log;
function captureLog(): void {
  logged = [];
  console.log = (...args: unknown[]) => {
    logged.push(args.map(String).join(" "));
  };
}
function releaseLog(): void {
  console.log = origLog;
}
function getLog(): string[] {
  return logged;
}

it("cmdWhere throws when no term is given", () => {
  assert.throws(() => cmdWhere(index, { _: [] }), /where needs an id/);
});

it("cmdWhere reports no match for unknown term", () => {
  captureLog();
  cmdWhere(index, { _: ["nonexistent-thing-xyz"] });
  releaseLog();
  assert.ok(logged.length > 0, "expected console.log output");
});

it("cmdWhere resolves a component to its semantic owner and related tests", () => {
  captureLog();
  cmdWhere(index, { _: ["Menu"] });
  releaseLog();
  const output = logged.join("\n");
  assert.match(output, /source:\s+src\/app\/components\/footer\/keep-awake\/KeepAwake\.herdr/);
  assert.match(output, new RegExp(`owner:\\s+${APP_PREFIX}-bottom-keep-awake`));
  assert.match(output, /tests:.*test\/app\/components\/footer\/keep-awake\/keep-awake\.test\.ts/);
});

it("cmdWhere reports the canonical definition and runtime consumer for a UI ID", () => {
  captureLog();
  cmdWhere(index, { _: ["sidebar-projects--workspace-list"] });
  releaseLog();
  assert.ok(
    logged.some((line) =>
      line.includes("src/app/components/left-sidebar/SidebarWorkspaceListViewport.herdr"),
    ),
  );
  assert.ok(
    logged.some((line) => line.includes("src/settings/definitions/ui-ids/sidebar-projects-ids.ts")),
  );
});

it("cmdWhere resolves a UI ID chosen by a conditional and one passed through a helper argument", () => {
  const expected: Record<string, string> = {
    "agent-launch-options--launch-agent-button":
      "src/app/overlays/agent-launch-options/SettingsLaunchActions.herdr",
    "agent-settings--launch-agent-button":
      "src/app/overlays/agent-launch-options/SettingsLaunchActions.herdr",
    "bottom-status-bar--hosts-segment":
      "src/app/components/footer/status-bar/StatusBarButton.herdr",
  };
  for (const [id, source] of Object.entries(expected)) {
    logged.length = 0;
    captureLog();
    cmdWhere(index, { _: [id] });
    releaseLog();
    assert.ok(
      logged.some((line) => line.includes(`source:  ${source}`)),
      `${id} resolves to ${source}`,
    );
  }
});

it("cmdWhere resolves a source term to its impact report", () => {
  captureLog();
  cmdWhere(index, { _: ["content-search.ts"] });
  releaseLog();
  assert.equal(
    getLog()[0],
    "content-search.ts → src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
  assert.ok(getLog().some((line) => line.startsWith("  owner:")));

  captureLog();
  cmdWhere(index, { _: ["content-search.ts"], json: true });
  releaseLog();
  assert.equal(
    JSON.parse(getLog()[0]!).file,
    "src/app/components/right-sidebar/file-explorer/content-search.ts",
  );
});

it("cmdWhere lists the closest matches when nothing matches exactly", () => {
  captureLog();
  cmdWhere(index, { _: ["nonexistent-thing-xyz"] });
  releaseLog();
  assert.match(getLog()[0]!, /^no match for/);

  captureLog();
  cmdWhere(index, { _: ["agent"] });
  releaseLog();
  assert.match(getLog()[0]!, /no exact match for "agent"; closest:/);
});
