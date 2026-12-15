import { hc, terminals, type PaneInfo } from "herdr";

type RuntimeTerminal = Record<string, unknown> & { address?: unknown };

const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

function verifiedPid(record: Record<string, unknown>, pane: PaneInfo): number | null {
  const labels = object(record.labels);
  if (
    record.address !== pane.terminal ||
    labels?.["herdr.tab"] !== pane.tab ||
    typeof labels["herdr.space"] !== "string" ||
    !labels["herdr.space"]
  )
    return null;
  const foreground = object(record.foreground);
  const pid = record.pid ?? foreground?.pid;
  return typeof pid === "number" && Number.isSafeInteger(pid) && pid > 1 ? pid : null;
}

export async function paneProcessId(pane: PaneInfo): Promise<number | null> {
  if (!pane.terminal) return null;
  try {
    const records = (terminals() ?? []) as RuntimeTerminal[];
    for (const record of records) {
      const pid = verifiedPid(record, pane);
      if (pid !== null) return pid;
    }
    const result = await hc(["get", pane.terminal]);
    if (result.code !== 0) return null;
    const parsed = object(JSON.parse(result.stdout));
    return parsed ? verifiedPid(parsed, pane) : null;
  } catch {
    return null;
  }
}
