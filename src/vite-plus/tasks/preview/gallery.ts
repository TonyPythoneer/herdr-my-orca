import { APP_DEFAULT } from "../../../config/definitions/app.js";
import {
  LAYOUT__AGENT_SETTINGS_PAGE_ID,
  LAYOUT__LEFT_SIDEBAR_PROJECTS_ID,
} from "../../../config/definitions/layout-ids.js";
import type { ComponentInfo } from "./svg.js";

export type GalleryEntry = {
  id: string;
  group: "app" | "panel" | "surface";
  title: string;
  mod: string | null;
  source: string | null;
  parent: string | null;
  opener: { symbol: string; id: string | null; event: string; target: string } | null;
  status: "complete" | "partial" | "failed";
  limits: string[];
  svg: string;
  file: string;
  width: number;
  height: number;
  components: ComponentInfo[];
};

const STYLE = `
:root {
  color-scheme: light;
  --paper: #fffefb; --rail: #f7f5ef; --canvas: #eae7de; --line: #e4e0d5;
  --ink: #222622; --muted: #555c55; --accent: #893c1d; --active: #f4e4d6;
  --name: #174f93; --size: #6d500b; --event: #1d654d; --focus: #2765bb;
  --mono: ui-monospace, Menlo, Consolas, monospace;
}
* { box-sizing: border-box; }
body {
  margin: 0; height: 100dvh; display: grid;
  grid-template-columns: 212px minmax(0, 1fr) clamp(312px, 24vw, 380px); grid-template-rows: minmax(0, 1fr);
  color: var(--ink); background: var(--paper);
  font: 14px/1.5 -apple-system, "PingFang TC", "Segoe UI", sans-serif;
}
h1, h2, h3, p, dl, dd { margin: 0; }
button, select { font: inherit; color: inherit; }
button { border: 0; background: none; cursor: pointer; }
button:focus-visible, select:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
[hidden] { display: none !important; }
nav { display: flex; flex-direction: column; min-height: 0; background: var(--rail); border-right: 1px solid var(--line); }
.brand { padding: 24px 20px 18px; }
.brand p { font-size: 12px; color: var(--accent); font-weight: 700; letter-spacing: .06em; }
.brand h1 { font-size: 25px; line-height: 1.15; letter-spacing: -.04em; margin-top: 2px; }
.groups { display: flex; gap: 4px; padding: 0 14px 12px; border-bottom: 1px solid var(--line); }
.groups button { flex: 1; min-height: 34px; border-radius: 6px; color: var(--muted); font-size: 12px; }
.groups button:hover, .entry:hover, .child:hover, .crumbs button:hover { background: #eeeae0; color: var(--accent); }
.groups button[aria-pressed="true"], .entry[aria-current="true"] { background: var(--active); color: var(--accent); font-weight: 650; }
.entries { padding: 10px 12px 18px; overflow: auto; scrollbar-gutter: stable; }
.entry { display: block; width: 100%; padding: 8px 9px; border-radius: 7px; text-align: left; overflow-wrap: anywhere; }
.entry .coverage { color: var(--accent); }
.entry small { display: block; margin-top: 2px; color: var(--muted); font-size: 11px; font-weight: 400; }
.mobile-entry { display: none; }
main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
header { padding: 19px 26px 15px; }
.heading { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.category { color: var(--accent); font-size: 12px; font-weight: 650; margin-bottom: 4px; }
.heading h2 { font-size: clamp(21px, 2.2vw, 30px); line-height: 1.15; letter-spacing: -.035em; overflow-wrap: anywhere; }
.coverage { color: var(--accent); font-size: 12px; }
.crumbs { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 6px; margin-top: 6px; font: 11px/1.5 var(--mono); color: var(--muted); }
.crumbs button { padding: 2px 4px; border-radius: 4px; text-align: left; }
.crumbs [aria-current] { color: var(--ink); font-weight: 600; }
.crumbs > * { min-width: 0; overflow-wrap: anywhere; }
.tool {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 8px 16px; padding: 9px 24px; font-size: 12px;
  background: var(--rail); border-block: 1px solid var(--line);
}
.overlays, .view-options { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; }
.tool label, .tool .label { margin-inline: 2px; color: var(--muted); }
.tool button, select {
  min-height: 30px; padding: 3px 9px; border: 1px solid var(--line);
  border-radius: 6px; background: var(--paper);
}
.canvas:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
.tool button:hover { border-color: var(--muted); }
.tool button[aria-pressed="true"] { border-color: currentColor; font-weight: 650; }
.t-name[aria-pressed="true"] { color: var(--name); background: #ebf2fe; }
.t-size[aria-pressed="true"] { color: var(--size); background: #fcf1d3; }
.t-event[aria-pressed="true"] { color: var(--event); background: #e6f3ec; }
.t-layout[aria-pressed="true"] { color: #574573; background: #f2ecf7; }
.view-options label:not(:first-child) { margin-left: 7px; }
.canvas {
  flex: 1; min-height: 108px; overflow: auto; padding: clamp(14px, 2.3vw, 32px);
  background: radial-gradient(circle, #c9c3b7 0.7px, transparent 1px) 0 0/16px 16px, var(--canvas);
}
.scene { position: relative; width: min(100%, var(--fit-width)); margin-inline: auto; }
.scene > svg {
  display: block; width: 100%; height: auto;
  border-radius: 4px; outline: 1px solid #34352e; box-shadow: 0 8px 20px #40352526;
}
.canvas[data-zoom="100"] .scene { width: var(--scene-width); }
.canvas[data-zoom="150"] .scene { width: calc(var(--scene-width) * 1.5); }
.hit { fill: transparent; cursor: pointer; }
.hit:hover, .selection { fill: #60a5fa1a; stroke: #60a5fa; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.selection { fill: none; pointer-events: none; }
.markers { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.map-region { position: absolute; outline: 1px dashed #8dbaf286; outline-offset: -1px; }
.map-region.nested { outline: 0; }
.map-region.linked { outline: 2px solid #9dcaff; outline-offset: -2px; background: #5da2ff20; z-index: 2; }
.pin, .reference {
  width: 24px; height: 18px; border: 1px solid #aac8ea; border-radius: 4px;
  font: 600 11px/16px var(--mono); font-variant-numeric: tabular-nums; text-align: center;
}
.pin { position: absolute; padding: 0; pointer-events: auto; background: #203d5c; color: #fff; }
.map-region.linked .pin { color: #12293c; background: #d9ecff; }
#legend { margin-bottom: 22px; padding-bottom: 18px; border-bottom: 1px solid var(--line); }
.legend-heading { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px; }
.legend-heading h2 { margin: 0; }
#legend-rows { max-height: 53svh; overflow: auto; overscroll-behavior: contain; padding: 3px; }
#legend-note { margin-top: 5px; }
#legend-count { font-size: 12px; color: var(--muted); }
.legend-row {
  display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 9px; width: 100%;
  padding: 8px 4px 8px calc(4px + var(--indent)); border-bottom: 1px solid var(--line); text-align: left;
}
.legend-row:last-child { border-bottom: 0; }
.legend-row.linked, .legend-row:hover { background: #edf3f9; border-radius: 4px; }
.reference { color: #28496e; background: #e9f1fa; }
.legend-row.linked .reference { color: white; background: #203d5c; }
.annotation-fields { display: grid; gap: 4px; min-width: 0; }
.annotation-fields > span { overflow-wrap: anywhere; }
.annotation-name { font: 600 14px/1.45 var(--mono); }
.annotation-size, .annotation-layout, .annotation-event { font: 13px/1.5 var(--mono); }
.annotation-size { color: var(--size); }
.annotation-layout { color: #574573; }
.annotation-event { color: var(--event); }
.annotation-fields small { display: block; font: 12px/1.5 var(--mono); color: var(--muted); }
.expand-tree { color: var(--name); text-decoration: underline; text-underline-offset: 3px; padding: 5px 0; }
.canvas-caption {
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px;
  padding: 8px 24px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11px;
}
#frame-size { font-family: var(--mono); }
aside { min-width: 0; overflow: auto; padding: 24px 18px; border-left: 1px solid var(--line); }
aside h2 { font-size: 13px; margin-bottom: 10px; }
.component { border: 1px solid var(--line); border-radius: 9px; padding: 12px; }
.sym { font: 650 14px/1.4 var(--mono); overflow-wrap: anywhere; }
.sym:focus { outline-offset: 3px; }
.component-label { margin-top: 5px; overflow-wrap: anywhere; }
.meta { margin-top: 10px; color: var(--muted); font-size: 11px; }
.meta > div { display: grid; grid-template-columns: 3em minmax(0, 1fr); gap: 5px; margin-top: 4px; }
.meta code { font: 11px/1.55 var(--mono); overflow-wrap: anywhere; }
.component-link { display: inline-block; margin-top: 8px; color: var(--name); font-size: 12px; }
.location-note { margin-top: 5px; color: var(--accent); font-size: 12px; overflow-wrap: anywhere; }
.inspection { margin-top: 18px; }
#details > .inspection:first-child { margin-top: 0; }
#details > .inspection + .component { margin-top: 18px; }
.inspection h3 { font-size: 12px; margin-bottom: 6px; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; }
.chip { font: 11px/1.5 var(--mono); padding: 2px 6px; border-radius: 4px; background: #f6eed9; color: var(--size); }
.ev { padding: 7px 9px; border-left: 2px solid #70a890; border-radius: 0 6px 6px 0; background: #edf4ef; margin-bottom: 5px; }
.ev code { font: 11px/1.55 var(--mono); overflow-wrap: anywhere; }
.ev b { color: var(--event); }
.obs { display: block; margin-top: 3px; color: var(--muted); }
.children { border: 1px solid var(--line); border-radius: 8px; }
.child { width: 100%; display: flex; align-items: center; gap: 8px; padding: 7px 10px; text-align: left; }
.child + .child { border-top: 1px solid var(--line); }
.child > span:first-child { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.child code { font: 12px/1.4 var(--mono); }
.child small { display: block; color: var(--muted); font-size: 11px; }
.child .arrow { flex: none; color: var(--accent); }
.limits { margin: 0; padding-left: 16px; }
.limits, .empty { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
@media (max-width: 1150px) {
  body { grid-template-columns: 176px minmax(0, 1fr) 292px; }
  header { padding-inline: 18px; }
  .tool, .canvas-caption { padding-inline: 16px; }
}
@media (max-width: 960px) {
  body { grid-template-columns: minmax(0, 1fr) 264px; grid-template-rows: auto minmax(0, 1fr); }
  nav { grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 16px; padding: 9px 16px; border-right: 0; border-bottom: 1px solid var(--line); }
  .brand { flex: none; padding: 0; }
  .brand p { font-size: 10px; }
  .brand h1 { font-size: 19px; }
  .groups, .entries { display: none; }
  .mobile-entry { display: block; min-width: 0; }
  .mobile-entry select { width: 100%; }
}
@media (max-width: 660px) {
  body { display: block; height: auto; }
  aside { padding: 18px 16px 24px; border-top: 1px solid var(--line); border-left: 0; }
  .canvas { flex: none; max-height: 62svh; }
}
`;

const SCRIPT = `
const entries = JSON.parse(document.getElementById("data").textContent);
const { defaultEntry, defaultSlot, productPrefix } = document.body.dataset;
const groups = new Map([["app", "App"], ["panel", "面板"], ["surface", "浮層"]]);
const state = { entry: null, components: null, selected: null, root: null };
const $ = (selector) => document.querySelector(selector);
const esc = (text) => String(text).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
const slug = (id) => id.replace(/[^a-zA-Z0-9]+/g, "-");
const findEntry = (id) => entries.find((entry) => entry.id === id || slug(entry.id) === id);
const symbol = (component) => component.kind === "slot" ? component.symbol.split(" · ")[0] : component.symbol;

function componentForUiId(entry, uiId) {
  if (!uiId) return null;
  const matches = entry.components.filter((component) => component.id === uiId);
  return matches.length === 1 ? matches[0] : null;
}
function handoffAnchor(component) {
  for (let candidate = component; candidate; candidate = state.components.get(candidate.parent)) {
    if (componentForUiId(state.entry, candidate.id) === candidate) return candidate;
  }
  return null;
}
function entryFragment(entry, uiId) {
  const view = "#" + slug(entry.id);
  return uiId ? view + "?" + new URLSearchParams({ ui: uiId }) : view;
}
function replaceLocation(uiId) {
  try { history.replaceState(null, "", entryFragment(state.entry, uiId)); } catch {}
}
function openLocation() {
  const [id, query] = location.hash.slice(1).split("?", 2);
  openEntry(id || defaultEntry, { uiId: new URLSearchParams(query).get("ui") });
}

function entryName(entry) {
  const name = entry.group === "surface"
    ? entry.mod.slice(entry.mod.startsWith(productPrefix) ? productPrefix.length : 0)
    : entry.id.split("/").at(-1).replace(/-page$/, "");
  return name.split("-").map((word) => word === "pr" ? "PR" : word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

function renderNavigation() {
  for (const button of $("#groups").children) {
    button.setAttribute("aria-pressed", String(button.dataset.group === state.entry.group));
  }
  $("#entries").innerHTML = entries.filter((entry) => entry.group === state.entry.group).map((entry) =>
    '<button class="entry" data-entry="' + esc(entry.id) + '" aria-current="' + (entry === state.entry) + '" title="' + esc(entry.title) + '">' +
    esc(entryName(entry)) +
    (entry.opener ? '<small>' + esc(entry.opener.symbol) + ' · ' + esc(entry.opener.event) + '</small>' : '') +
    (entry.status === "partial" ? '<small class="coverage">部分擷取</small>' : '') + '</button>'
  ).join("");
  $("#entry-picker").value = state.entry.id;
}

function openEntry(id, locationRequest) {
  const requestedEntry = findEntry(id);
  state.entry = requestedEntry ?? findEntry(defaultEntry) ?? entries[0];
  const entry = state.entry;
  const uiId = locationRequest?.uiId;
  const linked = requestedEntry && componentForUiId(entry, uiId);
  state.components = new Map(entry.components.map((component) => [component.key, component]));
  let root = entry.components[0];
  while (root?.children.length === 1) {
    const child = state.components.get(root.children[0]);
    if (Math.abs(child.box.w - root.box.w) > 24 || Math.abs(child.box.h - root.box.h) > 24) break;
    root = child;
  }
  state.root = root?.key;
  const slot = locationRequest && !uiId && entry.id === defaultEntry &&
    entry.components.find((component) => component.kind === "slot" && symbol(component) === defaultSlot);
  state.selected = linked?.key ?? slot?.key ?? state.root;
  if (slot) expandAnnotations(["name", "size", "layout", "event"]);
  renderNavigation();
  $("#category").textContent = groups.get(entry.group);
  $("#entry-title").textContent = entryName(entry);
  $("#coverage").hidden = entry.status !== "partial";
  $("#frame-size").textContent = entry.width.toLocaleString("en-US") + " × " + entry.height.toLocaleString("en-US");
  const canvas = $(".canvas");
  $(".scene").innerHTML = entry.svg + '<div class="markers" aria-hidden="true"></div>';
  canvas.style.setProperty("--scene-width", entry.width + "px");
  canvas.style.setProperty("--fit-width", entry.width * 1.5 + "px");
  canvas.scrollTo(0, 0);
  const note = $("#location-note");
  note.hidden = !uiId || Boolean(linked);
  note.textContent = note.hidden ? "" : "此連結無法在指定畫面定位 UI ID「" + uiId + "」。";
  if (note.hidden) replaceLocation(linked?.id);
  renderSelection();
}

function select(key, focusInspector = false) {
  state.selected = key;
  const component = state.components.get(key);
  replaceLocation(componentForUiId(state.entry, component?.id)?.id);
  $("#location-note").hidden = true;
  renderSelection();
  if (focusInspector) $("#component-title")?.focus();
}
function expandAnnotations(layers) {
  $("#depth").value = "all";
  for (const layer of layers) $('[data-show="' + layer + '"]').setAttribute("aria-pressed", "true");
}
function renderSelection() {
  const trail = [];
  for (let component = state.components.get(state.selected); component; component = state.components.get(component.parent)) {
    trail.unshift(component);
  }
  $("#crumbs").innerHTML = trail.map((component, index) => {
    const label = esc(symbol(component));
    return (index ? '<span aria-hidden="true">›</span>' : '') +
      (component.key === state.selected ? '<span aria-current="location">' + label + '</span>'
        : '<button data-key="' + component.key + '">' + label + '</button>');
  }).join("");
  renderInspector();
  renderAnnotations();
  renderHits();
}
function annotationFields(component, enabled) {
  const fields = [];
  if (enabled.has("name")) {
    const caption = component.label || (component.kind === "slot" ? component.symbol.split(" · ")[1] : "");
    fields.push('<span class="annotation-name">' + esc(symbol(component)) +
      (caption ? '<small>' + esc(caption) + '</small>' : '') + '</span>');
  }
  if (enabled.has("size") && component.declared.length) {
    fields.push('<span class="annotation-size">尺寸（px） · ' + esc(component.declared.join(" · ")) + '</span>');
  }
  if (enabled.has("layout") && component.layout.length) {
    fields.push('<span class="annotation-layout">配置 · ' + esc(component.layout.join(" · ")) + '</span>');
  }
  if (enabled.has("event")) {
    for (const event of component.events) {
      fields.push('<span class="annotation-event">' + esc(event.name) +
        (event.detail.length ? '(' + esc(event.detail.join(", ")) + ')' : '') + '<small>' + REPLAY_LABELS[event.replay] + ' · ' + esc(event.target) +
        (event.observed.length ? '<br>↳ ' + esc(event.observed.join(" · ")) : '') + '</small></span>');
    }
  }
  return fields.join("");
}
function renderAnnotations() {
  const enabled = new Set(Array.from(document.querySelectorAll("[data-show][aria-pressed=true]"), (button) => button.dataset.show));
  const legend = $("#legend");
  const markers = $(".markers");
  legend.hidden = !enabled.size;
  markers.replaceChildren();
  $("#legend-rows").replaceChildren();
  if (legend.hidden) return;
  const rows = [];
  const regions = [];
  const depth = $("#depth").value === "all" ? Infinity : Number($("#depth").value);
  const missing = new Set(enabled);
  missing.delete("name");
  let index = 0;
  function visit(key, level) {
    const component = state.components.get(key);
    const ref = String(++index).padStart(2, "0");
    const fields = annotationFields(component, enabled);
    if (component.declared.length) missing.delete("size");
    if (component.layout.length) missing.delete("layout");
    if (component.events.length) missing.delete("event");
    if (fields) {
      const label = enabled.has("name") ? "" : ' aria-label="' + esc(ref + " " + symbol(component)) + '"';
      const description = enabled.has("name") ? "" : ' aria-describedby="fields-' + key + '"';
      rows.push('<button class="legend-row" data-key="' + key + '" data-ref="' + key + '" style="--indent:' +
        Math.min(5, level) * 4 + 'px"' + label + description + '><span class="reference">' + ref + '</span>' +
        '<span class="annotation-fields" id="fields-' + key + '">' + fields + '</span></button>');
      const { x, y, w, h } = component.box;
      const left = Math.max(0, x), top = Math.max(0, y);
      const width = Math.min(state.entry.width, x + w) - left;
      const height = Math.min(state.entry.height, y + h) - top;
      if (width > 0 && height > 0) {
        regions.push('<div class="map-region' + (level > 1 ? ' nested' : '') + '" data-ref="' + key + '" style="left:' +
          (100 * left / state.entry.width) + '%;top:' + (100 * top / state.entry.height) + '%;width:' +
          (100 * width / state.entry.width) + '%;height:' + (100 * height / state.entry.height) +
          '%"><button class="pin" tabindex="-1" data-key="' + key + '">' + ref + '</button></div>');
      }
    }
    if (level < depth) for (const child of component.children) visit(child, level + 1);
  }
  if (state.selected) visit(state.selected, 0);
  $("#legend-count").textContent = rows.length + " 個元件";
  $("#legend-rows").innerHTML = rows.join("");
  const labels = { size: "尺寸宣告", layout: "版面配置", event: "事件" };
  const note = $("#legend-note");
  note.textContent = missing.size ? "此範圍沒有擷取到" + [...missing].map((layer) => labels[layer]).join("或") + "。" : "";
  note.hidden = !note.textContent;
  markers.innerHTML = regions.join("");
  placePins();
}
function placePins() {
  const markers = $(".markers");
  if (!markers?.childElementCount) return;
  const frame = markers.getBoundingClientRect();
  const pin = markers.querySelector(".pin").getBoundingClientRect();
  const w = pin.width || 24, h = pin.height || 18;
  const occupied = [];
  for (const region of markers.children) {
    const box = region.getBoundingClientRect();
    const badge = region.firstElementChild;
    if (frame.width < w || frame.height < h || (region.classList.contains("nested") && (box.width < 1.5 * w || box.height < 1.5 * h))) {
      badge.hidden = true;
      continue;
    }
    const maxX = Math.max(0, frame.width - w), maxY = Math.max(0, frame.height - h);
    const x = box.left - frame.left, y = box.top - frame.top;
    const nearX = Math.min(maxX, Math.max(0, x + 2)), nearY = Math.min(maxY, Math.max(0, y + 2));
    const farX = Math.min(maxX, Math.max(0, x + box.width - w - 2));
    const farY = Math.min(maxY, Math.max(0, y + box.height - h - 2));
    const candidates = [[nearX, nearY], [farX, nearY], [nearX, farY], [farX, farY], [(nearX + farX) / 2, (nearY + farY) / 2]];
    const free = candidates.find(([cx, cy]) => occupied.every(([ox, oy]) =>
      Math.abs(cx - ox) >= w + 2 || Math.abs(cy - oy) >= h + 2));
    badge.hidden = !free;
    if (free) {
      occupied.push(free);
      badge.style.left = (free[0] - x) + "px";
      badge.style.top = (free[1] - y) + "px";
    }
  }
}
function hitRect(box, className) {
  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  for (const [name, value] of Object.entries({ x: box.x, y: box.y, width: box.w, height: box.h, rx: 3, class: className })) {
    rect.setAttribute(name, value);
  }
  return rect;
}
function renderHits() {
  const svg = $(".scene > svg");
  svg.querySelector(".hits")?.remove();
  const hits = document.createElementNS("http://www.w3.org/2000/svg", "g");
  hits.setAttribute("class", "hits");
  hits.setAttribute("aria-hidden", "true");
  const selected = state.components.get(state.selected);
  if (selected && selected.key !== state.root) hits.append(hitRect(selected.box, "selection"));
  for (const key of selected?.children ?? []) {
    const component = state.components.get(key);
    if (component.box.w <= 0 || component.box.h <= 0) continue;
    const rect = hitRect(component.box, "hit");
    const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
    title.textContent = component.label ?? symbol(component);
    rect.append(title);
    rect.dataset.ref = key;
    rect.addEventListener("click", () => select(key));
    hits.append(rect);
  }
  svg.append(hits);
}

function row(attribute, key, title, subtitle) {
  return '<button class="child" ' + attribute + '="' + esc(key) + '"><span>' + title +
    (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') +
    '</span><span class="arrow" aria-hidden="true">›</span></button>';
}
function section(title, body) {
  return body ? '<section class="inspection"><h3>' + title + '</h3>' + body + '</section>' : "";
}
const REPLAY_LABELS = { registered: "僅註冊，未執行", executed: "已執行", failed: "執行失敗" };
function eventCard(name, target, observed, replay) {
  return '<div class="ev"><code><b>' + esc(name) + '</b> <small>' + REPLAY_LABELS[replay] + '</small><br>' + esc(target) +
    (observed.length ? '<span class="obs">↳ ' + esc(observed.join(" · ")) + '</span>' : '') + '</code></div>';
}
function renderInspector() {
  const component = state.components.get(state.selected);
  const entry = state.entry;
  const slotPanel = entry.group === "app" && component?.kind === "slot" ? findEntry("panels/" + symbol(component)) : null;
  const related = [slotPanel, findEntry(entry.parent), ...entries.filter((other) => other.parent === entry.id)];
  const relations = related.filter(Boolean).map((other) => row("data-entry", other.id, esc(entryName(other)),
    other.opener?.symbol ?? groups.get(other.group))).join("");
  const details = component ? renderComponent(component) : '<p class="empty">沒有擷取到元件。</p>';
  $("#details").innerHTML =
    (entry.opener ? section("觸發來源", eventCard(entry.opener.event + " · " + entry.opener.symbol, entry.opener.target, [], "executed")) : "") +
    (relations ? section("相關畫面", '<div class="children">' + relations + '</div>') : "") + details +
    (entry.limits.length ? section("擷取限制", '<ul class="limits">' + entry.limits.map((limit) => '<li>' + esc(limit) + '</li>').join("") + '</ul>') : "");
}
function renderComponent(component) {
  const meta = [["類型", component.kind], ["來源", component.file], ["UI ID", component.id], ["呼叫", component.chain.length > 1 ? component.chain.join(" › ") : null]]
    .filter(([, value]) => value).map(([label, value]) => '<div><dt>' + label + '</dt><dd><code>' + esc(value) + '</code></dd></div>').join("");
  const anchor = handoffAnchor(component);
  const linkLabel = anchor === component ? "交接連結" : anchor ? "交接連結（上層元件）" : "交接連結（畫面）";
  const link = '<a class="component-link" href="' + esc(entryFragment(state.entry, anchor?.id)) + '">' + linkLabel + '</a>';
  const events = component.events.map((event) =>
    eventCard(event.name + (event.detail.length ? "(" + event.detail.join(", ") + ")" : ""), event.target, event.observed, event.replay)
  ).join("");
  const children = component.children.map((key) => {
    const child = state.components.get(key);
    const subtitle = child.label ?? child.id ?? (child.kind === "slot" ? child.symbol.split(" · ")[1] : null);
    return row("data-key", key, '<code>' + esc(symbol(child)) + '</code>', subtitle);
  }).join("");
  return '<div class="component"><h3 class="sym" tabindex="-1" id="component-title">' + esc(symbol(component)) + '</h3>' +
    (component.label ? '<p class="component-label">' + esc(component.label) + '</p>' : '') + '<dl class="meta">' + meta + '</dl>' + link + '</div>' +
    section("宣告尺寸（px）", component.declared.length ? '<div class="chips">' + component.declared.map((value) => '<code class="chip">' + esc(value) + '</code>').join("") + '</div>' : "") +
    section("版面配置", component.layout.length ? '<div class="chips">' + component.layout.map((value) => '<code class="chip annotation-layout">' + esc(value) + '</code>').join("") + '</div>' : "") +
    section("事件", events) +
    section("子元件", children && '<button class="expand-tree">展開元件與配置</button><div class="children">' + children + '</div>');
}

$("#groups").innerHTML = Array.from(groups, ([group, label]) => '<button data-group="' + group + '">' + label + '</button>').join("");
$("#entry-picker").innerHTML = Array.from(groups, ([group, label]) =>
  '<optgroup label="' + label + '">' + entries.filter((entry) => entry.group === group).map((entry) =>
    '<option value="' + esc(entry.id) + '">' + esc(entryName(entry) + (entry.opener ? " · " + entry.opener.symbol + " · " + entry.opener.event : "")) + '</option>'
  ).join("") + '</optgroup>'
).join("");
$("#entry-picker").addEventListener("change", (event) => openEntry(event.target.value));
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button?.dataset.group && button.dataset.group !== state.entry.group) {
    const entry = entries.find((view) => view.group === button.dataset.group);
    if (entry) openEntry(entry.id);
  }
  if (button?.dataset.entry) {
    const fromNavigation = button.classList.contains("entry");
    openEntry(button.dataset.entry);
    $(fromNavigation ? "#entries [aria-current=true]" : "#entry-title")?.focus();
  }
  if (button?.classList.contains("expand-tree")) {
    expandAnnotations(["name", "size", "layout"]);
    renderAnnotations();
    $("#legend-title").focus();
  }
  if (button?.dataset.key) select(button.dataset.key, true);
  if (button?.dataset.show) {
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    renderAnnotations();
  }
});
function linkReference(event) {
  const key = event.target.closest("[data-ref]")?.dataset.ref;
  for (const linked of document.querySelectorAll(".linked")) linked.classList.remove("linked");
  if (key) {
    for (const item of document.querySelectorAll('[data-ref="' + key + '"]')) {
      item.classList.add("linked");
      if (event.target.closest(".scene") && item.classList.contains("legend-row")) {
        const list = $("#legend-rows");
        const bounds = list.getBoundingClientRect(), row = item.getBoundingClientRect();
        if (row.top < bounds.top || row.bottom > bounds.bottom) list.scrollTop += row.top - bounds.top;
      }
    }
  }
}
for (const type of ["pointerover", "focusin"]) document.addEventListener(type, linkReference);
new ResizeObserver(placePins).observe($(".scene"));
$("#depth").addEventListener("change", renderAnnotations);
$("#zoom").addEventListener("change", (event) => { $(".canvas").dataset.zoom = event.target.value; });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.target instanceof HTMLSelectElement) return;
  const parent = state.components.get(state.selected)?.parent;
  if (parent) select(parent, document.activeElement.closest("#details, #crumbs, #legend") !== null);
});
window.addEventListener("hashchange", openLocation);
openLocation();
`;

export function galleryHtml(entries: GalleryEntry[]): string {
  const data = JSON.stringify(entries).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Herdr UI Preview</title>
<style>${STYLE}</style>
</head>
<body data-default-entry="app/${LAYOUT__AGENT_SETTINGS_PAGE_ID}" data-default-slot="${LAYOUT__LEFT_SIDEBAR_PROJECTS_ID}" data-product-prefix="${APP_DEFAULT.app_prefix}-">
<nav aria-label="預覽畫面">
  <div class="brand"><p>Herdr</p><h1>UI Preview</h1></div>
  <div class="groups" id="groups" role="group" aria-label="畫面分類"></div>
  <div class="entries" id="entries"></div>
  <div class="mobile-entry"><select id="entry-picker" aria-label="預覽畫面"></select></div>
</nav>
<main>
  <header>
    <p class="category" id="category"></p>
    <div class="heading"><h2 id="entry-title" tabindex="-1"></h2><span class="coverage" id="coverage" hidden>部分擷取</span></div>
    <div class="crumbs" id="crumbs" aria-label="元件路徑"></div>
    <p class="location-note" id="location-note" role="status" hidden></p>
  </header>
  <div class="tool">
    <div class="overlays" role="group" aria-label="畫布標註">
      <span class="label">標註</span>
      <button class="t-name" data-show="name" aria-pressed="false">名稱</button>
      <button class="t-size" data-show="size" aria-pressed="false">尺寸</button>
      <button class="t-layout" data-show="layout" aria-pressed="false">配置</button>
      <button class="t-event" data-show="event" aria-pressed="false">事件</button>
    </div>
    <div class="view-options">
      <label for="depth">深度</label>
      <select id="depth"><option value="1">1 層</option><option value="2">2 層</option><option value="3">3 層</option><option value="all">全部</option></select>
      <label for="zoom">縮放</label>
      <select id="zoom"><option value="fit">符合寬度</option><option value="100">100%</option><option value="150">150%</option></select>
    </div>
  </div>
  <div class="canvas" data-zoom="fit" tabindex="0" role="region" aria-label="預覽畫布"><div class="scene"></div></div>
  <footer class="canvas-caption"><span>點選畫布或子元件查看詳情 · 版面為近似值</span><span id="frame-size"></span></footer>
</main>
<aside aria-label="畫布與元件說明">
  <section id="legend" aria-labelledby="legend-title" hidden>
    <div class="legend-heading"><h2 id="legend-title" tabindex="-1">畫布標註</h2><span id="legend-count"></span></div>
    <div id="legend-rows"></div><p class="empty" id="legend-note" hidden></p>
  </section>
  <h2 id="inspector-title">元件檢查</h2><div id="details"></div>
</aside>
<script type="application/json" id="data">${data}</script>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
