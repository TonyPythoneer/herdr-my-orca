import { applyAgentListOrder } from "@/app/stores/agent/sidebar-order";

export type ProviderIconRecord = { iconPath?: string } | null | undefined;
export type ProviderListRecord = { name?: string; iconPath?: string };

export function orderedProviderEntries<T>(
  providers: Record<string, T> | null | undefined,
  order: readonly string[],
): [string, T][] {
  const entries = Object.entries(providers ?? {}).map(([id, record]) => ({ id, record }));
  return applyAgentListOrder(entries, order, (entry) => entry.id).map((entry): [string, T] => [
    entry.id,
    entry.record,
  ]);
}
