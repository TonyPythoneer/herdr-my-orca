import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Entry } from "@/app/models/source-control/change-status";
import { explore } from "@/test/support/right-sidebar-drivers";
import { FILES } from "@/test/support/right-sidebar-host-fake";

const handlerScenarios = [
  ["panel", {}, {}],
  [
    "panel-menu",
    {},
    {
      isCommitMenuOpen: true,
      message: "m",
      isCommitMessageFocused: true,
      limited: true,
      files: FILES.filter((f) => f.section !== "conflicts" || f.xy === "UU"),
    },
  ],
  [
    "panel-staged",
    {},
    {
      message: "m",
      hoveredFilePath: "source-control--file-list-item-staged-staged.js",
      files: FILES.filter((f) => f.section === "staged"),
    },
  ],
  [
    "panel-busy",
    {},
    {
      busy: true,
      hoveredFilePath: "source-control--file-list-item-changes-src/a.js",
      collapsed: { staged: true },
    },
  ],
] as const;

test.concurrent.each(handlerScenarios)(
  "source control handlers: %s",
  async (label, options, patch) => {
    const results = await explore(label, options, patch);
    assert.ok(typeof results === "object");
    assert.ok(Object.keys(results).length > 0);
  },
);

const entryHandlers: [string, Entry][] = [
  ["changes", FILES[0]],
  ["conflict", FILES[6]],
  ["conflict-uu", FILES[7]],
  ["deleted", FILES[2]],
];

test.concurrent.each(entryHandlers)("source control entry handlers: %s", async (label, entry) => {
  const results = await explore(
    `entry-${label}`,
    {
      props: {
        tab: "entry-menu",
        entry,
        target: {
          root: "/repo",
          on: "host",
          context: JSON.stringify({ cwd: "/repo", on: "host", space: "s" }),
        },
        overlay: "ov",
      },
      withMain: true,
    },
    {},
  );
  assert.ok(typeof results === "object");
  assert.ok(Object.keys(results).length > 0);
});

test.concurrent("source control entry handlers: mismatch", async () => {
  const results = await explore(
    "entry-mismatch",
    {
      props: {
        tab: "entry-menu",
        entry: FILES[6],
        target: { root: "/other", on: "host", context: "x" },
        overlay: "ov",
      },
      withMain: true,
    },
    {},
  );
  assert.ok(typeof results === "object");
});
