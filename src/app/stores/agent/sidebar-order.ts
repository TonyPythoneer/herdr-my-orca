import { defineState, type SharedState } from "@/app/stores/shared-state";

export const AGENT_LIST_ORDER_KEY = "rail.order";

export type AgentListOrder = {
  unofficial: string[];
  providers: string[];
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item): item is string => typeof item === "string");
}

function parseAgentListOrder(raw: unknown): AgentListOrder | undefined {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  return {
    unofficial: isStringArray(record.unofficial) ? [...record.unofficial] : [],
    providers: isStringArray(record.providers) ? [...record.providers] : [],
  };
}

export const agentListOrderState: SharedState<AgentListOrder> = defineState(AGENT_LIST_ORDER_KEY, {
  init: () => ({ unofficial: [], providers: [] }),
  parse: parseAgentListOrder,
});

export function readAgentListOrder(): AgentListOrder {
  const order = agentListOrderState.get();
  return {
    unofficial: [...order.unofficial],
    providers: [...order.providers],
  };
}

export function persistAgentListOrder(order: AgentListOrder): void {
  agentListOrderState.set(order);
}

export function applyAgentListOrder<T>(
  list: readonly T[],
  order: readonly string[],
  keyOf: (item: T) => string,
): T[] {
  const byKey = new Map<string, T>();
  for (const item of list) byKey.set(keyOf(item), item);
  const ordered: T[] = [];
  const seen = new Set<string>();
  for (const key of order) {
    const item = byKey.get(key);
    if (item && !seen.has(key)) {
      ordered.push(item);
      seen.add(key);
    }
  }
  for (const item of list) {
    if (!seen.has(keyOf(item))) {
      ordered.push(item);
      seen.add(keyOf(item));
    }
  }
  return ordered;
}

export function moveInOrder(base: readonly string[], key: string, target: number): string[] {
  if (!base.includes(key)) return base.slice();
  const rest = base.filter((item) => item !== key);
  rest.splice(Math.max(0, Math.min(target, rest.length)), 0, key);
  return rest;
}

export function dragSlot(
  pointerY: number,
  pressOffset: number,
  rowHeight: number,
  count: number,
): number {
  const slot = Math.floor((pointerY - pressOffset + rowHeight / 2) / rowHeight);
  return Math.max(0, Math.min(count - 1, slot));
}
