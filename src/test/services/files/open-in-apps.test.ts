import assert from "node:assert/strict";
import { afterEach, it } from "vite-plus/test";
import { openInApps } from "../../../../src/services/files/open-in-apps";

type Host = typeof globalThis & {
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
  __herdrWindow?: () => { platform: string } | null;
  __herdrReadTextFile?: (path: string) => string | null;
};
const host: Host = globalThis;
afterEach(() => {
  host.__herdrExec = undefined;
  host.__herdrWindow = undefined;
  host.__herdrReadTextFile = undefined;
});

it("prefers the configured apps and drops malformed entries", async () => {
  host.__herdrReadTextFile = () =>
    JSON.stringify([{ label: "Code", app: "/A/Code.app" }, { label: 1 }, null]);
  assert.deepEqual(await openInApps("/f"), [{ label: "Code", app: "/A/Code.app" }]);
});

it("falls back to the system apps on macos and to none elsewhere", async () => {
  host.__herdrWindow = () => ({ platform: "macos" });
  host.__herdrExec = async () => ({ code: 0, stdout: "/Apps/Zed.app\n/Apps/Sub/Cursor.app\n" });
  assert.deepEqual(await openInApps("/f"), [
    { label: "Zed", app: "/Apps/Zed.app" },
    { label: "Cursor", app: "/Apps/Sub/Cursor.app" },
  ]);
  host.__herdrWindow = () => ({ platform: "linux" });
  assert.deepEqual(await openInApps("/f"), []);
});
