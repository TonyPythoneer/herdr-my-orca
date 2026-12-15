import type { Context } from "gpui-kit";
import { notify } from "herdr";
import { copyText, readClipboardText } from "@/app/apis/system/clipboard";
import { importFreebuffText, readUsageCache } from "@/app/apis/system/usage-stats-scan";
import { parseFreebuffUsage } from "@/app/models/usage-stats-freebuff";
import { publishUsageStatsFreebuff } from "@/app/stores/usage/usage-stats-state";
import { USAGE_STATS__FREEBUFF_USAGE_URL } from "@/settings/definitions/usage-stats-storage";
import { USAGE_STATS__FREEBUFF_SNIPPET } from "@/settings/definitions/usage-stats-freebuff-snippet";

type FreebuffContext = Partial<
  Pick<Context, "read_from_clipboard" | "write_to_clipboard" | "open_url">
>;

export function freebuffClipboardText(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || parseFreebuffUsage(text).length === 0) return null;
  return text;
}

export function goToFreebuff(cx?: FreebuffContext): void {
  copyText(USAGE_STATS__FREEBUFF_SNIPPET, cx);
  try {
    cx?.open_url?.(USAGE_STATS__FREEBUFF_USAGE_URL);
  } catch {}
  notify({
    title: "Freebuff export script copied",
    body: "Open the usage page, paste the script in the console, then run Import Freebuff Stats from Clipboard.",
    level: "success",
  });
}

export async function importFreebuffFromClipboard(cx?: FreebuffContext): Promise<void> {
  const text = freebuffClipboardText(await readClipboardText(cx).catch(() => null));
  if (!text) {
    notify({
      title: "No Freebuff usage in clipboard",
      body: "Run Go to Freebuff, paste the script in the usage page console, then try again.",
      level: "warning",
    });
    return;
  }
  const rows = parseFreebuffUsage(text).length;
  try {
    const stored = await readUsageCache();
    const imported = await importFreebuffText(stored, text);
    if (imported !== stored)
      publishUsageStatsFreebuff(imported.freebuffText ?? JSON.stringify(imported.freebuff));
  } catch {
    notify({
      title: "Freebuff import failed",
      body: "The clipboard data was not saved. Check that the app home folder is writable, then try again.",
      level: "warning",
    });
    return;
  }
  notify({
    title: "Freebuff usage imported",
    body: `${rows} day${rows === 1 ? "" : "s"} of Freebuff tokens are now in Stats.`,
    level: "success",
  });
}
