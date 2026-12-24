import {
  DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT,
  DIFF_VIEWER__MAX_LINE_COUNT,
  DIFF_VIEWER__TAB_WIDTH_CHARACTER_COUNT,
  DIFF_VIEWER__UNTRACKED_PREVIEW_MAX_LINE_COUNT,
} from "@/settings/system-settings/diff-viewer";

const DIFF_HEADER = "diff --git ";
const BLANK = " ";

export const DIFF_ROW_KIND = {
  file: "F",
  hunk: "@",
  added: "+",
  removed: "-",
  context: " ",
  plain: "",
} as const;

export type DiffRow = { kind: string; number?: number; text: string };
export type DiffLinesOptions = { files?: boolean; max?: number };
export type UntrackedPreview = { paths: string[]; omitted: number };

const untab = (text: string): string =>
  text.replace(/[^\t]*\t/g, (chunk) =>
    chunk
      .slice(0, -1)
      .padEnd(
        chunk.length -
          1 -
          ((chunk.length - 1) % DIFF_VIEWER__TAB_WIDTH_CHARACTER_COUNT) +
          DIFF_VIEWER__TAB_WIDTH_CHARACTER_COUNT,
      ),
  );

function diffFileLabel(line: string): string {
  const header = line.slice(DIFF_HEADER.length);
  const quoted = /^"a\/((?:\\.|[^"\\])*)" "b\/((?:\\.|[^"\\])*)"$/.exec(header);
  if (quoted && quoted[1] === quoted[2]) return `"${quoted[2]}"`;
  if (header.startsWith("a/")) {
    for (let i = header.indexOf(" b/"); i !== -1; i = header.indexOf(" b/", i + 1)) {
      if (header.slice(2, i) === header.slice(i + 3)) return header.slice(i + 3);
    }
  }
  return header;
}

export function diffRows(lines: string[]): DiffRow[] {
  let old = 0,
    next = 0;
  return lines.map((line): DiffRow => {
    if (line.startsWith(DIFF_HEADER))
      return { kind: DIFF_ROW_KIND.file, text: diffFileLabel(line) };
    const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (match) {
      old = +match[1];
      next = +match[2];
      return { kind: DIFF_ROW_KIND.hunk, text: line };
    }
    const kind = line[0];
    if (kind === DIFF_ROW_KIND.removed)
      return { kind, number: old++, text: untab(line.slice(1)) || BLANK };
    if (kind === DIFF_ROW_KIND.added)
      return { kind, number: next++, text: untab(line.slice(1)) || BLANK };
    if (kind === DIFF_ROW_KIND.context) {
      old++;
      return { kind, number: next++, text: untab(line.slice(1)) || BLANK };
    }
    return { kind: DIFF_ROW_KIND.plain, text: line };
  });
}

const clipLine = (line: string): string =>
  line.length > DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT
    ? line.slice(0, DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT) + "…"
    : line;

function* textLines(text: string): Generator<string> {
  let start = 0;
  for (let end = text.indexOf("\n"); end >= 0; end = text.indexOf("\n", start)) {
    yield text.slice(start, end);
    start = end + 1;
  }
  if (start === 0 || start < text.length) yield text.slice(start);
}

function boundedLines(out: string[], max: number): string[] {
  if (!out.length) return ["No text diff available"];
  return out.length > max ? [...out.slice(0, max), `… diff cut at ${max} lines`] : out;
}

export function diffLines(
  stdout: string,
  { files = false, max = DIFF_VIEWER__MAX_LINE_COUNT }: DiffLinesOptions = {},
): string[] {
  const out: string[] = [];
  let inHunk = false;
  for (const l of textLines(stdout)) {
    if (l.startsWith(DIFF_HEADER)) {
      inHunk = false;
      if (files) out.push(l);
      continue;
    }
    if (l.startsWith("@@")) inHunk = true;
    if (inHunk) out.push(clipLine(l));
    else if (/^(Binary files|GIT binary patch)/.test(l)) out.push("Binary file · no text diff");
    if (out.length > max) break;
  }
  return boundedLines(out, max);
}

export function untrackedPreview(paths: string[]): UntrackedPreview {
  return {
    paths: paths.slice(0, DIFF_VIEWER__UNTRACKED_PREVIEW_MAX_LINE_COUNT),
    omitted: Math.max(0, paths.length - DIFF_VIEWER__UNTRACKED_PREVIEW_MAX_LINE_COUNT),
  };
}
