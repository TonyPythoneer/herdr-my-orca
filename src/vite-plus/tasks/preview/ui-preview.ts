import { existsSync, mkdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { installPreviewHost, PREVIEW_THEME } from "./host.js";
import { PreviewCapture, type PreviewEntry } from "./capture.js";
import { SvgRenderer } from "./svg.js";
import { galleryHtml, type GalleryEntry } from "./gallery.js";

const PREVIEW_OUTPUT_DIR = "artifacts/ui-preview";

function assertOutputRoot(root: string): void {
  const parent = resolve(root, dirname(PREVIEW_OUTPUT_DIR));
  if (existsSync(parent) && relative(realpathSync(root), realpathSync(parent)).startsWith(".."))
    throw new Error(`${dirname(PREVIEW_OUTPUT_DIR)} resolves outside the repository`);
}

function insideOutput(root: string, file: string): string {
  const output = resolve(root, PREVIEW_OUTPUT_DIR);
  const target = resolve(output, file);
  if (relative(output, target).startsWith(".."))
    throw new Error(`refusing to write outside ${PREVIEW_OUTPUT_DIR}: ${file}`);
  return target;
}

async function captureEntries(root: string): Promise<PreviewEntry[]> {
  const capture = new PreviewCapture(root);
  const apps: PreviewEntry[] = [];
  for (const page of capture.mainPages()) apps.push(await capture.appEntry(page));
  const { entries, surfaces } = await capture.panelEntries();
  return [...apps, ...entries, ...surfaces];
}

function writeGallery(root: string, entries: GalleryEntry[]): void {
  assertOutputRoot(root);
  const staging = resolve(root, `${PREVIEW_OUTPUT_DIR}.partial`);
  rmSync(staging, { recursive: true, force: true });
  const write = (file: string, text: string) => {
    const target = join(
      staging,
      relative(resolve(root, PREVIEW_OUTPUT_DIR), insideOutput(root, file)),
    );
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  };
  for (const entry of entries) write(entry.file, entry.svg);
  const catalog = entries.map(({ svg: _svg, ...entry }) => entry);
  write(
    "catalog.json",
    `${JSON.stringify({ viewport: { width: 1440, height: 900 }, theme: PREVIEW_THEME, entries: catalog }, null, 2)}\n`,
  );
  write("index.html", galleryHtml(entries));
  rmSync(resolve(root, PREVIEW_OUTPUT_DIR), { recursive: true, force: true });
  renameSync(staging, resolve(root, PREVIEW_OUTPUT_DIR));
}

async function generatePreview(root: string): Promise<GalleryEntry[]> {
  installPreviewHost();
  const ignore = () => undefined;
  process.on("unhandledRejection", ignore);
  const silenced = { log: console.log, warn: console.warn, error: console.error };
  console.log = console.warn = console.error = () => {};
  let captured: PreviewEntry[];
  try {
    captured = await captureEntries(root);
  } finally {
    Object.assign(console, silenced);
  }
  const renderer = new SvgRenderer(root);
  const entries: GalleryEntry[] = captured.map((entry) => {
    const rendered = renderer.render(entry.frame, PREVIEW_THEME.canvas ?? PREVIEW_THEME.background);
    const { frame: _frame, ...rest } = entry;
    return {
      ...rest,
      file: `${entry.id}.svg`,
      svg: rendered.svg,
      width: rendered.width,
      height: rendered.height,
      components: rendered.components,
    };
  });
  const failed = entries.filter((entry) => entry.status === "failed");
  if (failed.length)
    throw new Error(
      `${failed.map((entry) => `${entry.id}: ${entry.limits.join(" | ")}`).join("\n")}\nthe previous gallery was kept`,
    );
  writeGallery(root, entries);
  return entries;
}

function previewSummary(entries: GalleryEntry[]): string {
  const count = (group: string) => entries.filter((entry) => entry.group === group).length;
  const partial = entries.filter((entry) => entry.status === "partial").length;
  return [
    `${PREVIEW_OUTPUT_DIR}/index.html`,
    `${count("app")} app views, ${count("panel")} panels, ${count("surface")} surfaces${partial ? `, ${partial} partial` : ""}`,
  ].join("\n");
}

if (import.meta.main) {
  try {
    if (process.argv.length > 2) throw new Error("vp run ui-preview takes no arguments");
    const root = fileURLToPath(new URL("../../../../", import.meta.url));
    console.log(previewSummary(await generatePreview(root)));
    process.exit(0);
  } catch (error) {
    console.error(`ui-preview: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
