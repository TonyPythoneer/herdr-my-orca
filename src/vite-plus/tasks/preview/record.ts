import { fileURLToPath } from "node:url";

export type StyleCall = [string, unknown[]];

export type RecordedEvent = {
  name: string;
  detail: unknown[];
  target: string;
  handler: (...args: unknown[]) => unknown;
  replay?: "executed" | "failed";
  observed?: string[];
};

export type SourceOwner = { file: string; symbol: string; chain: string[] };

export type RecordedNode = {
  kind: string;
  args: unknown[];
  styles: StyleCall[];
  states: Record<string, StyleCall[]>;
  children: RecordedNode[];
  events: RecordedEvent[];
  text?: string;
  id?: string;
  label?: string;
  role?: string;
  tooltip?: string;
  owner: SourceOwner | null;
};

const NODE = Symbol("preview-node");
const ENTITY = Symbol("preview-entity");
const SOURCE_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const PREVIEW_ROOT = fileURLToPath(new URL("./", import.meta.url));
const STATE_CALLS = new Set(["hover", "active", "focus", "group_hover", "focus_visible"]);
const CHILD_CALLS = new Set(["child", "children", "trigger", "prefix", "suffix"]);
const TEXT_CALLS = new Set(["label", "title", "placeholder"]);

export type EntityRenderer = (entity: unknown) => unknown;
let renderEntity: EntityRenderer = () => null;

export function setEntityRenderer(render: EntityRenderer): void {
  renderEntity = render;
}

export function entityMarker(instance: object): object {
  return { [ENTITY]: instance };
}

function sourceOwner(): SourceOwner | null {
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = 60;
  const frames = (new Error().stack ?? "").split("\n").slice(1);
  Error.stackTraceLimit = limit;
  const chain: { file: string; symbol: string }[] = [];
  for (const frame of frames) {
    const match = frame.match(/at (?:async )?(?:(.+?) \()?(?:file:\/\/)?(\/[^)]+?):\d+:\d+\)?$/);
    if (!match) continue;
    const [, rawSymbol, url] = match;
    if (!url.startsWith(SOURCE_ROOT) || url.startsWith(PREVIEW_ROOT) || url.includes("/src/test/"))
      continue;
    const symbol = (rawSymbol ?? "")
      .replace(/^(?:Object|Array|Proxy|Function)\./, "")
      .replace(/^new /, "");
    if (
      !symbol ||
      symbol.startsWith("<") ||
      /^(?:map|forEach|filter|flatMap|apply|call)$/.test(symbol)
    )
      continue;
    chain.push({ file: url.slice(SOURCE_ROOT.length).replace(/^\.\.\//, ""), symbol });
  }
  if (!chain.length) return null;
  const names = chain.map((item) => item.symbol).reverse();
  return {
    file: `src/${chain[0].file.replace(/^src\//, "")}`,
    symbol: chain[0].symbol,
    chain: names.filter((name, i) => names.indexOf(name) === i),
  };
}

export function cleanValue(value: unknown, depth = 0): unknown {
  if (value === undefined) return null;
  if (typeof value === "function") return "fn";
  if (value === null || typeof value !== "object") return value;
  if ((value as Record<symbol, unknown>)[NODE])
    return `<${(value as Record<symbol, RecordedNode>)[NODE].kind}>`;
  if (depth > 3) return "…";
  if (Array.isArray(value)) return value.slice(0, 12).map((item) => cleanValue(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 16)
      .map(([key, item]) => [key, cleanValue(item, depth + 1)]),
  );
}

export function eventTarget(handler: (...args: unknown[]) => unknown): string {
  const source = handler.toString().replace(/\s+/g, " ").trim();
  const arrow = source.match(/^(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>\s*([\s\S]*)$/);
  const body = (arrow ? arrow[1] : source.replace(/^[^{]*\{/, "{")).trim();
  const statements = body
    .replace(/^\{\s*|\s*\}$/g, "")
    .split(/;\s*/)
    .map((part) => part.trim())
    .filter((part) => part && !/^(?:cx|e|_e|event|eventCx)\.stop_propagation\(\)$/.test(part));
  const text = statements.slice(0, 2).join("; ") || body;
  return text.length > 72 ? `${text.slice(0, 71)}…` : text;
}

function newNode(kind: string, args: unknown[]): RecordedNode {
  return {
    kind,
    args: args.map((arg) => cleanValue(arg)),
    styles: [],
    states: {},
    children: [],
    events: [],
    owner: sourceOwner(),
  };
}

export function nodeOf(value: unknown): RecordedNode | null {
  if (value && (typeof value === "object" || typeof value === "function"))
    return (value as Record<symbol, RecordedNode>)[NODE] ?? null;
  return null;
}

export function toNode(value: unknown): RecordedNode[] {
  if (value === null || value === undefined || value === false || value === true) return [];
  if (Array.isArray(value)) return value.flatMap(toNode);
  if (typeof value === "string" || typeof value === "number")
    return [{ ...newNode("text", []), text: String(value), owner: null }];
  const node = nodeOf(value);
  if (node) return [node];
  if (typeof value === "object" && ENTITY in value)
    return toNode(renderEntity((value as Record<symbol, unknown>)[ENTITY]));
  return [];
}

function styleCollector(): { proxy: unknown; styles: StyleCall[] } {
  const styles: StyleCall[] = [];
  const proxy: unknown = new Proxy(function () {}, {
    get(_target, key) {
      if (typeof key === "symbol" || key === "then") return undefined;
      return (...values: unknown[]) => {
        styles.push([key, values.map((value) => cleanValue(value))]);
        return proxy;
      };
    },
  });
  return { proxy, styles };
}

function applyWhen(proxy: unknown, values: unknown[]): void {
  if (values[0]) (values[1] as (el: unknown) => unknown)?.(proxy);
  else if (typeof values[2] === "function") (values[2] as (el: unknown) => unknown)(proxy);
}

function applyConditional(proxy: unknown, key: string, values: unknown[]): boolean {
  if (key === "when") {
    applyWhen(proxy, values);
    return true;
  }
  if (key === "when_some") {
    if (values[0] !== null && values[0] !== undefined)
      (values[1] as (el: unknown, v: unknown) => unknown)?.(proxy, values[0]);
    return true;
  }
  if (key === "when_none") {
    if (values[0] === null || values[0] === undefined)
      (values[1] as (el: unknown) => unknown)?.(proxy);
    return true;
  }
  return false;
}

function applyStateCall(node: RecordedNode, key: string, values: unknown[]): void {
  const handler = values.find((value) => typeof value === "function") as
    | ((el: unknown) => unknown)
    | undefined;
  const collector = styleCollector();
  handler?.(collector.proxy);
  node.states[key] = collector.styles;
}

function recordEvent(node: RecordedNode, key: string, values: unknown[]): void {
  const handler = [...values].reverse().find((value) => typeof value === "function") as
    | ((...args: unknown[]) => unknown)
    | undefined;
  if (handler)
    node.events.push({
      name: key === "on" ? `on(${String(values[0])})` : key,
      detail: values
        .filter((value) => typeof value !== "function")
        .map((value) => cleanValue(value)),
      target: eventTarget(handler),
      handler,
    });
}

function applyProperty(node: RecordedNode, key: string, values: unknown[]): void {
  if (key === "id" && typeof values[0] === "string") node.id = values[0];
  else if (key === "accessibility_label" && typeof values[0] === "string") node.label = values[0];
  else if (key === "role") node.role = String(values[0]);
  else if (key === "tooltip" && typeof values[0] === "string") node.tooltip = values[0];
  else if (key === "placeholder" && typeof values[0] === "string") node.text = values[0];
  else if (TEXT_CALLS.has(key) && typeof values[0] === "string")
    node.children.push(...toNode(values[0]));
}

function applyCall(node: RecordedNode, proxy: unknown, key: string, values: unknown[]): unknown {
  if (key === "map") return (values[0] as (el: unknown) => unknown)(proxy);
  if (applyConditional(proxy, key, values)) return proxy;
  if (STATE_CALLS.has(key)) {
    applyStateCall(node, key, values);
    return proxy;
  }
  if (CHILD_CALLS.has(key)) {
    node.children.push(...values.flatMap(toNode));
    return proxy;
  }
  if (key === "on" || key.startsWith("on_")) {
    recordEvent(node, key, values);
    return proxy;
  }
  applyProperty(node, key, values);
  node.styles.push([key, values.map((value) => cleanValue(value))]);
  return proxy;
}

export function element(kind: string, args: unknown[]): unknown {
  const node = newNode(kind, args);
  if (kind.endsWith(".new") && typeof args[0] === "string") node.id = args[0];
  const proxy: unknown = new Proxy(function () {}, {
    get(_target, key) {
      if (key === NODE) return node;
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return undefined;
      if (key === "toString" || key === "valueOf") return () => `<${kind}>`;
      return (...values: unknown[]) => applyCall(node, proxy, key, values);
    },
    apply(_target, _this, values) {
      return applyCall(node, proxy, "call", values);
    },
  });
  return proxy;
}

class PreviewInputState {
  private current: string;
  constructor(value = "") {
    this.current = value;
  }
  static new(options: { value?: string } = {}): PreviewInputState {
    return new Proxy(new PreviewInputState(options.value ?? ""), {
      get: (target, key) => {
        if (key in target) return target[key as keyof PreviewInputState];
        return typeof key === "string" ? () => undefined : undefined;
      },
    });
  }
  value(): string {
    return this.current;
  }
  set_value(next: string): void {
    this.current = next;
  }
  on(): boolean {
    return true;
  }
  focus(): void {}
  is_focused(): boolean {
    return false;
  }
  set_soft_wrap(): void {}
  set_placeholder(): void {}
  set_masked(): void {}
  select_all(): void {}
}

const inert: unknown = new Proxy(function () {}, {
  get: (_target, key) => (typeof key === "symbol" || key === "then" ? undefined : () => inert),
  apply: () => inert,
  construct: () => inert as object,
});

const STATEFUL: Record<string, unknown> = {
  InputState: PreviewInputState,
  TextareaState: PreviewInputState,
  ScrollHandle: class PreviewScrollHandle {
    static new(): PreviewScrollHandle {
      return new PreviewScrollHandle();
    }
    scroll_to_item(): void {}
    scroll_to_bottom(): void {}
    offset(): { x: number; y: number } {
      return { x: 0, y: 0 };
    }
    set_offset(): void {}
    bounds(): null {
      return null;
    }
  },
  VirtualListScrollHandle: class PreviewVirtualListScrollHandle {
    static new(): PreviewVirtualListScrollHandle {
      return new PreviewVirtualListScrollHandle();
    }
    scroll_to_item(): void {}
  },
};

export function gpuiExport(name: string): unknown {
  if (name in STATEFUL) return STATEFUL[name];
  return new Proxy(function () {}, {
    get(_target, key) {
      if (typeof key === "symbol" || key === "then") return undefined;
      return (...args: unknown[]) => element(`${name}.${String(key)}`, args);
    },
    apply: (_target, _this, args) => element(name, args),
    construct: () => inert as object,
  });
}
