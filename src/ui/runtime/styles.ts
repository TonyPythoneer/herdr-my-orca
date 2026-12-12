import { appConfig } from "@/ui/app.config";
import { STYLE_PROPERTIES, type Style } from "@/ui/runtime/style-properties";
import type { NativeElement } from "gpui-kit";

export type CompoundVariant<S extends string, V extends Record<string, Record<string, unknown>>> = {
  [K in keyof V]?: (keyof V[K] & string) | (keyof V[K] & string)[];
} & { ui: Partial<Record<S, Style>> };

export type Styles<S extends string, V extends Record<string, Record<string, unknown>>> = {
  readonly name: string;
  readonly slots: Readonly<Record<S, Style>>;
  readonly variants?: {
    [K in keyof V]: Record<keyof V[K] & string, Partial<Record<S, Style>>>;
  };
  readonly compoundVariants?: readonly CompoundVariant<S, V>[];
  readonly defaultVariants?: { [K in keyof V]?: keyof V[K] & string };
};

export type Selection<V extends Record<string, Record<string, unknown>>> = {
  [K in keyof V]?: keyof V[K] & string;
};

export function defineStyles<S extends string, V extends Record<string, Record<string, unknown>>>(
  name: string,
  config: {
    slots: Record<S, Style>;
    variants?: {
      [K in keyof V]: Record<keyof V[K] & string, Partial<Record<S, Style>>>;
    };
    compoundVariants?: readonly CompoundVariant<S, V>[];
    defaultVariants?: { [K in keyof V]?: keyof V[K] & string };
  },
): Styles<S, V> {
  return { name, ...config };
}

function mergeStyle(base: Style | undefined, next: Style | undefined): Style | undefined {
  if (!next) return base;
  if (!base) return next;
  const merged: Record<string, unknown> = { ...base, ...next };
  if (base.hover || next.hover) merged.hover = mergeStyle(base.hover, next.hover);
  return merged as Style;
}

function mergeSlots(target: Record<string, Style>, source: Record<string, Style>): void {
  for (const [slot, style] of Object.entries(source))
    target[slot] = mergeStyle(target[slot], style) ?? {};
}

function mergeVariantGroups<S extends string, V extends Record<string, Record<string, unknown>>>(
  resolved: Record<S, Style>,
  styles: Styles<S, V>,
  config: (typeof appConfig.ui)[string] | undefined,
  effective: Record<string, unknown>,
): void {
  const groups = new Set([
    ...Object.keys(styles.variants ?? {}),
    ...Object.keys(config?.variants ?? {}),
  ]);
  for (const group of groups) {
    const chosen = effective[group];
    if (chosen === undefined) continue;
    const table = (config?.variants?.[group] ?? styles.variants?.[group]) as
      | Record<string, Partial<Record<string, Style>>>
      | undefined;
    const slotStyles = table?.[String(chosen)];
    if (slotStyles) mergeSlots(resolved, slotStyles as Record<string, Style>);
  }
}

export function compoundMatches(
  compound: Record<string, unknown>,
  effective: Record<string, unknown>,
): boolean {
  return Object.entries(compound).every(([key, wanted]) => {
    const actual = effective[key];
    return Array.isArray(wanted) ? wanted.includes(actual) : wanted === actual;
  });
}

function mergeCompounds<S extends string, V extends Record<string, Record<string, unknown>>>(
  resolved: Record<S, Style>,
  styles: Styles<S, V>,
  config: (typeof appConfig.ui)[string] | undefined,
  effective: Record<string, unknown>,
): void {
  const compounds = [
    ...(styles.compoundVariants ?? []),
    ...((config?.compoundVariants ?? []) as readonly CompoundVariant<S, V>[]),
  ];
  for (const compound of compounds) {
    const { ui, ...conditions } = compound;
    if (compoundMatches(conditions, effective)) mergeSlots(resolved, ui as Record<string, Style>);
  }
}

function mergeUiOverride<S extends string>(
  resolved: Record<S, Style>,
  ui: Partial<Record<S, Style>>,
): void {
  for (const [slot, style] of Object.entries(ui)) {
    if (!style) continue;
    resolved[slot as S] = mergeStyle(resolved[slot as S], style) ?? {};
  }
}

function buildResolved<S extends string, V extends Record<string, Record<string, unknown>>>(
  styles: Styles<S, V>,
  selection: Selection<V>,
  ui: Partial<Record<S, Style>> | undefined,
): Record<S, Style> {
  const resolved = { ...styles.slots } as Record<S, Style>;
  const config = appConfig.ui[styles.name];
  if (config?.slots) mergeSlots(resolved, config.slots);
  const effective = { ...styles.defaultVariants, ...selection } as Record<string, unknown>;
  mergeVariantGroups(resolved, styles, config, effective);
  mergeCompounds(resolved, styles, config, effective);
  if (ui) mergeUiOverride(resolved, ui);
  return resolved;
}

const resolvedCache = new WeakMap<object, Map<string, Record<string, Style>>>();

export type AnyStyles = Styles<string, Record<string, Record<string, unknown>>>;

export type StyleObserver = (
  styles: AnyStyles,
  selection: Readonly<Record<string, unknown>>,
  ui: Partial<Record<string, Style>> | undefined,
  resolved: Readonly<Record<string, Style>>,
) => void;

let styleObserver: StyleObserver | undefined;

export function setStyleObserver(observer: StyleObserver | undefined): void {
  styleObserver = observer;
}

export function resolveStyles<S extends string, V extends Record<string, Record<string, unknown>>>(
  styles: Styles<S, V>,
  selection: Selection<V>,
  ui?: Partial<Record<S, Style>>,
): Readonly<Record<S, Style>> {
  const resolved = resolveUnobserved(styles, selection, ui);
  styleObserver?.(
    styles as unknown as AnyStyles,
    selection,
    ui as Partial<Record<string, Style>> | undefined,
    resolved,
  );
  return resolved;
}

function resolveUnobserved<S extends string, V extends Record<string, Record<string, unknown>>>(
  styles: Styles<S, V>,
  selection: Selection<V>,
  ui?: Partial<Record<S, Style>>,
): Readonly<Record<S, Style>> {
  if (ui) return buildResolved(styles, selection, ui);
  const key = Object.keys(selection)
    .sort()
    .map((name) => `${name}=${String(selection[name as keyof Selection<V>])}`)
    .join("&");
  let cache = resolvedCache.get(styles);
  if (!cache) {
    cache = new Map();
    resolvedCache.set(styles, cache);
  }
  const hit = cache.get(key);
  if (hit) return hit as Record<S, Style>;
  const built = buildResolved(styles, selection, undefined);
  cache.set(key, built as Record<string, Style>);
  return built;
}

export function applyStyle<T extends NativeElement>(
  el: T,
  style: Style,
  theme: Readonly<Record<string, string>>,
): T {
  let node: NativeElement = el;
  for (const property of STYLE_PROPERTIES) {
    const value = style[property.name];
    if (value === undefined) continue;
    for (const [method, args] of property.lower(value as never, theme)) {
      if (method === "hover") {
        const hover = node as unknown as {
          hover: (handler: (inner: NativeElement) => NativeElement) => NativeElement;
        };
        node = hover.hover((inner) => applyStyle(inner, args[0] as Style, theme));
        continue;
      }
      const callable = (node as unknown as Record<string, unknown>)[method];
      if (typeof callable !== "function")
        throw new Error(`applyStyle: ${String(property.name)} requires method ${method}`);
      node = (callable as (...values: unknown[]) => NativeElement).call(node, ...args);
    }
  }
  return node as T;
}

export function dynamic(style: Style): Style {
  return style;
}
