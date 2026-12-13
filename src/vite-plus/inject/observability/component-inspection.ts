import { appConfig } from "@/app/app.config";
import type { Style } from "@/app/runtime/style-properties";
import { compoundMatches, type AnyStyles } from "@/app/runtime/styles";
import {
  previewDeep,
  previewDeepFields,
  type ValuePreview,
} from "@/vite-plus/inject/observability/value-preview";

export type StyleLayer = "component" | "app.config" | "variant" | "compound" | "ui";
export type Provenance = "passed" | "default" | "app.config" | "ui";

export type StyleInspection = {
  selection: Record<string, string>;
  compounds: number[];
  variants: Record<string, string[]>;
  slots: Record<string, { value: ValuePreview; layers: Record<string, StyleLayer> }>;
};

export type FormInspection = {
  state: ValuePreview;
  errors: Record<string, string[]>;
  submitting: boolean;
};

export type ComponentInspection = {
  name: string;
  sourceId: string;
  props: ValuePreview;
  provenance: Record<string, Provenance>;
  styles?: StyleInspection;
  items?: ValuePreview;
  slots?: Record<string, string>;
  form?: FormInspection;
};

export type StyleCall = {
  styles: AnyStyles;
  selection: Readonly<Record<string, unknown>>;
  ui: Partial<Record<string, Style>> | undefined;
  resolved: Readonly<Record<string, Style>>;
};

type PropsInput = { name: string; sourceId: string; props: unknown; calls: readonly StyleCall[] };

const propsSkip: ReadonlySet<string> = new Set(["children"]);
const maxItems = 50;

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

function markLayer(
  layers: Record<string, StyleLayer>,
  style: Style | undefined,
  layer: StyleLayer,
): void {
  if (!style) return;
  for (const key of Object.keys(style)) layers[key] = layer;
  for (const key of Object.keys(style.hover ?? {})) layers[`hover.${key}`] = layer;
}

function markSlots(
  layers: Record<string, Record<string, StyleLayer>>,
  slots: Partial<Record<string, Style>> | undefined,
  layer: StyleLayer,
): void {
  for (const [slot, style] of Object.entries(slots ?? {})) {
    layers[slot] ??= {};
    markLayer(layers[slot], style, layer);
  }
}

function effectiveSelection(
  styles: AnyStyles,
  selection: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const effective: Record<string, unknown> = { ...styles.defaultVariants };
  for (const [group, chosen] of Object.entries(selection))
    if (chosen !== undefined) effective[group] = chosen;
  return effective;
}

function markVariants(
  layers: Record<string, Record<string, StyleLayer>>,
  styles: AnyStyles,
  effective: Record<string, unknown>,
): void {
  const config = appConfig.ui[styles.name];
  const groups = new Set([
    ...Object.keys(styles.variants ?? {}),
    ...Object.keys(config?.variants ?? {}),
  ]);
  for (const group of groups) {
    const chosen = effective[group];
    if (chosen === undefined) continue;
    const fromConfig = config?.variants?.[group];
    const table = (fromConfig ?? styles.variants?.[group]) as
      | Record<string, Partial<Record<string, Style>>>
      | undefined;
    markSlots(layers, table?.[String(chosen)], fromConfig ? "app.config" : "variant");
  }
}

function markCompounds(
  layers: Record<string, Record<string, StyleLayer>>,
  styles: AnyStyles,
  effective: Record<string, unknown>,
): number[] {
  const matched: number[] = [];
  const config = appConfig.ui[styles.name];
  const declared = [...(styles.compoundVariants ?? []), ...(config?.compoundVariants ?? [])];
  declared.forEach((compound, index) => {
    const { ui, ...conditions } = compound as { ui: Partial<Record<string, Style>> };
    if (!compoundMatches(conditions, effective)) return;
    matched.push(index);
    markSlots(layers, ui, "compound");
  });
  return matched;
}

export function explainStyles({ styles, selection, ui, resolved }: StyleCall): StyleInspection {
  const effective = effectiveSelection(styles, selection);
  const layers: Record<string, Record<string, StyleLayer>> = {};
  markSlots(layers, styles.slots, "component");
  markSlots(layers, appConfig.ui[styles.name]?.slots, "app.config");
  markVariants(layers, styles, effective);
  const compounds = markCompounds(layers, styles, effective);
  markSlots(layers, ui, "ui");
  return {
    selection: Object.fromEntries(Object.entries(effective).map(([k, v]) => [k, String(v)])),
    compounds,
    variants: Object.fromEntries(
      Object.entries(styles.variants ?? {}).map(([group, table]) => [group, Object.keys(table)]),
    ),
    slots: Object.fromEntries(
      Object.entries(resolved).map(([slot, style]) => [
        slot,
        { value: previewDeepFields(style, new Set()), layers: layers[slot] ?? {} },
      ]),
    ),
  };
}

function isFormLike(value: unknown): value is {
  state(): unknown;
  errors(name: string): string[];
  submitting(): boolean;
} {
  const candidate = record(value);
  return (
    candidate !== undefined &&
    typeof candidate.state === "function" &&
    typeof candidate.errors === "function" &&
    typeof candidate.submitting === "function"
  );
}

function inspectForm(form: ReturnType<typeof formOf>): FormInspection | undefined {
  if (!form) return undefined;
  const state = form.state();
  const errors: Record<string, string[]> = {};
  for (const name of [...Object.keys(record(state) ?? {}), "$form"]) {
    const found = form.errors(name);
    if (found.length > 0) errors[name] = found;
  }
  return { state: previewDeepFields(state, new Set()), errors, submitting: form.submitting() };
}

function formOf(props: Record<string, unknown>) {
  return Object.values(props).find(isFormLike);
}

function inspectItems(items: unknown): ValuePreview | undefined {
  if (!Array.isArray(items)) return undefined;
  const shown: Record<string, string> = {};
  items.slice(0, maxItems).forEach((item, index) => {
    shown[String(index)] = previewDeep(item);
  });
  if (items.length > maxItems) shown.total = String(items.length);
  return Object.freeze(shown);
}

function inspectSlots(slots: unknown): Record<string, string> | undefined {
  const table = record(slots);
  if (!table) return undefined;
  return Object.fromEntries(
    Object.entries(table).map(([name, slot]) => [
      name,
      typeof slot === "function" ? slot.name || "fn" : previewDeep(slot),
    ]),
  );
}

function provenanceOf(
  given: Record<string, unknown>,
  styles: StyleInspection | undefined,
): Record<string, Provenance> {
  const provenance: Record<string, Provenance> = {};
  for (const key of Object.keys(given))
    if (!propsSkip.has(key)) provenance[key] = key === "ui" ? "ui" : "passed";
  for (const group of Object.keys(styles?.selection ?? {}))
    if (!(group in provenance)) provenance[group] = "default";
  return provenance;
}

function optionalFields(given: Record<string, unknown>, styles: StyleInspection | undefined) {
  const items = inspectItems(given.items);
  const slots = inspectSlots(given.slots);
  const form = inspectForm(formOf(given));
  return {
    ...(styles ? { styles } : {}),
    ...(items ? { items } : {}),
    ...(slots ? { slots } : {}),
    ...(form ? { form } : {}),
  };
}

export function inspectComponent({
  name,
  sourceId,
  props,
  calls,
}: PropsInput): ComponentInspection {
  const given = record(props) ?? {};
  const styles = calls[0] ? explainStyles(calls[0]) : undefined;
  return {
    name,
    sourceId,
    props: previewDeepFields(given, propsSkip),
    provenance: provenanceOf(given, styles),
    ...optionalFields(given, styles),
  };
}
