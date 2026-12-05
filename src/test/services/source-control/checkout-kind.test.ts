import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { classifyCheckout } from "../../../models/source-control/checkout-kind.js";

const env = vi.hoisted(() => ({
  top: { code: 0, stdout: "/r\n" },
  common: { code: 0, stdout: "/r/.git\n" },
}));

vi.mock("../../stubs/herdr.ts", () => ({
  exec: async (_cmd: string, args: string[]) =>
    args.includes("--show-toplevel") ? env.top : env.common,
}));

beforeEach(() => {
  env.top = { code: 0, stdout: "/r\n" };
  env.common = { code: 0, stdout: "/r/.git\n" };
});

test("a checkout whose common dir is its own .git is main", async () => {
  assert.equal(await classifyCheckout("/r", null), "main");
});

test("a checkout with a foreign common dir is linked", async () => {
  env.common = { code: 0, stdout: "/other/.git\n" };
  assert.equal(await classifyCheckout("/r/wt", null), "linked");
});

test("a failed git query is not a repository", async () => {
  env.top = { code: 128, stdout: "" };
  assert.equal(await classifyCheckout("/tmp", null), null);
});
