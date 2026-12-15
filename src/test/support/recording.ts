import type { Context } from "gpui-kit";

export type Handler = (...args: unknown[]) => unknown;
export type Renderer = (value: Recorder) => unknown;
export type Rec = {
  n: string;
  a: unknown[];
  c: unknown[][];
  fns?: Record<string, Handler[]>;
  kids?: Rec[];
};
export type RecordedNode = Rec;
export type Recorder = { __rec: Rec; __node: Rec };
export type HandlerRecord = {
  name: string;
  fn: Handler;
  idx: number;
  path: string;
  rec: Rec;
};
export type RecordedBuilder = { readonly __node: RecordedNode } & ((...args: unknown[]) => unknown);
export type ElementFactory = (...args: unknown[]) => RecordedBuilder;

export class View {}

export const asContext = (value: unknown): Context => value as Context;
export const isHandler = (value: unknown): value is Handler => typeof value === "function";
export const isRenderer = (value: unknown): value is Renderer => typeof value === "function";

const isObjectLike = (value: unknown): value is object =>
  (typeof value === "object" || typeof value === "function") && value !== null;
const isRec = (value: unknown): value is Rec =>
  typeof value === "object" && value !== null && "n" in value;
const isTreeNode = (value: unknown): value is Rec =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Rec).n === "string" &&
  Array.isArray((value as Rec).c);

function recordedNode(value: unknown): Rec | null {
  if (!isObjectLike(value)) return null;
  const rec: unknown = Reflect.get(value, "__rec") ?? Reflect.get(value, "__node");
  return isRec(rec) ? rec : null;
}

export function asRecorder(value: unknown): Rec | null {
  return recordedNode(value);
}

export function recOf(value: unknown): Rec | undefined {
  return recordedNode(value) ?? undefined;
}

export function nodeOf(value: unknown): RecordedNode {
  const rec = recordedNode(value);
  if (!rec) throw new TypeError("not a recorded element");
  return rec;
}

export function cleanse(value: unknown, keepFunctions = false): unknown {
  const rec = recordedNode(value);
  if (rec) return rec;
  if (typeof value === "function") return keepFunctions ? value : "fn";
  if (Array.isArray(value)) return value.map((item) => cleanse(item, keepFunctions));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cleanse(item, keepFunctions)]),
    );
  }
  return value;
}

type Links = { fns: Record<string, Handler[]>; kids: Rec[] };

export function node(name: string, args: unknown[], keepFunctions = false): Recorder {
  const links: Links = { fns: {}, kids: [] };
  const rec: Rec = { n: name, a: args.map((arg) => cleanse(arg, keepFunctions)), c: [] };
  Object.defineProperty(rec, "fns", { value: links.fns });
  Object.defineProperty(rec, "kids", { value: links.kids });
  const target = Object.assign(function () {}, { __rec: rec, __node: rec });
  const proxy: Recorder = new Proxy(target, {
    get(_target, key) {
      if (key === "__rec" || key === "__node") return rec;
      if (typeof key === "symbol") return undefined;
      return (...values: unknown[]) => {
        if (key === "when") return applyWhen(rec, proxy, links, values, keepFunctions);
        if (key === "hover") return applyHover(rec, proxy, values, keepFunctions);
        return applyCall({ rec, proxy, links }, key, values, keepFunctions);
      };
    },
  }) as unknown as Recorder;
  return proxy;
}

function applyWhen(
  rec: Rec,
  proxy: Recorder,
  links: Links,
  args: unknown[],
  keepFunctions: boolean,
): Recorder {
  if (args[0] && isRenderer(args[1])) {
    const result = args[1](proxy);
    if (result !== proxy) {
      rec.c.push(["when", cleanse(result, keepFunctions)]);
      const kid = recordedNode(result);
      if (kid) links.kids.push(kid);
    }
  }
  return proxy;
}

function applyHover(rec: Rec, proxy: Recorder, args: unknown[], keepFunctions: boolean): Recorder {
  const inner = node("hover", [], keepFunctions);
  if (isRenderer(args[0])) args[0](inner);
  rec.c.push(["hover", inner.__rec]);
  return proxy;
}

function applyCall(
  state: { rec: Rec; proxy: Recorder; links: Links },
  key: string,
  args: unknown[],
  keepFunctions: boolean,
): Recorder {
  const { rec, proxy, links } = state;
  rec.c.push([String(key), args.map((arg) => cleanse(arg, keepFunctions))]);
  const last = args.at(-1);
  if (key.startsWith("on_") && isHandler(last)) (links.fns[key] ??= []).push(last);
  if (key === "child") {
    const kid = recordedNode(args[0]);
    if (kid) links.kids.push(kid);
  }
  if (key === "children" && Array.isArray(args[0])) {
    for (const value of args[0]) {
      const kid = recordedNode(value);
      if (kid) links.kids.push(kid);
    }
  }
  return proxy;
}

export function element(name: string, keepFunctions = false): ElementFactory {
  const target: ElementFactory = (...args) =>
    node(name, args, keepFunctions) as unknown as RecordedBuilder;
  return new Proxy(target, {
    apply: (_target, _this, args: unknown[]) =>
      node(name, args, keepFunctions) as unknown as RecordedBuilder,
    get:
      (_target, key) =>
      (...args: unknown[]) =>
        node(`${name}.${String(key)}`, args, keepFunctions) as unknown as RecordedBuilder,
  });
}

export const factory =
  (name: string) =>
  (...args: unknown[]): Recorder =>
    node(name, args);

export const builder = (name: string) => ({
  new: (...args: unknown[]): Recorder => node(name, args),
});

export const recorder = (name: string): Recorder => element(name) as unknown as Recorder;

export function handlers(
  rec: Rec,
  path: string[] = [],
  out: HandlerRecord[] = [],
): HandlerRecord[] {
  for (const [name, fns] of Object.entries(rec.fns ?? {}))
    fns.forEach((fn, idx) => out.push({ name, fn, idx, path: path.join("/"), rec }));
  (rec.kids ?? []).forEach((kid, i) => handlers(kid, [...path, `${kid.n}${i}`], out));
  return out;
}

export function nodes(value: unknown): Rec[] {
  const found: Rec[] = [];
  const visit = (current: unknown): void => {
    if (Array.isArray(current)) current.forEach(visit);
    else if (isTreeNode(current)) {
      found.push(current);
      current.c.forEach(([, args]) => visit(args));
    } else if (current && typeof current === "object") Object.values(current).forEach(visit);
  };
  visit(value);
  return found;
}

export function walk(value: unknown, visit: (found: Rec) => void): void {
  for (const found of nodes(value)) visit(found);
}

export function byId(value: unknown, id: string): Rec | undefined {
  return nodes(value).find((item) =>
    item.c.some(([method, args]) => method === "id" && Array.isArray(args) && args[0] === id),
  );
}

export function labels(value: unknown): string[] {
  return nodes(value).flatMap((item) =>
    item.c.flatMap(([method, args]) =>
      method === "accessibility_label" && Array.isArray(args) && typeof args[0] === "string"
        ? [args[0]]
        : [],
    ),
  );
}

export function texts(value: unknown): string[] {
  return nodes(value).flatMap((item) =>
    item.c.flatMap(([method, args]) =>
      method === "child" && Array.isArray(args) && typeof args[0] === "string" ? [args[0]] : [],
    ),
  );
}

export const theme = new Proxy<Record<string, string | boolean>>(
  {},
  {
    get: (_target, key) => (key === "is_dark" ? false : `#${String(key)}`),
  },
);

export function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value ?? null));
}
