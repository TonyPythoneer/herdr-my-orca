import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { fakeCx } from "../../../support/fake-async-context.js";
import { repositoryLogoIcon } from "../../../../ui/regions/left-sidebar/repository-logo-icon.js";
import { avatarFile, ensureAvatar } from "../../../../services/workspace/project-avatar.js";

vi.mock("../../../stubs/herdr.ts", () => ({
  appHome: () => "/home/app",
  exec: async () => ({ code: 0, stdout: "", stderr: "" }),
}));

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

beforeEach(() => {
  setAgentConfigRuntime({ key: "project", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

function logoIconOf(size: number, url: string | null): Rec {
  return (repositoryLogoIcon(size, url) as unknown as { __node: Rec }).__node;
}

test("repositoryLogoIcon draws the repo's avatar when it exists, else a grey folder", async () => {
  const missing = logoIconOf(16, "https://avatars.test/unseen.png");
  const folder = missing.c.find(([call]) => call === "child")?.[1][0] as Rec;
  assert.equal(folder.n, "svg");
  assert.deepEqual(folder.a, [`mods/${APP_PREFIX}/assets/folder--sidebar-projects.svg`]);
  assert.deepEqual(folder.c.find(([call]) => call === "text_color")?.[1], ["#737373"]);
  assert.deepEqual(folder.c.find(([call]) => call === "size")?.[1], [14]);

  const url = "https://avatars.test/ready.png";
  const { cx, run } = fakeCx();
  ensureAvatar(url, cx);
  await run();
  const shown = logoIconOf(16, url);
  const image = shown.c.find(([call]) => call === "child")?.[1][0] as Rec;
  assert.equal(image.n, "image");
  assert.deepEqual(image.a, [avatarFile(url)]);
  assert.deepEqual(image.c.find(([call]) => call === "size")?.[1], [16]);
});
