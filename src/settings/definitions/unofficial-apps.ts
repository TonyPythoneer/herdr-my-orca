import {
  DEEPAI_CODE__APP_ID,
  DEEPAI_CODE__TERMINAL_LABEL,
} from "@/settings/definitions/deepai-code";
import { FREEBUFF__APP_ID, FREEBUFF__TERMINAL_LABEL } from "@/settings/definitions/freebuff";

export type UnofficialApp = { key: string; name: string; subcommand?: string };

export const UNOFFICIAL_APPS: UnofficialApp[] = [
  { key: FREEBUFF__APP_ID, name: FREEBUFF__TERMINAL_LABEL },
  { key: DEEPAI_CODE__APP_ID, name: DEEPAI_CODE__TERMINAL_LABEL, subcommand: "chat" },
];

const SHELL_COMMAND_FLAG = /^-[a-z]*c[a-z]*$/i;
const MAX_COMMAND_WORDS_INPUT = 4096;
const COMMAND_SEPARATOR = /[\s"'`;|&()<>]/;
type CommandWord = { word: string; argumentIndex: number; wordIndex: number };
type CommandNext = Pick<CommandWord, "argumentIndex" | "wordIndex">;
type Executable = { name: string; next: string | undefined };

function base(word: unknown): string {
  return (
    String(word ?? "")
      .split(/[\\/]/)
      .pop() ?? ""
  );
}

function commandWords(text: unknown, argumentIndex: number): CommandWord[] {
  if (typeof text !== "string") return [];
  const truncated = text.length > MAX_COMMAND_WORDS_INPUT;
  const prefix = text.slice(0, MAX_COMMAND_WORDS_INPUT);
  const words = prefix.split(/[\s"'`;|&()<>]+/).filter(Boolean);
  if (
    truncated &&
    !COMMAND_SEPARATOR.test(prefix[prefix.length - 1] ?? "") &&
    !COMMAND_SEPARATOR.test(text[MAX_COMMAND_WORDS_INPUT])
  )
    words.pop();
  return words.map((word, wordIndex) => ({ word, argumentIndex, wordIndex }));
}

function commandNextMatches(next: CommandNext | null, current: CommandWord): boolean {
  return Boolean(
    next &&
    ((current.argumentIndex === next.argumentIndex && current.wordIndex > next.wordIndex) ||
      current.argumentIndex === next.argumentIndex + 1),
  );
}

function commandNextExpired(next: CommandNext | null, current: CommandWord): boolean {
  return Boolean(next && current.argumentIndex > next.argumentIndex + 1);
}

function executable(flat: CommandWord[], index: number): Executable {
  return { name: base(flat[index].word), next: flat[index + 1]?.word };
}

function leadingExecutables(flat: CommandWord[]): Executable[] {
  const first = executable(flat, 0);
  if (first.name !== "node" || !flat[1]) return [first];
  return [first, { name: base(flat[1].word).replace(/\.js$/, ""), next: flat[2]?.word }];
}

function executableWords(argv: unknown): Executable[] {
  const flat = (Array.isArray(argv) ? argv : []).flatMap((item: unknown, argumentIndex: number) =>
    commandWords(item, argumentIndex),
  );
  if (!flat.length) return [];
  const words = leadingExecutables(flat);
  let commandNext: CommandNext | null = null;
  for (let i = 0; i < flat.length; i++) {
    const current = flat[i];
    const { word, argumentIndex, wordIndex } = current;
    if (commandNextMatches(commandNext, current)) {
      words.push(executable(flat, i));
      commandNext = null;
    }
    if (commandNextExpired(commandNext, current)) commandNext = null;
    if (SHELL_COMMAND_FLAG.test(word)) {
      commandNext = { argumentIndex, wordIndex };
      continue;
    }
    if (!["exec", "command", "env"].includes(word)) continue;
    let k = i + 1;
    while (flat[k] && /^[A-Za-z_][A-Za-z0-9_]*=/.test(flat[k].word)) k++;
    if (flat[k]) words.push(executable(flat, k));
  }
  return words;
}

export function matchUnofficialApp(
  argv: unknown,
  apps: UnofficialApp[] = UNOFFICIAL_APPS,
): UnofficialApp | null {
  const words = executableWords(argv);
  return (
    apps.find((a) =>
      words.some((w) => w.name === a.key && (!a.subcommand || w.next === a.subcommand)),
    ) ?? null
  );
}

export function unofficialByTerminal(
  list: Record<string, unknown>[] | null | undefined,
  apps: UnofficialApp[] = UNOFFICIAL_APPS,
): Map<unknown, UnofficialApp> {
  const byTerminal = new Map<unknown, UnofficialApp>();
  for (const term of list ?? []) {
    const app = matchUnofficialApp(term?.argv, apps);
    if (app) byTerminal.set(term.address, app);
  }
  return byTerminal;
}
