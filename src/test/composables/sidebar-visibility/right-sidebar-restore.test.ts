import { expect, it } from "vite-plus/test";
import { planRightSidebarRestore } from "../../../../src/composables/sidebar-visibility/right-sidebar-restore.js";

const base = {
  known: true,
  enabled: ["agents", null],
  current: null as string | null,
  hidden: true,
  bodyId: "body",
  rightSidebarId: "right-sidebar",
};

it("a remembered panel is selected and shown when the space is entered", () => {
  expect(planRightSidebarRestore({ ...base, stored: "agents" })).toEqual({
    pendingWant: "agents",
    commands: [
      ["layout.select", { stack: "body", child: "right-sidebar-agent-sessions" }],
      ["layout.show", { id: "right-sidebar" }],
    ],
  });
});

it("an already restored panel needs no command", () => {
  expect(
    planRightSidebarRestore({ ...base, stored: "agents", current: "agents", hidden: false }),
  ).toEqual({
    pendingWant: undefined,
    commands: [],
  });
});

it("a space remembered as closed hides a visible panel, an unknown space does not", () => {
  expect(planRightSidebarRestore({ ...base, stored: null, hidden: false })).toEqual({
    pendingWant: null,
    commands: [["layout.hide", { id: "right-sidebar" }]],
  });
  expect(
    planRightSidebarRestore({ ...base, stored: undefined, known: false, hidden: false }).commands,
  ).toEqual([]);
});

it("a remembered panel that is no longer enabled falls back to closed", () => {
  expect(planRightSidebarRestore({ ...base, stored: "gone", hidden: false }).commands).toEqual([]);
});
