import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import {
  FREEBUFF__GO_TO_COMMAND,
  FREEBUFF__IMPORT_COMMAND,
  FREEBUFF__PALETTE_ENTRIES,
} from "@/settings/definitions/freebuff";
import { includesDevtools, type BuildProfile } from "@/vite-plus/config/build-profile";

export { FREEBUFF__GO_TO_COMMAND, FREEBUFF__IMPORT_COMMAND };

export function modManifestFiles(profile: BuildProfile = "production"): Map<string, Buffer> {
  const manifest = {
    place: "none",
    focusable: true,
    overlay: { width: 240 },
    palette: [
      ...FREEBUFF__PALETTE_ENTRIES,
      ...(includesDevtools(profile)
        ? [
            {
              title: "Orca DevTools",
              command: `${MOD__CORE_ID}.header--devtools`,
              group: "Developer",
              words: "debug inspect ui components builders",
            },
          ]
        : []),
    ],
  };
  return new Map([[`mods/${MOD__CORE_ID}/mod.json`, Buffer.from(`${JSON.stringify(manifest)}\n`)]]);
}
