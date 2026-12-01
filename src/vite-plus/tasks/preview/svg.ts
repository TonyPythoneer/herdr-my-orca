import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { textWidth, type Box, type Laid } from "./layout.js";
import type { RecordedEvent } from "./record.js";

export type ComponentInfo = {
  key: string;
  parent: string | null;
  symbol: string;
  file: string | null;
  chain: string[];
  kind: string;
  id: string | null;
  label: string | null;
  box: Box;
  declared: string[];
  events: { name: string; detail: unknown[]; target: string; observed: string[] }[];
  children: string[];
};

export type RenderedEntry = {
  svg: string;
  components: ComponentInfo[];
  width: number;
  height: number;
};

const NAME_COLOR = "#60a5fa";
const SIZE_COLOR = "#facc15";
const EVENT_COLOR = "#34d399";
const DECLARED =
  /^(?:w|h|size|min_w|max_w|min_h|max_h|p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap_x|gap_y|rounded|border(?:_[trblxy])?(?:_\d)?|top|left|right|bottom)$/;
const SHORT: Record<string, string> = { rounded: "r", border: "b", size: "size" };

const escapeXml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
const fixed = (value: number) => Number(value.toFixed(1));

function paint(value: unknown): string | null {
  if (typeof value === "string" && value) return value;
  if (value && typeof value === "object") {
    const { r, g, b, a } = value as Record<string, number>;
    if ([r, g, b].every((part) => typeof part === "number")) {
      const scale = Math.max(r, g, b) <= 1 ? 255 : 1;
      return `rgba(${Math.round(r * scale)},${Math.round(g * scale)},${Math.round(b * scale)},${a ?? 1})`;
    }
  }
  return null;
}

type Asset = { viewBox: string; body: string } | { png: string };

class AssetLibrary {
  private files = new Map<string, string>();
  private cache = new Map<string, Asset | null>();

  constructor(root: string) {
    for (const name of readdirSync(join(root, "src/assets")))
      if (/\.(?:svg|png)$/.test(name)) this.files.set(name, join(root, "src/assets", name));
  }

  icon(path: unknown): Asset | null {
    if (typeof path !== "string") return null;
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (this.cache.has(name)) return this.cache.get(name) ?? null;
    const file = this.files.get(name);
    let parsed: Asset | null = null;
    if (file?.endsWith(".png"))
      parsed = { png: `data:image/png;base64,${readFileSync(file).toString("base64")}` };
    else if (file) {
      const source = readFileSync(file, "utf8");
      const open = source.match(/<svg\b[^>]*>/);
      const viewBox = open?.[0].match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 24 24";
      const attrs =
        open?.[0]
          .match(/\s(fill|stroke|stroke-width|stroke-linecap|stroke-linejoin)="[^"]*"/g)
          ?.join("") ?? "";
      const body = source
        .slice((open?.index ?? 0) + (open?.[0].length ?? 0))
        .replace(/<\/svg>\s*$/, "");
      parsed = { viewBox, body: `<g${attrs}>${body}</g>` };
    }
    this.cache.set(name, parsed);
    return parsed;
  }
}

function declaredValues(laid: Laid): string[] {
  const values: string[] = [];
  for (const [key, args] of laid.node.styles) {
    if (!DECLARED.test(key)) continue;
    const numeric = typeof args[0] === "number" ? args[0] : undefined;
    if (key.startsWith("border")) {
      const side = key.match(/^border_([trblxy])/)?.[1] ?? "";
      values.push(`b${side} ${numeric ?? (Number(key.match(/_(\d)$/)?.[1]) || 1)}`);
    } else if (numeric !== undefined) values.push(`${SHORT[key] ?? key} ${numeric}`);
  }
  return [...new Set(values)];
}

function wrapLines(text: string, size: number, width: number, truncate: boolean): string[] {
  if (textWidth(text, size) <= width || width <= 0) return [text];
  if (truncate) {
    let cut = text;
    while (cut.length > 1 && textWidth(`${cut}…`, size) > width) cut = cut.slice(0, -1);
    return [`${cut}…`];
  }
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/(\s+)/)) {
    if (line && textWidth(line + word, size) > width) {
      lines.push(line.trimEnd());
      line = word.trimStart();
    } else line += word;
  }
  if (line) lines.push(line);
  return lines;
}

export class SvgRenderer {
  private readonly assets: AssetLibrary;
  private parts: string[] = [];
  private annotations: string[] = [];
  private components: ComponentInfo[] = [];
  private clipCount = 0;
  private nextKey = 0;
  private labelled = new Set<string>();

  constructor(root: string) {
    this.assets = new AssetLibrary(root);
  }

  render(frame: Laid, background: string): RenderedEntry {
    this.parts = [];
    this.annotations = [];
    this.components = [];
    this.clipCount = 0;
    this.nextKey = 0;
    this.labelled = new Set();
    const width = Math.ceil(frame.box.x + frame.box.w);
    const height = Math.ceil(frame.box.y + frame.box.h);
    this.draw(frame, [], null);
    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Inter, -apple-system, 'SF Pro Text', 'Segoe UI', sans-serif">`,
      `<style>.ann{display:none}.ann text{font-family:'JetBrains Mono',Menlo,monospace}</style>`,
      `<rect width="${width}" height="${height}" fill="${background}"/>`,
      `<g class="design">${this.parts.join("")}</g>`,
      `<g class="annotations">${this.annotations.join("")}</g>`,
      `</svg>`,
    ].join("\n");
    return { svg, components: this.components, width, height };
  }

  private draw(laid: Laid, path: string[], parentSymbol: string | null): void {
    const { node, style, box } = laid;
    const key = `n${this.nextKey++}`;
    const symbol = node.owner ? node.owner.symbol : null;
    const boundary =
      Boolean(symbol) && (path.length === 0 || symbol !== parentSymbol || node.kind === "slot");
    const componentPath = boundary ? [...path, key] : path;
    if (boundary) this.registerComponent(laid, key, path.at(-1) ?? null);
    const owner = this.components.find((item) => item.key === componentPath.at(-1));
    if (owner && !boundary)
      owner.declared.push(
        ...declaredValues(laid).filter((value) => !owner.declared.includes(value)),
      );
    if (owner) owner.events.push(...node.events.map(eventInfo));

    const opacity =
      style.opacity !== undefined && style.opacity < 1 ? ` opacity="${style.opacity}"` : "";
    this.parts.push(`<g${opacity}>`);
    this.drawSurface(laid);
    this.drawContent(laid);
    let clip = "";
    if (style.clip && laid.children.length) {
      const id = `clip${this.clipCount++}`;
      this.parts.push(
        `<clipPath id="${id}"><rect x="${fixed(box.x)}" y="${fixed(box.y)}" width="${fixed(box.w)}" height="${fixed(box.h)}" rx="${Math.min(style.radius, box.h / 2)}"/></clipPath>`,
      );
      clip = ` clip-path="url(#${id})"`;
    }
    this.parts.push(`<g${clip}>`);
    for (const child of laid.children)
      this.draw(child, componentPath, boundary ? symbol : parentSymbol);
    this.parts.push("</g></g>");

    const data = `data-path="${componentPath.join(" ")}" data-boundary="${boundary ? 1 : 0}"`;
    if (boundary) this.annotateName(laid, key, data, `${path.join(" ")}|${symbol}`);
    this.annotateSizes(laid, data);
    if (node.events.length) this.annotateEvents(laid, data);
  }

  private registerComponent(laid: Laid, key: string, parent: string | null): void {
    const { node, box } = laid;
    this.components.push({
      key,
      parent,
      symbol: node.owner?.symbol ?? node.kind,
      file: node.owner?.file ?? null,
      chain: node.owner?.chain ?? [],
      kind: node.kind,
      id: node.id ?? null,
      label: node.label ?? null,
      box: { x: fixed(box.x), y: fixed(box.y), w: fixed(box.w), h: fixed(box.h) },
      declared: declaredValues(laid),
      events: [],
      children: [],
    });
    this.components.find((item) => item.key === parent)?.children.push(key);
  }

  private drawSurface({ style, box }: Laid): void {
    const fill = paint(style.bg);
    const stroke = paint(style.borderColor);
    const radius = Math.min(style.radius, box.h / 2, box.w / 2);
    const rect = `x="${fixed(box.x)}" y="${fixed(box.y)}" width="${fixed(Math.max(0, box.w))}" height="${fixed(Math.max(0, box.h))}" rx="${fixed(radius)}"`;
    if (fill) this.parts.push(`<rect ${rect} fill="${escapeXml(fill)}"/>`);
    if (!stroke) return;
    const [top, right, bottom, left] = style.border;
    if (top && right && bottom && left)
      this.parts.push(
        `<rect ${rect} fill="none" stroke="${escapeXml(stroke)}" stroke-width="${top}"/>`,
      );
    else {
      const lines: string[] = [];
      if (top) lines.push(`M${box.x} ${box.y + top / 2}H${box.x + box.w}`);
      if (bottom) lines.push(`M${box.x} ${box.y + box.h - bottom / 2}H${box.x + box.w}`);
      if (left) lines.push(`M${box.x + left / 2} ${box.y}V${box.y + box.h}`);
      if (right) lines.push(`M${box.x + box.w - right / 2} ${box.y}V${box.y + box.h}`);
      if (lines.length)
        this.parts.push(`<path d="${lines.join("")}" stroke="${escapeXml(stroke)}" fill="none"/>`);
    }
  }

  private drawContent(laid: Laid): void {
    const { node, style, box, textSize, textColor } = laid;
    if (node.kind === "svg" || node.kind === "image") {
      const icon = this.assets.icon(node.args[0]);
      const tint = escapeXml(paint(textColor) ?? "#f0f0f0");
      const area = `x="${fixed(box.x)}" y="${fixed(box.y)}" width="${fixed(box.w)}" height="${fixed(box.h)}"`;
      if (icon && "png" in icon)
        this.parts.push(`<image ${area} href="${icon.png}" preserveAspectRatio="xMidYMid meet"/>`);
      else if (icon)
        this.parts.push(
          `<svg ${area} viewBox="${icon.viewBox}" color="${tint}" style="color:${tint}">${icon.body}</svg>`,
        );
      else
        this.parts.push(
          `<rect x="${fixed(box.x + 1)}" y="${fixed(box.y + 1)}" width="${fixed(Math.max(0, box.w - 2))}" height="${fixed(Math.max(0, box.h - 2))}" rx="3" fill="none" stroke="${tint}" stroke-opacity="0.5"/>`,
        );
      return;
    }
    const text =
      node.kind === "text" || node.kind === "native"
        ? node.text
        : node.children.length
          ? undefined
          : node.text;
    if (!text) return;
    const fill = escapeXml(paint(textColor) ?? "#f0f0f0");
    const lines = wrapLines(text, textSize, box.w, style.truncate || node.kind !== "text");
    const lineHeight = Math.round(textSize * 1.4);
    const top =
      node.kind === "native"
        ? box.y + box.h / 2 - lineHeight / 2
        : box.y + (box.h - lineHeight * lines.length) / 2;
    const x = node.kind === "native" ? box.x + box.w / 2 : box.x;
    const anchor = node.kind === "native" ? ` text-anchor="middle"` : "";
    const weight = style.bold ? ` font-weight="600"` : "";
    const family = style.mono ? ` font-family="'JetBrains Mono',Menlo,monospace"` : "";
    lines.forEach((line, index) => {
      const y = top + lineHeight * index + lineHeight / 2 + textSize * 0.35;
      this.parts.push(
        `<text x="${fixed(x)}" y="${fixed(y)}" font-size="${textSize}" fill="${fill}"${anchor}${weight}${family}>${escapeXml(line)}</text>`,
      );
    });
  }

  private label(
    x: number,
    y: number,
    text: string,
    color: string,
    anchorEnd = false,
    size = 10,
  ): string {
    const width = textWidth(text, size) + 10;
    const left = anchorEnd ? x - width : x;
    return `<rect x="${fixed(left)}" y="${fixed(y - size - 1)}" width="${width}" height="${size + 5}" rx="4" fill="#0b1220" fill-opacity="0.9" stroke="${color}" stroke-opacity="0.45"/><text x="${fixed(left + 5)}" y="${fixed(y)}" font-size="${size}" fill="${color}">${escapeXml(text)}</text>`;
  }

  private annotateName(laid: Laid, key: string, data: string, sibling: string): void {
    const { box, node } = laid;
    if (box.w < 8 || box.h < 6) return;
    const outline = `<rect x="${fixed(box.x + 0.5)}" y="${fixed(box.y + 0.5)}" width="${fixed(Math.max(0, box.w - 1))}" height="${fixed(Math.max(0, box.h - 1))}" fill="none" stroke="${NAME_COLOR}" stroke-opacity="0.8" stroke-dasharray="4 3"/>`;
    const repeated = this.labelled.has(sibling);
    this.labelled.add(sibling);
    const full = node.owner?.symbol ?? node.kind;
    const room = Math.max(6, Math.floor((box.w - 12) / 5.1));
    const name = full.length > room ? `${full.slice(0, Math.max(3, room - 1))}…` : full;
    const label = repeated
      ? ""
      : this.label(
          box.x + box.w - 2,
          box.h >= 20 ? box.y + 12 : box.y - 3,
          name,
          NAME_COLOR,
          true,
          9,
        );
    this.annotations.push(
      `<g class="ann ann-name" data-key="${key}" ${data}>${outline}${label}</g>`,
    );
  }

  private annotateSizes(laid: Laid, data: string): void {
    const values = declaredValues(laid);
    if (!values.length) return;
    const { box } = laid;
    const marks: string[] = [];
    const height = values.find((value) => value.startsWith("h ") || value.startsWith("size "));
    const width = values.find((value) => value.startsWith("w ") || value.startsWith("size "));
    if (height)
      marks.push(
        `<path d="M${fixed(box.x + box.w + 3)} ${fixed(box.y)}h4V${fixed(box.y + box.h)}h-4" fill="none" stroke="${SIZE_COLOR}"/>`,
      );
    if (width)
      marks.push(
        `<path d="M${fixed(box.x)} ${fixed(box.y - 3)}v-4H${fixed(box.x + box.w)}v4" fill="none" stroke="${SIZE_COLOR}"/>`,
      );
    marks.push(this.label(box.x + box.w, box.y + box.h + 13, values.join(" · "), SIZE_COLOR, true));
    this.annotations.push(`<g class="ann ann-size" ${data}>${marks.join("")}</g>`);
  }

  private annotateEvents(laid: Laid, data: string): void {
    const { box, node } = laid;
    const first = node.events[0];
    const effect = first.observed?.length ? `  ⇒ ${first.observed[0]}` : "";
    const more = node.events.length > 1 ? `  +${node.events.length - 1}` : "";
    const text = `${first.name} → ${first.target}${effect}${more}`;
    const clipped = text.length > 84 ? `${text.slice(0, 83)}…` : text;
    this.annotations.push(
      `<g class="ann ann-event" ${data}><circle cx="${fixed(box.x + box.w - 4)}" cy="${fixed(box.y + 4)}" r="4" fill="${EVENT_COLOR}"/>${this.label(box.x, box.y + box.h + 13, clipped, EVENT_COLOR)}</g>`,
    );
  }
}

function eventInfo(event: RecordedEvent) {
  return {
    name: event.name,
    detail: event.detail,
    target: event.target,
    observed: event.observed ?? [],
  };
}
