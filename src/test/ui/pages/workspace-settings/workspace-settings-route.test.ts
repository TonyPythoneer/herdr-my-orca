import assert from "node:assert/strict";
import { afterEach, test } from "vite-plus/test";
import { workspaceSettingsRoute } from "@/ui/pages/workspace-settings/workspace-settings-model";

declare global {
  var __herdrProps: (() => unknown) | undefined;
}

afterEach(() => {
  globalThis.__herdrProps = undefined;
});

test.each([
  { name: "no props", props: undefined, body: "list", framed: true },
  { name: "empty props", props: {}, body: "list", framed: true },
  { name: "add project form", props: { addProjectForm: "clone" }, body: "form", framed: false },
  { name: "add project menu", props: { addProjectMenu: true }, body: "menu", framed: false },
  { name: "options menu", props: { navMenu: "workspace-options" }, body: "options", framed: false },
  { name: "other nav menu", props: { navMenu: "project-filter" }, body: "list", framed: false },
  {
    name: "form wins over menu",
    props: { addProjectForm: "browse", addProjectMenu: true },
    body: "form",
    framed: false,
  },
])("routes $name to $body (framed: $framed)", ({ props, body, framed }) => {
  globalThis.__herdrProps = () => props;
  const route = workspaceSettingsRoute();
  assert.equal(route.body, body);
  assert.equal(route.framed, framed);
  assert.equal(route.review, null);
});
