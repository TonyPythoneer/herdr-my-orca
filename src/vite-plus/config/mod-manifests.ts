import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";
import type { BuildProfile } from "@/vite-plus/config/build-profile";

export const FREEBUFF__GO_TO_COMMAND = `${MOD__CORE_ID}.header--freebuff-go-to`;
export const FREEBUFF__IMPORT_COMMAND = `${MOD__CORE_ID}.header--freebuff-import-from-clipboard`;

export function modManifestFiles(profile: BuildProfile = "production"): Map<string, Buffer> {
  const manifest = {
    place: "none",
    focusable: true,
    overlay: { width: 240 },
    palette: [
      {
        title: "Go to Freebuff with a script in paste",
        command: FREEBUFF__GO_TO_COMMAND,
        group: "Usage",
        words: "open freebuff usage page copy export script tokens console clipboard",
      },
      {
        title: "Import Freebuff Stats from Clipboard",
        command: FREEBUFF__IMPORT_COMMAND,
        group: "Usage",
        words: "freebuff share import clipboard usage tokens stats save",
      },
      ...(profile === "debug"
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
