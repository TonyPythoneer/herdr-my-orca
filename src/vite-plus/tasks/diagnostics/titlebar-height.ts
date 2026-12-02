import { existsSync, readFileSync, readdirSync, writeFileSync, appendFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const TITLEBAR_HEIGHT = 32;
export const TRAFFIC_LIGHTS = [12, TITLEBAR_HEIGHT / 2 - 8];
// shortcut: measured on screen, right-sidebar-header's bottom border lands 1 unit below the tab strip's at
// equal px (32 and 40 both); cause unknown, re-measure after a Herdr update.
const PANEL_HEAD_OFFSET = -1;
export const ROW: Record<string, number> = {
  "header-tab-bar": 0,
  "right-sidebar-header": PANEL_HEAD_OFFSET,
};
const OTHER: Record<string, string> = {
  "bottom-navigation": "layout node",
  "terminals pane header": "layout `header.height`",
  "files toolbar": "orca-files h(32)",
  "bottom-bar": "layout node",
};
const DEFAULT_ROOT = fileURLToPath(new URL("../../../../dist", import.meta.url));

type LayoutNode = { id?: string; size?: { px?: number }; children?: LayoutNode[] };

function* walk(node: LayoutNode): Generator<LayoutNode> {
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

export function layoutTargets(root: string, writeLive: boolean): string[] {
  const layouts = readdirSync(join(root, "layouts"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => join(root, "layouts", name));
  if (layouts.length !== 1)
    throw new Error(
      `titlebar-height: expected exactly one layout in ${root}/layouts, found ${layouts.length}`,
    );
  const live = join(
    process.env.HOME ?? homedir(),
    ".config/herdr-app/layouts",
    basename(layouts[0]),
  );
  return writeLive ? [layouts[0], live] : [layouts[0]];
}

export function checkLayout(file: string) {
  const document = JSON.parse(readFileSync(file, "utf8")) as LayoutNode & {
    titlebar?: string;
    traffic_lights?: number[];
  };
  const nodes = [...walk(document)].filter((node) => node.id && node.id in ROW);
  if (nodes.length !== Object.keys(ROW).length)
    throw new Error(`${file}: missing one of ${Object.keys(ROW).join(", ")}`);
  const actual = Object.fromEntries(nodes.map((node) => [node.id, node.size?.px]));
  const mismatch =
    nodes.some((node) => actual[node.id!] !== TITLEBAR_HEIGHT + ROW[node.id!]) ||
    document.titlebar !== "none" ||
    JSON.stringify(document.traffic_lights) !== JSON.stringify(TRAFFIC_LIGHTS);
  return { document, nodes, actual, mismatch };
}

function repairLayout(
  file: string,
  document: LayoutNode & Record<string, unknown>,
  nodes: LayoutNode[],
) {
  for (const node of nodes) node.size = { px: TITLEBAR_HEIGHT + ROW[node.id!] };
  writeFileSync(
    file,
    JSON.stringify({ ...document, titlebar: "none", traffic_lights: TRAFFIC_LIGHTS }, null, 2),
  );
  appendFileSync(file, "\n");
}

export function runTitlebarHeight(argv: string[]): number {
  const rootIndex = argv.indexOf("--root");
  const root = resolve(rootIndex >= 0 ? (argv[rootIndex + 1] ?? "") : DEFAULT_ROOT);
  if (!existsSync(join(root, "layouts")))
    throw new Error(`titlebar-height: missing ${root}/layouts; run vp run deploy first`);
  const checkOnly = argv.includes("--check");
  let bad = false;
  for (const file of layoutTargets(root, argv.includes("--write-live"))) {
    const { document, nodes, actual, mismatch } = checkLayout(file);
    bad ||= mismatch;
    if (!checkOnly) repairLayout(file, document, nodes);
    console.log(file, actual, mismatch ? "mismatch" : "ok");
  }
  console.log(
    "not controlled:",
    Object.entries(OTHER)
      .map(([key, value]) => `${key} (${value})`)
      .join(", "),
  );
  return checkOnly && bad ? 1 : 0;
}

if (import.meta.main) {
  try {
    process.exitCode = runTitlebarHeight(process.argv.slice(2));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
