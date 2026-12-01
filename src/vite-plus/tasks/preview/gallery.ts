import type { ComponentInfo } from "./svg.js";

export type GalleryEntry = {
  id: string;
  group: "app" | "panel" | "surface";
  title: string;
  mod: string | null;
  source: string | null;
  parent: string | null;
  opener: { symbol: string; event: string; target: string } | null;
  status: "complete" | "partial" | "failed";
  limits: string[];
  svg: string;
  file: string;
  width: number;
  height: number;
  components: ComponentInfo[];
};

const STYLE = `
:root{--bg:#0e0f12;--panel:#15171c;--raised:#1c1f26;--line:#262a33;--fg:#e8eaee;--muted:#8d94a1;--dim:#5d6472;
--name:#60a5fa;--size:#facc15;--event:#34d399;--warn:#f59e0b;--bad:#f87171;color-scheme:dark}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{background:var(--bg);color:var(--fg);font:14px/1.5 Inter,-apple-system,"PingFang TC","Segoe UI",sans-serif;display:grid;grid-template-columns:264px minmax(0,1fr) 320px}
nav{border-right:1px solid var(--line);overflow:auto;padding:28px 16px 40px}
nav h1{font-size:15px;margin:0 8px 2px;letter-spacing:.01em}
nav p{margin:0 8px 28px;color:var(--dim);font-size:12px}
nav h2{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--dim);margin:24px 8px 8px;font-weight:600}
nav button{all:unset;display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;padding:7px 8px;border-radius:8px;color:var(--muted);cursor:pointer;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
nav button.sub{padding-left:26px;font-size:12px}
nav button:hover{background:var(--raised);color:var(--fg)}
nav button[aria-current="true"]{background:var(--raised);color:var(--fg)}
nav button:focus-visible,.tool button:focus-visible{outline:2px solid var(--name);outline-offset:1px}
.dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--event)}
.dot.partial{background:var(--warn)}.dot.failed{background:var(--bad)}
main{display:flex;flex-direction:column;min-width:0;min-height:0}
header{display:flex;flex-wrap:wrap;align-items:center;gap:16px;padding:22px 32px 18px;border-bottom:1px solid var(--line)}
header .title{font-size:17px;font-weight:600;margin-right:auto;min-width:0}
header .crumbs{display:flex;flex-wrap:wrap;gap:4px;font-size:12px;color:var(--muted);margin-top:4px;font-weight:400}
.crumbs button{all:unset;cursor:pointer;color:var(--muted)}.crumbs button:hover{color:var(--fg)}
.crumbs span{color:var(--dim)}
.tool{display:flex;gap:6px;align-items:center}
.tool button{all:unset;cursor:pointer;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:12px;color:var(--muted)}
.tool button[aria-pressed="true"]{color:var(--fg);border-color:currentColor}
.tool .t-name[aria-pressed="true"]{color:var(--name)}.tool .t-size[aria-pressed="true"]{color:var(--size)}.tool .t-event[aria-pressed="true"]{color:var(--event)}
.tool .label{font-size:11px;color:var(--dim);margin:0 2px 0 8px}
.canvas{flex:1;overflow:auto;padding:40px;display:flex;align-items:flex-start;justify-content:center;background:radial-gradient(circle at 1px 1px,#1d2028 1px,transparent 0) 0 0/22px 22px}
.canvas svg{flex:none;height:auto;box-shadow:0 24px 60px rgba(0,0,0,.45);border-radius:10px}
.hit{fill:transparent;cursor:pointer}.hit:hover{fill:rgba(96,165,250,.10);stroke:var(--name);stroke-width:1.5}
aside{border-left:1px solid var(--line);overflow:auto;padding:28px 24px 40px}
aside h3{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--dim);margin:28px 0 10px;font-weight:600}
aside .sym{font:600 16px/1.3 "JetBrains Mono",Menlo,monospace;word-break:break-all}
aside .meta{color:var(--muted);font-size:12px;margin-top:6px;word-break:break-all}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font:12px "JetBrains Mono",Menlo,monospace;padding:3px 8px;border-radius:6px;background:var(--raised);color:var(--size)}
.ev{padding:10px 12px;border-radius:8px;background:var(--raised);margin-bottom:8px;font:12px/1.5 "JetBrains Mono",Menlo,monospace;word-break:break-word}
.ev b{color:var(--event);font-weight:600}.ev .obs{color:var(--muted)}
.kids button{all:unset;display:block;cursor:pointer;padding:5px 0;color:var(--name);font:12px "JetBrains Mono",Menlo,monospace;word-break:break-all}
.kids button:hover{text-decoration:underline}
.limits{color:var(--muted);font-size:12px;padding-left:16px;margin:0}
.empty{color:var(--dim);font-size:12px}
@media (max-width:1100px){body{grid-template-columns:220px minmax(0,1fr)}aside{display:none}}
@media (max-width:760px){
body{display:block;height:auto}
nav{border-right:0;border-bottom:1px solid var(--line);max-height:45vh;padding:20px max(16px,env(safe-area-inset-right,0px)) 12px max(16px,env(safe-area-inset-left,0px))}
header{padding:16px max(16px,env(safe-area-inset-right,0px)) 16px max(16px,env(safe-area-inset-left,0px))}
.canvas{padding:20px 16px;min-height:50vh}
aside{display:block;border-left:0;border-top:1px solid var(--line);padding:20px max(16px,env(safe-area-inset-right,0px)) 32px max(16px,env(safe-area-inset-left,0px))}
}
`;

const SCRIPT = `
const DATA = JSON.parse(document.getElementById("data").textContent);
const state = { entry: null, selected: null, depth: 1, show: { name: true, size: false, event: true } };
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function comps() { return new Map(state.entry.components.map((c) => [c.key, c])); }
function navItem(entry, sub) {
  const b = document.createElement("button");
  b.className = sub ? "sub" : "";
  b.dataset.id = entry.id;
  b.innerHTML = '<span class="dot ' + entry.status + '"></span>' + esc(entry.group === "surface" ? entry.title.split(" ← ")[0] : entry.title);
  b.title = entry.title + (entry.limits.length ? "\\n" + entry.limits.join("\\n") : "");
  b.onclick = () => open(entry.id);
  return b;
}
function buildNav() {
  const nav = $("#groups");
  const add = (title, note) => { const h = document.createElement("h2"); h.textContent = title; h.title = note; nav.append(h); };
  add("App", "整個應用，依主頁切換");
  DATA.filter((e) => e.group === "app").forEach((e) => nav.append(navItem(e)));
  add("Panels → Surfaces", "每個 layout 區塊，以及它打開的浮層");
  DATA.filter((e) => e.group === "panel").forEach((e) => {
    nav.append(navItem(e));
    const walk = (parent) => DATA.filter((s) => s.parent === parent).forEach((s) => { nav.append(navItem(s, true)); walk(s.id); });
    walk(e.id);
  });
}
function slug(id) { return id.replace(/[^a-zA-Z0-9]+/g, "-"); }
function open(id) {
  state.entry = DATA.find((e) => e.id === id || slug(e.id) === id) ?? DATA[0];
  state.selected = state.entry.components[0]?.key ?? null;
  const all = comps();
  for (let c = all.get(state.selected); c && c.children.length === 1; c = all.get(c.children[0])) {
    const only = all.get(c.children[0]);
    if (Math.abs(only.box.w - c.box.w) > 24 || Math.abs(only.box.h - c.box.h) > 24) break;
    state.selected = only.key;
  }
  document.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === state.entry.id)));
  $(".canvas").innerHTML = state.entry.svg;
  fit();
  requestAnimationFrame(fit);
  try { history.replaceState(null, "", "#" + slug(state.entry.id)); } catch {}
  refresh();
}
function fit() {
  const svg = $(".canvas svg");
  if (!svg) return;
  const room = Math.max(240, $(".canvas").clientWidth - (innerWidth <= 760 ? 32 : 80));
  const e = state.entry;
  const scale = e.height < 160 ? Math.max(1, Math.min(2, room / e.width)) : Math.min(1.25, room / e.width);
  svg.style.width = Math.round(e.width * scale) + "px";
  svg.style.maxWidth = "none";
}
window.addEventListener("resize", fit);
function select(key) { state.selected = key; refresh(); }
function refresh() {
  const svg = $(".canvas svg");
  const all = comps();
  const s = state.selected;
  svg.querySelectorAll(".ann").forEach((g) => {
    const path = g.dataset.path ? g.dataset.path.split(" ") : [];
    const i = path.indexOf(s);
    let on = false;
    if (i >= 0) {
      const rel = path.length - 1 - i;
      const boundary = g.dataset.boundary === "1";
      if (g.classList.contains("ann-name")) on = state.show.name && boundary && rel >= 1 && rel <= state.depth;
      else if (g.classList.contains("ann-size")) on = state.show.size && (rel === 0 ? !boundary || g.dataset.path.endsWith(s) : boundary && rel === 1);
      else on = state.show.event && (rel < state.depth || (boundary && rel === state.depth));
    }
    g.style.display = on ? "inline" : "none";
  });
  svg.querySelector(".hits")?.remove();
  const hits = document.createElementNS("http://www.w3.org/2000/svg", "g");
  hits.setAttribute("class", "hits");
  for (const key of all.get(s)?.children ?? []) {
    const c = all.get(key);
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({ x: c.box.x, y: c.box.y, width: Math.max(c.box.w, 4), height: Math.max(c.box.h, 4), rx: 4, class: "hit" })) r.setAttribute(k, v);
    const t = document.createElementNS("http://www.w3.org/2000/svg", "title");
    t.textContent = c.symbol;
    r.append(t);
    r.addEventListener("click", () => select(key));
    hits.append(r);
  }
  svg.append(hits);
  renderHeader(all);
  renderInspector(all);
}
function renderHeader(all) {
  const e = state.entry;
  const trail = [];
  for (let c = all.get(state.selected); c; c = all.get(c.parent)) trail.unshift(c);
  $("#title").innerHTML = esc(e.title) + '<div class="crumbs">' + trail.map((c, i) => (i ? "<span>›</span>" : "") + '<button data-key="' + c.key + '">' + esc(c.symbol) + "</button>").join("") + "</div>";
  $("#title").querySelectorAll("button").forEach((b) => (b.onclick = () => select(b.dataset.key)));
}
function renderInspector(all) {
  const c = all.get(state.selected);
  const e = state.entry;
  if (!c) { $("aside").innerHTML = '<p class="empty">No component recorded.</p>'; return; }
  const events = c.events.map((v) => '<div class="ev"><b>' + esc(v.name) + (v.detail.length ? "(" + esc(v.detail.join(", ")) + ")" : "") + "</b> → " + esc(v.target) + (v.observed.length ? '<div class="obs">⇒ ' + esc(v.observed.join(" · ")) + "</div>" : "") + "</div>").join("");
  const kids = c.children.map((k) => '<button data-key="' + k + '">' + esc(all.get(k).symbol) + "</button>").join("");
  $("aside").innerHTML =
    '<div class="sym">' + esc(c.symbol) + "</div>" +
    '<div class="meta">' + esc(c.kind) + (c.file ? " · " + esc(c.file) : "") + "</div>" +
    (c.id ? '<div class="meta">id · ' + esc(c.id) + "</div>" : "") +
    (c.chain.length > 1 ? '<div class="meta">' + esc(c.chain.join(" › ")) + "</div>" : "") +
    "<h3>Declared</h3>" + (c.declared.length ? '<div class="chips">' + c.declared.map((d) => '<span class="chip">' + esc(d) + "</span>").join("") + "</div>" : '<p class="empty">No declared size or spacing.</p>') +
    "<h3>Events</h3>" + (events || '<p class="empty">No events registered here.</p>') +
    "<h3>Inside</h3>" + (kids ? '<div class="kids">' + kids + "</div>" : '<p class="empty">No nested components.</p>') +
    (e.opener ? "<h3>Opened by</h3>" + '<div class="ev"><b>' + esc(e.opener.event) + "</b> on " + esc(e.opener.symbol) + '<div class="obs">' + esc(e.opener.target) + "</div></div>" : "") +
    "<h3>Coverage</h3>" + (e.limits.length ? '<ul class="limits">' + e.limits.map((l) => "<li>" + esc(l) + "</li>").join("") + "</ul>" : '<p class="empty">Complete for this fixture.</p>');
  $("aside").querySelectorAll(".kids button").forEach((b) => (b.onclick = () => select(b.dataset.key)));
}
document.querySelectorAll(".tool [data-show]").forEach((b) => (b.onclick = () => {
  state.show[b.dataset.show] = !state.show[b.dataset.show];
  b.setAttribute("aria-pressed", String(state.show[b.dataset.show]));
  refresh();
}));
document.querySelectorAll(".tool [data-depth]").forEach((b) => (b.onclick = () => {
  state.depth = Number(b.dataset.depth);
  document.querySelectorAll(".tool [data-depth]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  refresh();
}));
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape" || !state.entry) return;
  const parent = comps().get(state.selected)?.parent;
  if (parent) select(parent);
});
buildNav();
open(location.hash.slice(1) || DATA[0].id);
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
<body>
<nav><h1>Herdr UI Preview</h1><p>從原始碼產生的草圖，不是像素截圖</p><div id="groups"></div></nav>
<main>
<header>
<div class="title" id="title"></div>
<div class="tool">
<button class="t-name" data-show="name" aria-pressed="true">名稱</button>
<button class="t-size" data-show="size" aria-pressed="false">尺寸</button>
<button class="t-event" data-show="event" aria-pressed="true">事件</button>
<span class="label">深度</span>
<button data-depth="1" aria-pressed="true">1</button>
<button data-depth="2" aria-pressed="false">2</button>
<button data-depth="3" aria-pressed="false">3</button>
</div>
</header>
<div class="canvas"></div>
</main>
<aside></aside>
<script type="application/json" id="data">${data}</script>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
