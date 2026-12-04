import { MOD__CORE_ID } from "../../config/definitions/mod-ids.js";

export function modManifestFiles(): Map<string, Buffer> {
  return new Map([
    [
      `mods/${MOD__CORE_ID}/mod.json`,
      Buffer.from('{"place":"none","focusable":true,"overlay":{"width":240}}\n'),
    ],
  ]);
}
