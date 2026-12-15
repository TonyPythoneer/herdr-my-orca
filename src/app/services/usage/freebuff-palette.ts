import { appHome, exec, readTextFile, writeTextFile } from "herdr";
import { detectFreebuff } from "@/app/apis/agents/freebuff";
import { cachedAgentBar } from "@/app/stores/agent/agent-bar-cache";
import { readAgentSwitchState } from "@/app/stores/agent/switches";
import { FREEBUFF__APP_ID, FREEBUFF__PALETTE_ENTRIES } from "@/settings/definitions/freebuff";
import { MOD__CORE_ID } from "@/settings/definitions/mod-ids";

type PaletteEntry = { command?: unknown };

export function freebuffShown(installed: boolean | undefined, disabled: ReadonlySet<string>) {
  return installed === true && !disabled.has(FREEBUFF__APP_ID);
}

export function paletteWithFreebuff(palette: readonly PaletteEntry[], shown: boolean) {
  const freebuffCommands = new Set<unknown>(FREEBUFF__PALETTE_ENTRIES.map((e) => e.command));
  const others = palette.filter((entry) => !freebuffCommands.has(entry.command));
  return shown ? [...FREEBUFF__PALETTE_ENTRIES, ...others] : others;
}

export async function resolveFreebuffShown(): Promise<boolean> {
  const { disabled } = await readAgentSwitchState(true);
  const installed = cachedAgentBar(null)?.freebuff ?? (await detectFreebuff(exec));
  return freebuffShown(installed, disabled);
}

export async function syncFreebuffPalette(): Promise<void> {
  const path = `${appHome()}/mods/${MOD__CORE_ID}/mod.json`;
  const text = await readTextFile(path).catch(() => null);
  if (!text) return;
  const manifest = JSON.parse(text) as { palette?: PaletteEntry[] };
  const palette = paletteWithFreebuff(manifest.palette ?? [], await resolveFreebuffShown());
  if (JSON.stringify(palette) === JSON.stringify(manifest.palette ?? [])) return;
  await writeTextFile(path, `${JSON.stringify({ ...manifest, palette })}\n`, text);
}
