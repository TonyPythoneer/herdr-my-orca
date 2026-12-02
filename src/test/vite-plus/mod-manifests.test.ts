import { expect, test } from "vite-plus/test";
import { modManifestFiles } from "../../vite-plus/config/mod-manifests.js";

test("typed mod metadata generates the host manifest inventory", () => {
  const files = modManifestFiles();
  expect(files.size).toBe(24);
  expect(JSON.parse(String(files.get("mods/orca-agent-settings/mod.json")))).toEqual({
    place: "none",
    focusable: true,
  });
  expect(JSON.parse(String(files.get("mods/orca-context-menu/mod.json")))).toEqual({
    place: "none",
    overlay: { width: 240 },
  });
  expect(JSON.parse(String(files.get("mods/orca-welcome-page/mod.json")))).toEqual({
    place: "none",
    title: "Landing",
    focusable: false,
  });
  for (const [path, bytes] of files) {
    expect(path).toMatch(/^mods\/orca-[^/]+\/mod\.json$/);
    expect(JSON.parse(String(bytes)).place).toBe("none");
  }
});
