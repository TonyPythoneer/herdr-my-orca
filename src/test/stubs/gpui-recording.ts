import { agentConfigRuntime, type AgentConfigHandler } from "@/test/support/agent-config-runtime";

type RecordedNode = { n: string; a: unknown[]; c: unknown[] };
export type Builder = { __node: RecordedNode; name: string; args: unknown[] } & Record<
  string,
  (...args: unknown[]) => Builder
>;

function clean(value: unknown): unknown {
  if (value && typeof value === "object") {
    const node = (value as Partial<Builder>).__node;
    if (node) return node;
  }
  if (Array.isArray(value)) return value.map(clean);
  if (typeof value === "function") return "fn";
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clean(item)]));
  return value;
}

export function recordedElement(name: string, ...args: unknown[]): Builder {
  const node: RecordedNode = { n: name, a: args.map(clean), c: [] };
  let id: string | undefined;
  const proxy = new Proxy({ name, args } as Builder, {
    get(target, key: string | symbol) {
      if (key === "__node") return node;
      if (typeof key === "symbol") return undefined;
      if (key in target) return target[key as keyof Builder];
      return (...values: unknown[]) => {
        if (key === "when") {
          if (values[0]) {
            const result = (values[1] as (builder: Builder) => unknown)(proxy);
            if (result !== proxy) node.c.push(["when", clean(result)]);
          }
          return proxy;
        }
        if (key === "hover") {
          const inner = recordedElement("hover");
          (values[0] as (builder: Builder) => unknown)(inner);
          node.c.push(["hover", inner.__node]);
          return proxy;
        }
        if (key === "id" && typeof values[0] === "string") id = values[0];
        if (key.startsWith("on_")) {
          const handler = key === "on_mouse_down" || key === "on_mouse_up" ? values[1] : values[0];
          if (typeof handler === "function")
            agentConfigRuntime()?.handlers.push([key, handler as AgentConfigHandler[1], id]);
        }
        node.c.push([key, values.map(clean)]);
        return proxy;
      };
    },
  });
  builders.set(node, proxy);
  return proxy;
}

type RecordedCall = [string, unknown[]];

const builders = new WeakMap<RecordedNode, Builder>();

function nodeBuilder(value: unknown): Builder | undefined {
  return value && typeof value === "object" ? builders.get(value as RecordedNode) : undefined;
}

function nestedBuilders(value: unknown): Builder[] {
  const direct = nodeBuilder(value);
  if (direct) return [direct];
  if (!Array.isArray(value)) return [];
  return value.flatMap(nestedBuilders);
}

export function calls(node: Builder, method: string): unknown[][] {
  return (node.__node.c as RecordedCall[])
    .filter(([name]) => name === method)
    .map(([, args]) => (Array.isArray(args) ? args : [args]));
}

export function child(
  node: Builder,
  predicate: (child: Builder) => boolean,
  seen: Set<Builder> = new Set(),
): Builder | undefined {
  if (seen.has(node)) return undefined;
  seen.add(node);
  for (const [, args] of node.__node.c as RecordedCall[]) {
    for (const candidate of (Array.isArray(args) ? args : [args]).flatMap(nestedBuilders)) {
      if (predicate(candidate)) return candidate;
      const found = child(candidate, predicate, seen);
      if (found) return found;
    }
  }
  return undefined;
}

export function children(node: Builder): Builder[] {
  return [...calls(node, "child"), ...calls(node, "children")].flatMap(([value]) =>
    nestedBuilders(value),
  );
}

export function hovered(node: Builder): Builder | undefined {
  const [inner] = calls(node, "hover")[0] ?? [];
  return nodeBuilder(inner);
}

export function clickRecorded(
  node: Builder,
  event: unknown = {},
  cx: unknown = { notify: () => undefined },
): unknown {
  const id = calls(node, "id")[0]?.[0];
  const handlers = agentConfigRuntime()?.handlers ?? [];
  for (let i = handlers.length - 1; i >= 0; i--) {
    const [name, fn, handlerId] = handlers[i];
    if (name === "on_click" && handlerId === id) return fn(event, cx);
  }
  throw new Error(`No on_click handler for ${String(id)}`);
}

export function byId(node: Builder, id: string): Builder | undefined {
  if (calls(node, "id").some(([value]) => value === id)) return node;
  return child(node, (candidate) => calls(candidate, "id").some(([value]) => value === id));
}
