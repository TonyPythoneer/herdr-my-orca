import { expect, it } from "vite-plus/test";
import { planPanelRestore } from "../../../src/composables/sidebar-visibility/panel-restore.js";

const base = {
  known: true,
  enabled: ["agents", null],
  current: null as string | null,
  hidden: true,
  bodyId: "body",
  panelId: "right-sidebar",
};

it("a remembered panel is selected and shown when the space is entered", () => {
  expect(planPanelRestore({ ...base, stored: "agents" })).toEqual({
    pendingWant: "agents",
    commands: [
      ["layout.select", { stack: "body", child: "agents" }],
      ["layout.show", { id: "right-sidebar" }],
    ],
  });
});

it("an already restored panel needs no command", () => {
  expect(planPanelRestore({ ...base, stored: "agents", current: "agents", hidden: false })).toEqual(
    {
      pendingWant: undefined,
      commands: [],
    },
  );
});

it("a space remembered as closed hides a visible panel, an unknown space does not", () => {
  expect(planPanelRestore({ ...base, stored: null, hidden: false })).toEqual({
    pendingWant: null,
    commands: [["layout.hide", { id: "right-sidebar" }]],
  });
  expect(
    planPanelRestore({ ...base, stored: undefined, known: false, hidden: false }).commands,
  ).toEqual([]);
});

it("a remembered panel that is no longer enabled falls back to closed", () => {
  expect(planPanelRestore({ ...base, stored: "gone", hidden: false }).commands).toEqual([]);
});
