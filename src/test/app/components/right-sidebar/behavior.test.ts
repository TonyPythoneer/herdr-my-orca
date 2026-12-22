import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Entry } from "@/app/models/source-control/change-status";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { plain } from "@/test/support/recording";
import { ready } from "@/test/support/right-sidebar-drivers";
import { FILES, recFrom } from "@/test/support/right-sidebar-host-fake";

const renderScenarios = [
  ["full", {}, undefined],
  ["no-root", { root: null, files: [] }, undefined],
  ["loading", { root: null, files: [], loading: true }, undefined],
  ["error", { root: null, files: [], error: "boom" }, undefined],
  ["clean", { files: [] }, undefined],
  [
    "typing-menu-message",
    {
      isCommitMessageFocused: true,
      isCommitMenuOpen: true,
      message: "msg",
      note: "Push completed.",
    },
    undefined,
  ],
  [
    "hovered-failed-note",
    {
      hoveredFilePath: "source-control--file-list-item-changes-src/a.js",
      note: "bad",
      collapsed: { changes: true },
    },
    undefined,
  ],
  [
    "hover-staged-conflict",
    { hoveredFilePath: "source-control--file-list-item-conflicts-c1.js" },
    undefined,
  ],
  [
    "hover-staged",
    { hoveredFilePath: "source-control--file-list-item-staged-staged.js" },
    undefined,
  ],
  [
    "busy-limited",
    {
      busy: true,
      limited: true,
      busyReason: "Commit in progress…",
      hoveredFilePath: "source-control--file-list-item-changes-new file.txt",
      files: FILES,
    },
    undefined,
  ],
  [
    "conflicts-block-commit",
    { message: "m", files: FILES.filter((f) => f.section === "conflicts") },
    undefined,
  ],
  ["staged-no-message", { files: FILES.filter((f) => f.section === "staged") }, undefined],
  [
    "staged-with-message",
    { message: "m", files: FILES.filter((f) => f.section === "staged"), isCommitMenuOpen: true },
    undefined,
  ],
  ["menu-no-root", { isCommitMenuOpen: true, root: null, files: [] }, undefined],
] as const;

test.concurrent.each(renderScenarios)(
  "source control renders: %s",
  async (name, patch, options) => {
    const env = await ready(options, patch);
    const render = plain(recFrom(env.view.renderBody(env.cx)));
    assert.ok(render);
    assert.deepEqual(duplicateRecordedIds(render), [], `duplicate ids in render ${name}`);
  },
);

const entryRenders: [string, Entry, string | null][] = [
  ["changes", FILES[0], "/repo"],
  ["fresh", FILES[1], "/repo/"],
  ["deleted", FILES[2], "/repo"],
  ["staged", FILES[4], "/repo"],
  ["conflict-du", FILES[6], "/repo"],
  ["conflict-uu", FILES[7], "/repo"],
  ["conflict-dd", FILES[8], "/repo"],
  ["no-root", FILES[0], null],
];

test.concurrent.each(entryRenders)(
  "source control entry menu renders: %s",
  async (label, entry, root) => {
    const env = await ready({
      props: {
        tab: "entry-menu",
        entry,
        target: { root, on: "host", context: "c" },
        overlay: "ov",
      },
    });
    const render = plain(recFrom(env.view.renderBody(env.cx)));
    assert.ok(render);
    assert.deepEqual(duplicateRecordedIds(render), [], `duplicate ids in entry-menu-${label}`);
  },
);

test.concurrent("source control entry menu empty renders", async () => {
  const env = await ready({ props: { tab: "entry-menu" } });
  const render = plain(recFrom(env.view.renderBody(env.cx)));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

test.concurrent("source control panel renders", async () => {
  const env = await ready();
  const render = plain(recFrom(env.view.render(env.cx)));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

test.concurrent("source control tooMany banner renders", async () => {
  const env = await ready();
  const { default: TooManyBanner } =
    await import("@/app/components/right-sidebar/TooManyBanner.herdr");
  const render = plain(recFrom(TooManyBanner({ host: env.view })));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

const primaryPatches: Record<string, Record<string, unknown> | undefined> = {
  busy: { busy: true, busyReason: "r" },
  conflicts: {},
  ready: { message: " x ", files: FILES.filter((f) => f.section === "staged") },
  noMessage: { files: FILES.filter((f) => f.section === "staged") },
  stage: { files: FILES.filter((f) => f.section === "changes") },
  none: { files: [] },
};

test.concurrent.each(Object.entries(primaryPatches))(
  "source control primaryAction: %s",
  async (_name, patch) => {
    const env = await ready(undefined, patch);
    const action = plain(env.view.primaryAction());
    assert.ok(action);
  },
);
