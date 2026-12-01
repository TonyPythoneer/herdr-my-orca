import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import type { AppConfig } from "../../../config/definitions/app.js";
import { generateLayoutSvg, type LayoutNode, type LayoutTheme } from "../deploy/layout-svg.js";
import type { Component, Indexed, Page } from "../../../types/herdr/ui-tooling";

export type RecordedNode = { n: string; a: unknown[]; c: [string, unknown[]][] };
export type OverlayState = { geometry: boolean; events: boolean; boundaries: boolean };
export type PreviewCapture = {
  name: string;
  source: string;
  symbol: string;
  variant: string;
  tree: RecordedNode;
};

type Child = { node: RecordedNode } | { text: string };
type Box = { x: number; y: number; width: number; height: number };
type ResolvedNode = { node: RecordedNode; box: Box; children: ResolvedChild[] };
type ResolvedChild = ResolvedNode | { text: string; box: Box };
type ElementRecord = {
  key: string;
  type: string;
  source: string | null;
  symbol: string | null;
  id: string | null;
  parent: string | null;
  children: string[];
  box: Box;
  properties: Record<string, unknown>;
  role: string | null;
  label: string | null;
  tooltip: string | null;
  events: string[];
  availability: "enabled" | "disabled" | "unobserved";
  handlerTargets: string[] | null;
  transitions: string[] | null;
  limitations: string[];
};
export type PreviewEntry = {
  id: string;
  title: string;
  kind: "overview" | "page" | "component" | "mod";
  source: string | null;
  symbol: string | null;
  status: "rendered" | "layout-only" | "unsupported";
  limitation: string | null;
  variant: string | null;
  variants: Record<string, string>;
  elements: ElementRecord[];
};

const ARTIFACT_PATH = "artifacts/herdr-app-ui-preview";
const PREVIEW_WIDTH = 960;
const PREVIEW_HEIGHT = 640;
const SVG_NS = "http://www.w3.org/2000/svg";
const OVERLAY_STATES: OverlayState[] = Array.from({ length: 8 }, (_, mask) => ({
  geometry: Boolean(mask & 1),
  events: Boolean(mask & 2),
  boundaries: Boolean(mask & 4),
}));
const PROPERTY_METHODS = new Set([
  "absolute",
  "align_center",
  "bg",
  "border_1",
  "border",
  "border_color",
  "bottom",
  "checked",
  "cursor_pointer",
  "disabled",
  "flex",
  "flex_1",
  "flex_none",
  "flex_shrink",
  "font_family",
  "font_medium",
  "font_semibold",
  "gap",
  "h",
  "h_full",
  "items_center",
  "justify_center",
  "justify_end",
  "justify_start",
  "left",
  "line_height",
  "max_h",
  "max_w",
  "min_h",
  "min_w",
  "ml",
  "mr",
  "mt",
  "mb",
  "opacity",
  "overflow_hidden",
  "overflow_y_scrollbar",
  "p",
  "pb",
  "pl",
  "pr",
  "pt",
  "px",
  "py",
  "relative",
  "right",
  "rounded",
  "rounded_full",
  "size",
  "size_full",
  "text_color",
  "text_size",
  "top",
  "truncate",
  "w",
  "w_full",
]);
const EVENT_PREFIX = "on_";
const OVERLAY_NAMES: (keyof OverlayState)[] = ["geometry", "events", "boundaries"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function isRecordedNode(value: unknown): value is RecordedNode {
  if (!isRecord(value)) return false;
  return (
    typeof value.n === "string" &&
    Array.isArray(value.a) &&
    Array.isArray(value.c) &&
    value.c.every(
      (call) =>
        Array.isArray(call) &&
        typeof call[0] === "string" &&
        Array.isArray(call[1]),
    )
  );
}

const escape = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const values = (node: RecordedNode, method: string): unknown[][] =>
  node.c.filter(([name]) => name === method).map(([, args]) => args);

function collectChildren(value: unknown, into: Child[]): void {
  if (isRecordedNode(value)) {
    into.push({ node: value });
    return;
  }
  if (Array.isArray(value)) {
    for (const child of value) collectChildren(child, into);
    return;
  }
  if (typeof value === "string" || typeof value === "number") {
    into.push({ text: String(value) });
  }
}

function childrenOf(node: RecordedNode): Child[] {
  const children: Child[] = [];
  for (const method of ["child", "children", "when"]) {
    for (const call of values(node, method)) for (const value of call) collectChildren(value, children);
  }
  return children;
}

function propertyValue(node: RecordedNode, key: string): unknown {
  const call = values(node, key).at(-1);
  if (call) return call[0] ?? true;
  if (key.endsWith("_full") && values(node, key).length) return true;
  return undefined;
}

function padding(node: RecordedNode, axis: "x" | "y"): number {
  const all = propertyValue(node, "p");
  const both = propertyValue(node, axis === "x" ? "px" : "py");
  const start = propertyValue(node, axis === "x" ? "pl" : "pt");
  const end = propertyValue(node, axis === "x" ? "pr" : "pb");
  const first = numeric(start) ?? numeric(both) ?? numeric(all) ?? 0;
  const second = numeric(end) ?? numeric(both) ?? numeric(all) ?? 0;
  return first + second;
}

function numeric(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function isHorizontal(node: RecordedNode): boolean {
  return node.n === "h_flex" || node.n === "row" || node.n === "Row";
}

function explicitSize(node: RecordedNode, axis: "x" | "y", available: number): number | undefined {
  const keys = axis === "x" ? ["w", "min_w"] : ["h", "min_h"];
  for (const key of keys) {
    const value = propertyValue(node, key);
    if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value);
  }
  if (propertyValue(node, axis === "x" ? "w_full" : "h_full") === true) return available;
  if (propertyValue(node, "size_full") === true) return available;
  const size = propertyValue(node, "size");
  if (typeof size === "number" && Number.isFinite(size)) return Math.max(0, size);
  return undefined;
}

function textMetrics(text: string, fontSize: number): Box {
  return { x: 0, y: 0, width: Math.max(4, text.length * fontSize * 0.56), height: fontSize * 1.55 };
}

function resolveNode(node: RecordedNode, box: Box): ResolvedNode {
  const content = childrenOf(node);
  const horizontal = isHorizontal(node);
  const padX = padding(node, "x");
  const padY = padding(node, "y");
  const gapValue = propertyValue(node, "gap");
  const gap = typeof gapValue === "number" ? gapValue : 0;
  const inner = {
    x: box.x + padX / 2,
    y: box.y + padY / 2,
    width: Math.max(0, box.width - padX),
    height: Math.max(0, box.height - padY),
  };
  const fontValue = propertyValue(node, "text_size");
  const fontSize = typeof fontValue === "number" ? fontValue : 12;
  const availableMain = (horizontal ? inner.width : inner.height) - gap * Math.max(0, content.length - 1);
  const fixed = content.map((child) => {
    if ("text" in child) return horizontal ? textMetrics(child.text, fontSize).width : fontSize * 1.55;
    return explicitSize(child.node, horizontal ? "x" : "y", availableMain) ?? 0;
  });
  const unspecified = fixed.filter((value) => value === 0).length;
  const remaining = Math.max(0, availableMain - fixed.reduce((sum, value) => sum + value, 0));
  const fallback = unspecified ? remaining / unspecified : remaining;
  const resolved = resolveChildren({ content, fixed, fallback, fontSize, horizontal, inner, gap });
  return { node, box, children: resolved };
}

function resolveChildren({
  content,
  fixed,
  fallback,
  fontSize,
  horizontal,
  inner,
  gap,
}: {
  content: Child[];
  fixed: number[];
  fallback: number;
  fontSize: number;
  horizontal: boolean;
  inner: Box;
  gap: number;
}): ResolvedChild[] {
  let cursor = horizontal ? inner.x : inner.y;
  return content.map((child, at) => {
    const main = fixed[at] || fallback;
    let resolved: ResolvedChild;
    if ("text" in child) {
      const metrics = textMetrics(child.text, fontSize);
      resolved = {
        text: child.text,
        box: horizontal
          ? { x: cursor, y: inner.y, width: metrics.width, height: Math.min(inner.height, metrics.height) }
          : { x: inner.x, y: cursor, width: inner.width, height: metrics.height },
      };
    } else {
      const width = horizontal ? main : explicitSize(child.node, "x", inner.width) ?? inner.width;
      const height = horizontal ? explicitSize(child.node, "y", inner.height) ?? inner.height : main;
      resolved = resolveNode(child.node, {
        x: horizontal ? cursor : inner.x,
        y: horizontal ? inner.y : cursor,
        width,
        height,
      });
    }
    cursor += main + gap;
    return resolved;
  });
}

function callValues(node: RecordedNode): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [method, args] of node.c) {
    if (
      PROPERTY_METHODS.has(method) ||
      method === "role" ||
      method === "accessibility_label" ||
      method === "tooltip" ||
      method === "id"
    ) {
      result[method] = args[0] ?? true;
    }
  }
  return result;
}

function nodeId(node: RecordedNode): string | null {
  const value = propertyValue(node, "id");
  return typeof value === "string" ? value : null;
}

function eventsOf(node: RecordedNode): string[] {
  return [...new Set(node.c.map(([name]) => name).filter((name) => name.startsWith(EVENT_PREFIX)))];
}

function availabilityOf(node: RecordedNode): ElementRecord["availability"] {
  if (propertyValue(node, "disabled") === true) return "disabled";
  return eventsOf(node).length ? "enabled" : "unobserved";
}

function flattenResolved(
  root: ResolvedNode,
  source: string | null,
  symbol: string | null,
  parent: string | null = null,
  at = 0,
): ElementRecord[] {
  const id = nodeId(root.node);
  const key = id ?? `${root.node.n}-${at}`;
  const children = root.children.filter((child): child is ResolvedNode => "node" in child);
  const properties = callValues(root.node);
  const limitations = root.node.c
    .map(([name]) => name)
    .filter((name) => !PROPERTY_METHODS.has(name) && !name.startsWith(EVENT_PREFIX) && !["id", "role", "accessibility_label", "tooltip", "child", "children", "hover", "when"].includes(name))
    .map((name) => `Unsupported recorded operation: ${name}`);
  if (eventsOf(root.node).length) {
    limitations.push("Handler target and resulting state transition were not resolved from the recorded callback.");
  }
  const current: ElementRecord = {
    key,
    type: root.node.n,
    source,
    symbol,
    id,
    parent,
    children: children.map((child, index) => nodeId(child.node) ?? `${child.node.n}-${index}`),
    box: root.box,
    properties,
    role: typeof propertyValue(root.node, "role") === "string" ? String(propertyValue(root.node, "role")) : null,
    label:
      typeof propertyValue(root.node, "accessibility_label") === "string"
        ? String(propertyValue(root.node, "accessibility_label"))
        : null,
    tooltip: typeof propertyValue(root.node, "tooltip") === "string" ? String(propertyValue(root.node, "tooltip")) : null,
    events: eventsOf(root.node),
    availability: availabilityOf(root.node),
    handlerTargets: null,
    transitions: null,
    limitations: [...new Set(limitations)],
  };
  return [current, ...children.flatMap((child, index) => flattenResolved(child, source, symbol, key, index))];
}

function allResolved(root: ResolvedNode): ResolvedNode[] {
  return [root, ...root.children.flatMap((child) => ("node" in child ? allResolved(child) : []))];
}

function colorOf(value: unknown, theme: LayoutTheme, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const colors = theme.colors ?? {};
  const resolved = colors[value] ?? value;
  return /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(resolved)
    ? resolved
    : fallback;
}

function textOf(node: RecordedNode): string[] {
  return values(node, "child").flatMap((args) =>
    args.flatMap((value) => (typeof value === "string" || typeof value === "number" ? [String(value)] : [])),
  );
}

function assetOf(node: RecordedNode): string | null {
  return node.n === "svg" || node.n === "image" ? String(node.a[0] ?? "") || null : null;
}

function renderNode(node: ResolvedNode, theme: LayoutTheme): string {
  const { x, y, width, height } = node.box;
  const properties = callValues(node.node);
  const background = colorOf(properties.bg, theme, "#00000000");
  const borderColor = colorOf(properties.border_color, theme, "#687080");
  const foreground = colorOf(properties.text_color, theme, theme.foreground);
  let borderWidth = 0;
  if (properties.border_1 === true) borderWidth = 1;
  else if (typeof properties.border === "number") borderWidth = properties.border;
  let radius = 0;
  if (properties.rounded_full === true) radius = Math.min(width, height) / 2;
  else if (typeof properties.rounded === "number") radius = properties.rounded;
  const opacity = typeof properties.opacity === "number" ? properties.opacity : 1;
  const fontSize = typeof properties.text_size === "number" ? properties.text_size : 12;
  const fills = background === "#00000000" ? "" : `<rect width="${width}" height="${height}" rx="${radius}" fill="${escape(background)}"/>`;
  const border = borderWidth > 0 ? `<rect width="${width}" height="${height}" rx="${radius}" fill="none" stroke="${escape(borderColor)}" stroke-width="${borderWidth}"/>` : "";
  const text = textOf(node.node).map((value, index) => `<text x="4" y="${Math.min(height - 2, fontSize * (index + 1))}" font-size="${fontSize}" fill="${escape(foreground)}">${escape(value)}</text>`).join("");
  const asset = assetOf(node.node);
  const assetText = asset ? `<text x="2" y="${Math.max(9, height / 2)}" font-size="8" fill="#7e8794" data-asset="${escape(asset)}">asset: ${escape(asset.split("/").at(-1) ?? asset)}</text>` : "";
  const children = node.children.map((child) => {
    if ("text" in child) return `<text x="${child.box.x - x + 2}" y="${child.box.y - y + Math.min(child.box.height, 13)}" font-size="12" fill="${escape(foreground)}">${escape(child.text)}</text>`;
    return `<g transform="translate(${child.box.x - x} ${child.box.y - y})">${renderNode(child, theme)}</g>`;
  }).join("");
  return `<g data-element-type="${escape(node.node.n)}" data-element-id="${escape(nodeId(node.node) ?? "")}" opacity="${opacity}">${fills}${border}${text}${assetText}${children}</g>`;
}

function renderOverlay(root: ResolvedNode, state: OverlayState): string {
  const records = allResolved(root);
  const geometry = state.geometry
    ? `<g fill="none" stroke="#60a5fa" stroke-width="0.8" stroke-dasharray="3 2">${records.map(({ node, box }) => `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"/>`).join("")}</g><g fill="#2563eb" font-size="8">${records.map(({ node, box }) => `<text x="${box.x + 2}" y="${box.y + 9}">${escape(nodeId(node) ?? node.n)} ${box.x.toFixed(0)},${box.y.toFixed(0)} ${box.width.toFixed(0)}×${box.height.toFixed(0)}</text>`).join("")}</g>`
    : "";
  const events = state.events
    ? `<g font-size="8" fill="#7c3aed">${records.flatMap(({ node, box }) => {
        const registeredEvents = eventsOf(node);
        if (!registeredEvents.length) return [];
        const properties = callValues(node);
        const metadata = [
          ...registeredEvents,
          typeof properties.role === "string" ? properties.role : null,
          typeof properties.accessibility_label === "string" ? properties.accessibility_label : null,
          typeof properties.tooltip === "string" ? properties.tooltip : null,
          properties.disabled === true ? "disabled" : null,
        ].filter((value): value is string => value !== null);
        return metadata.map((value, index) => `<text x="${box.x + 3}" y="${box.y + 9 + index * 9}">${escape(value)}</text>`);
      }).join("")}</g>`
    : "";
  const boundaries = state.boundaries
    ? `<g fill="none" stroke="#f59e0b" stroke-width="0.7">${records.map(({ box }) => `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"/>`).join("")}</g>`
    : "";
  return `${geometry}${events}${boundaries}`;
}

export function renderRecordedTreeSvg(
  tree: RecordedNode,
  options: { title: string; theme: LayoutTheme; overlays?: OverlayState; source?: string | null; symbol?: string | null },
): { svg: string; elements: ElementRecord[] } {
  assert.ok(isRecordedNode(tree), "preview root must be a recorded native element");
  const rootBox = { x: 24, y: 44, width: PREVIEW_WIDTH - 48, height: PREVIEW_HEIGHT - 68 };
  const resolved = resolveNode(tree, rootBox);
  const elements = flattenResolved(resolved, options.source ?? null, options.symbol ?? null);
  const body = renderNode(resolved, options.theme);
  const overlay = renderOverlay(resolved, options.overlays ?? { geometry: false, events: false, boundaries: false });
  return {
    svg: `<svg xmlns="${SVG_NS}" width="${PREVIEW_WIDTH}" height="${PREVIEW_HEIGHT}" viewBox="0 0 ${PREVIEW_WIDTH} ${PREVIEW_HEIGHT}" role="img" aria-label="${escape(options.title)} preview"><rect width="100%" height="100%" fill="${escape(options.theme.background)}"/><text x="24" y="25" fill="${escape(options.theme.foreground)}" font-size="14">${escape(options.title)}</text><g transform="translate(${rootBox.x} ${rootBox.y})">${body}</g>${overlay}<text x="24" y="${PREVIEW_HEIGHT - 10}" fill="#7e8794" font-size="9">Computed preview geometry from recorded calls; native pixel fidelity is not asserted.</text></svg>\n`,
    elements,
  };
}

function overlayKey(state: OverlayState): string {
  const enabled = OVERLAY_NAMES.filter((name) => state[name]);
  return enabled.length ? enabled.join("-") : "clean";
}

function layoutTreeForPage(root: LayoutNode, page: Page): LayoutNode {
  const visit = (node: LayoutNode): LayoutNode => ({
    ...node,
    ...(node.type === "stack" && node.id === page.stack ? { active: page.node } : {}),
    ...(node.children ? { children: node.children.map(visit) } : {}),
    ...(node.floating ? { floating: node.floating.map(visit) } : {}),
  });
  return visit(root);
}

function coverageFor(component: Component, captures: PreviewCapture[]): PreviewCapture[] {
  return captures.filter((capture) => capture.source === component.file && capture.symbol === component.name);
}

function layoutEntry(input: {
  id: string;
  title: string;
  kind: "overview" | "page";
  source: string;
  svg: string;
  variant: string | null;
}): { entry: PreviewEntry; files: Map<string, string> } {
  const { id, title, kind, source, svg, variant } = input;
  const files = new Map<string, string>();
  const fileBase = `svg/${slug(id)}`;
  files.set(`${fileBase}.svg`, svg);
  const variants = { clean: `${fileBase}.svg` };
  return {
    entry: {
      id,
      title,
      kind,
      source,
      symbol: kind === "page" ? "ORCA_LAYOUT" : "generateLayoutSvg",
    status: "layout-only",
      limitation:
        kind === "page" && variant === null
          ? `No containing stack selects ${title}; this entry uses the canonical app overview and does not show its native/runtime content.`
          : "Host layout is source-derived; native-rendered component content and runtime state are not captured in this layout preview.",
      variant,
      variants,
      elements: [],
    },
    files,
  };
}

function componentEntries(
  index: Indexed,
  captures: PreviewCapture[],
  theme: LayoutTheme,
): { entries: PreviewEntry[]; files: Map<string, string> } {
  const entries: PreviewEntry[] = [];
  const files = new Map<string, string>();
  for (const component of index.components) {
    const matches = coverageFor(component, captures);
    if (matches.length === 0) {
      entries.push({
        id: component.id,
        title: component.name,
        kind: "component",
        source: component.file,
        symbol: component.name,
        status: "unsupported",
        limitation: `No deterministic GPUI recording covers ${component.name} in ${component.file}; add a source-backed fixture to render this component. No geometry or appearance was inferred from source text.`,
        variant: null,
        variants: {},
        elements: [],
      });
      continue;
    }
    for (const capture of matches) {
      const id = `${component.id}:${capture.variant}`;
      const fileBase = `svg/${slug(id)}`;
      let elements: ElementRecord[] = [];
      const variants: Record<string, string> = {};
      for (const overlays of OVERLAY_STATES) {
        const key = overlayKey(overlays);
        const rendered = renderRecordedTreeSvg(capture.tree, {
          title: `${capture.name} — ${capture.variant}`,
          theme,
          overlays,
          source: capture.source,
          symbol: capture.symbol,
        });
        elements = rendered.elements;
        const path = `${fileBase}-${key}.svg`;
        files.set(path, rendered.svg);
        variants[key] = path;
      }
      entries.push({
        id,
        title: `${capture.name} · ${capture.variant}`,
        kind: "component",
        source: capture.source,
        symbol: capture.symbol,
        status: "rendered",
        limitation: "Recorded source calls are rendered with a deterministic geometry approximation. Unrecorded runtime states, event handler targets, transitions and native pixel fidelity are not inferred.",
        variant: capture.variant,
        variants,
        elements,
      });
    }
  }
  return { entries, files };
}

function modEntries(index: Indexed): PreviewEntry[] {
  return Object.values(index.mods).map((mod) => ({
    id: `mod:${mod.name}`,
    title: mod.name,
    kind: "mod",
    source: mod.files[0] ?? null,
    symbol: null,
    status: "unsupported",
    limitation: `No deterministic fixture covers host/runtime assembly for ${mod.name}; add a source-backed host fixture before rendering this mod.`,
    variant: null,
    variants: {},
    elements: [],
  }));
}

function htmlFor(entries: PreviewEntry[]): string {
  const cards = entries.map((entry) => {
    const variants = JSON.stringify(entry.variants).replaceAll("'", "&#39;");
    const image = entry.variants.clean ?? Object.values(entry.variants)[0];
    const preview = image
      ? `<img loading="lazy" alt="${escape(entry.title)} preview" src="${escape(image)}" data-variants='${variants}'>`
      : `<p class="limitation">${escape(entry.limitation ?? "No preview available")}</p>`;
    const source = entry.source ? `<code>${escape(entry.source)}${entry.symbol ? ` :: ${escape(entry.symbol)}` : ""}</code>` : "";
    return `<article data-entry-id="${escape(entry.id)}" data-kind="${entry.kind}" data-status="${entry.status}"><h2>${escape(entry.title)}</h2><p class="status">${entry.status}${entry.variant ? ` · ${escape(entry.variant)}` : ""}</p>${source}${preview}<p class="limitation">${escape(entry.limitation ?? "")}</p></article>`;
  }).join("\n");
  const script = `const names=["geometry","events","boundaries"];function update(){const state=names.filter((name)=>document.querySelector("#"+name).checked);const key=state.length?state.join("-"):"clean";for(const image of document.querySelectorAll("img[data-variants]")){const variants=JSON.parse(image.dataset.variants);image.src=variants[key]||variants.clean||Object.values(variants)[0]||""}}for(const name of names)document.querySelector("#"+name).addEventListener("change",update);`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>HERDR App UI Preview</title><style>body{font:14px system-ui;background:#16181d;color:#eee;margin:0}header{position:sticky;top:0;background:#20232a;padding:16px 24px;z-index:1}main{padding:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px}article{background:#22262e;border:1px solid #414752;border-radius:8px;padding:16px;min-width:0}h1,h2{margin:0 0 8px}code{display:block;white-space:normal;color:#b6c4d6;margin:8px 0}.status{color:#93c5fd}.limitation{color:#bdc2cb;font-size:12px}img{display:block;width:100%;height:auto;background:#111;border:1px solid #414752;margin:12px 0}label{margin-right:20px}</style><header><h1>HERDR App UI Preview</h1><p>Offline source-derived catalog. Layout and component geometry are previews, not native pixel-fidelity evidence.</p>${OVERLAY_NAMES.map((name) => `<label><input id="${name}" type="checkbox">${name}</label>`).join("")}</header><main>${cards}</main><script>${script}</script></html>\n`;
}

export function buildPreviewArtifacts(input: {
  root: string;
  index: Indexed;
  layout: LayoutNode;
  theme: LayoutTheme;
  appConfig: AppConfig;
  captures: PreviewCapture[];
}): { entries: PreviewEntry[]; files: Map<string, string> } {
  const files = new Map<string, string>();
  const entries: PreviewEntry[] = [];
  const overview = layoutEntry({
    id: `layout:${input.appConfig.app_prefix}:overview`,
    title: `${input.appConfig.app_name} application overview`,
    kind: "overview",
    source: "src/config/layouts/orca.ts",
    svg: generateLayoutSvg(input.layout, input.theme, input.appConfig.app_name).toString("utf8"),
    variant: null,
  });
  entries.push(overview.entry);
  for (const [path, content] of overview.files) files.set(path, content);
  for (const page of input.index.pages) {
    const pageLayout = layoutTreeForPage(input.layout, page);
    const entry = layoutEntry({
      id: `layout:${input.appConfig.app_prefix}:${page.node}`,
      title: page.node.replaceAll("-", " "),
      kind: "page",
      source: "src/config/layouts/orca.ts",
      svg: generateLayoutSvg(pageLayout, input.theme, input.appConfig.app_name).toString("utf8"),
      variant: page.stack ? page.node : null,
    });
    entries.push(entry.entry);
    for (const [path, content] of entry.files) files.set(path, content);
  }
  const components = componentEntries(input.index, input.captures, input.theme);
  entries.push(...components.entries, ...modEntries(input.index));
  for (const [path, content] of components.files) files.set(path, content);
  const manifest = {
    name: "HERDR App UI Preview",
    schemaVersion: 1,
    app: input.appConfig,
    generatedFrom: "current source and recorded test fixtures",
    entries,
    limitations: [
      "Native pixel geometry, raster fidelity and live interaction were not tested.",
      "Only source components with deterministic recorded fixtures are rendered; all other discovered components and mods remain listed with an explicit limitation.",
      "Events are recorded by kind. Handler targets and state transitions are omitted unless a fixture directly exercises them.",
    ],
  };
  files.set("manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
  files.set("index.html", htmlFor(entries));
  return { entries, files };
}

export function writePreviewArtifacts(outputDir: string, files: Map<string, string>): void {
  const output = resolve(outputDir);
  assert.ok(output.endsWith(`${sep}${ARTIFACT_PATH}`), `preview output must be ${ARTIFACT_PATH}`);
  if (existsSync(output)) {
    assert.ok(!lstatSync(output).isSymbolicLink(), "preview output directory must not be a symlink");
    rmSync(output, { recursive: true, force: true });
  }
  mkdirSync(output, { recursive: true });
  for (const [path, content] of files) {
    const target = resolve(output, path);
    assert.ok(target.startsWith(`${output}${sep}`), `preview path escapes output directory: ${path}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

export function sourceComponentForCapture(index: Indexed, capture: PreviewCapture): Component | undefined {
  return index.components.find(
    (item) => item.file === capture.source && item.name === capture.symbol,
  );
}

export function relativeArtifactPath(root: string, path: string): string {
  return relative(root, path).split(sep).join("/");
}
