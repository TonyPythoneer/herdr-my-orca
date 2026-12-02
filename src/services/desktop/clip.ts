import { exec } from "herdr";
import type { Context } from "gpui-kit";

type ClipboardContext = Partial<Pick<Context, "write_to_clipboard">>;

const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const REVEAL_LABEL = "reveal";
const REVEAL_DIRECTORY_FLAG = "1";
const REVEAL_FILE_FLAG = "0";
const PARENT_DIRECTORY = /\/[^/]*$/;

const COPY_SCRIPT =
  'if command -v wl-copy >/dev/null 2>&1; then printf %s "$1" | wl-copy -n >/dev/null 2>&1; ' +
  'elif command -v xclip >/dev/null 2>&1; then printf %s "$1" | xclip -selection clipboard >/dev/null 2>&1; ' +
  'elif command -v pbcopy >/dev/null 2>&1; then printf %s "$1" | pbcopy >/dev/null 2>&1; ' +
  'elif command -v powershell.exe >/dev/null 2>&1; then printf %s "$1" | powershell.exe -NoProfile -Command "$input | Set-Clipboard" >/dev/null 2>&1; fi';

const REVEAL_SCRIPT =
  'if [ "$(uname)" = Darwin ]; then if [ "$2" = 1 ]; then open "$1"; else open -R "$1"; fi; ' +
  'elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$3"; ' +
  'elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe "$3"; fi >/dev/null 2>&1 &';

export function copyText(value: unknown, cx?: ClipboardContext): void {
  const text = typeof value === "string" ? value : String(value ?? "");
  if (!text) return;
  try {
    if (typeof cx?.write_to_clipboard === "function") {
      cx.write_to_clipboard(text);
      return;
    }
  } catch {}
  try {
    const writer: unknown = Reflect.get(globalThis, "__clipboard_write_text");
    if (typeof writer === "function") {
      writer.call(globalThis, text);
      return;
    }
  } catch {}
  exec(SHELL, [SHELL_SCRIPT_FLAG, COPY_SCRIPT, COPY_LABEL, text]).catch(() => {});
}

export function reveal(path: string, isDir = false): void {
  const dir = isDir ? path : path.replace(PARENT_DIRECTORY, "") || path;
  exec(SHELL, [
    SHELL_SCRIPT_FLAG,
    REVEAL_SCRIPT,
    REVEAL_LABEL,
    path,
    isDir ? REVEAL_DIRECTORY_FLAG : REVEAL_FILE_FLAG,
    dir,
  ]).catch(() => {});
}
