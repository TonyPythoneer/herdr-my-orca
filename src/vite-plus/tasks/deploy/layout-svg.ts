import assert from "node:assert/strict";

export type LayoutSize = { px?: number; weight?: number };
export type LayoutNode = {
  id?: string;
  type?: string;
  title?: string;
  size?: LayoutSize;
  active?: string;
  children?: readonly LayoutNode[];
  floating?: readonly LayoutNode[];
};
export type LayoutTheme = {
  background: string;
  foreground: string;
  colors?: Record<string, string>;
};

const WIDTH = 640;
const HEIGHT = 400;
const SVG_NS = "http://www.w3.org/2000/svg";

const escapeText = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const escapeAttribute = (value: string): string =>
  escapeText(value).replaceAll('"', "&quot;").replaceAll("'", "&apos;");

function color(value: string): string {
  assert.match(
    value,
    /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i,
    `invalid theme color: ${value}`,
  );
  return value;
}

type Palette = {
  canvas: string;
  chrome: string;
  surface: string;
  border: string;
  foreground: string;
  muted: string;
  accent: string;
};

function palette(theme: LayoutTheme): Palette {
  const colors = theme.colors ?? {};
  return {
    canvas: color(colors.canvas ?? theme.background),
    chrome: color(colors.chrome ?? theme.background),
    surface: color(colors.surface ?? theme.background),
    border: color(colors.border ?? theme.foreground),
    foreground: color(colors.foreground ?? theme.foreground),
    muted: color(colors.muted ?? theme.foreground),
    accent: color(colors.accent ?? theme.foreground),
  };
}

function findNode(root: LayoutNode, id: string): LayoutNode | undefined {
  if (root.id === id) return root;
  for (const node of [...(root.children ?? []), ...(root.floating ?? [])]) {
    const found = findNode(node, id);
    if (found) return found;
  }
  return undefined;
}

function activeNode(node: LayoutNode | undefined, label: string): LayoutNode | undefined {
  if (!node) return undefined;
  if (node.type !== "stack") return node;
  const active = node.children?.find((child) => child.id === node.active);
  assert.ok(active, `${label} active stack item is missing`);
  return active;
}

function panelLabel(node: LayoutNode | undefined, fallback: string): string {
  return node?.title ?? node?.id?.replaceAll("-", " ") ?? fallback;
}

function dimension(size: LayoutSize | undefined, fallback: number, name: string): number {
  const value = size?.px ?? fallback;
  assert.ok(Number.isFinite(value) && value > 0, `${name} size must be positive`);
  return value;
}

function layoutGeometry(layout: LayoutNode) {
  const left = findNode(layout, "left-sidebar");
  const right = findNode(layout, "right-sidebar");
  const sideScale = WIDTH / 1920;
  const leftWidth = Math.min(dimension(left?.size, 280, "left sidebar") * sideScale, WIDTH / 3);
  const rightWidth = Math.min(dimension(right?.size, 350, "right sidebar") * sideScale, WIDTH / 3);
  const centerX = leftWidth;
  const centerWidth = WIDTH - leftWidth - rightWidth;
  const top = findNode(layout, "header-tab-bar");
  const topHeight = Math.max(12, Math.min(dimension(top?.size, 32, "header") * sideScale, 32));
  return { leftWidth, rightWidth, centerX, centerWidth, topHeight };
}

function activeLabels(layout: LayoutNode) {
  const mainPage = activeNode(findNode(layout, "main-content"), "main content");
  const sidebarStack = activeNode(findNode(layout, "right-sidebar-content"), "right sidebar");
  return {
    main: panelLabel(mainPage, "Terminal"),
    sidebar: panelLabel(sidebarStack, "Sidebar"),
    top: panelLabel(findNode(layout, "header-tab-bar"), "Tabs"),
  };
}

function svgText(x: number, y: number, value: string, fill: string): string {
  return `<text x="${x}" y="${y}" fill="${fill}" font-size="9">${escapeText(value)}</text>`;
}

function layoutSvgBody(
  appName: string,
  themePalette: Palette,
  geometry: ReturnType<typeof layoutGeometry>,
  labels: ReturnType<typeof activeLabels>,
): string {
  const { canvas, chrome, surface, border, foreground, muted, accent } = themePalette;
  const { leftWidth, centerX, centerWidth, rightWidth, topHeight } = geometry;
  const labelY = topHeight + 26;
  const lineHeight = 18;
  const body = [
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${canvas}"/>`,
    `<rect x="0" y="0" width="${leftWidth}" height="${HEIGHT}" fill="${surface}"/>`,
    `<rect x="${leftWidth}" y="0" width="${centerWidth}" height="${topHeight}" fill="${chrome}"/>`,
    `<rect x="${centerX + centerWidth}" y="0" width="${rightWidth}" height="${HEIGHT}" fill="${surface}"/>`,
    `<path d="M${leftWidth} 0V${HEIGHT}M${centerX + centerWidth} 0V${HEIGHT}M${centerX} ${topHeight}H${centerX + centerWidth}" stroke="${border}" fill="none"/>`,
    svgText(10, 16, appName, foreground),
    `<circle cx="6" cy="12" r="2.5" fill="${accent}"/>`,
    svgText(10, labelY, "Spaces", muted),
    svgText(10, labelY + lineHeight * 4, "Agents", muted),
    svgText(centerX + 12, 16, labels.top, foreground),
    svgText(centerX + 12, labelY, labels.main, foreground),
    svgText(centerX + centerWidth + 12, 16, labels.sidebar, foreground),
    `<rect x="${centerX + 8}" y="${labelY + 10}" width="${Math.max(10, centerWidth - 16)}" height="${Math.max(10, HEIGHT - labelY - 24)}" rx="5" fill="${canvas}" stroke="${border}"/>`,
    svgText(centerX + 16, labelY + 32, labels.main, muted),
    `<rect x="${WIDTH - 36}" y="${HEIGHT - 12}" width="24" height="4" rx="2" fill="${muted}" opacity="0.5"/>`,
  ].join("");
  return body;
}

export function generateLayoutSvg(layout: LayoutNode, theme: LayoutTheme, appName: string): Buffer {
  assert.ok(appName.trim(), "app name must not be empty");
  const body = layoutSvgBody(appName, palette(theme), layoutGeometry(layout), activeLabels(layout));
  return Buffer.from(
    `<svg xmlns="${SVG_NS}" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeAttribute(appName)} layout preview">${body}</svg>\n`,
  );
}
