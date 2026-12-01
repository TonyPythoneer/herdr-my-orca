import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { exec, run } from "herdr";
import { AGENT } from "../../config/definitions/agent-catalog.js";
import {
  SESSION_HISTORY__HEAD_BYTES,
  SESSION_HISTORY__SCAN_COUNT,
  SESSION_HISTORY__SCAN_TIMEOUT_MS,
  SESSION_HISTORY__TAIL_BYTES,
} from "../../config/system-settings/session-history.js";

const ROLE = { user: "user", assistant: "assistant" } as const;
type Role = (typeof ROLE)[keyof typeof ROLE];
const TITLE_SOURCE = { user: "user", auto: "auto" } as const;
type TitleSource = (typeof TITLE_SOURCE)[keyof typeof TITLE_SOURCE];
type Title = { title: string; source: TitleSource; at: number | null };
const RECORD = {
  session: "session",
  sessionInfo: "session_info",
  title: "title",
  titleChange: "title_change",
  message: "message",
  modelChange: "model_change",
} as const;
const OMP_LABEL = "OMP";
export type Preview = { role: Role; text: string };
export type Session = {
  id: string;
  path: string;
  cwd: string | null;
  title: string;
  model: string | null;
  updatedAt: number | null;
  preview: Preview | null;
};

export function resumeOmpSession(session: Pick<Session, "path" | "cwd">): void {
  const args: { argv: string[]; folder?: string } = {
    argv: [AGENT.omp, "--resume=" + session.path],
  };

  if (session.cwd) args.folder = session.cwd;
  run(HERDR__COMMAND_ID.terminalOpen, args);
}
type SessionRecord = {
  type?: string;
  id?: string;
  cwd?: string;
  timestamp?: string;
  source?: string;
  titleSource?: string;
  title?: string;
  name?: string;
  v?: number;
  updatedAt?: string;
  model?: string;
  modelId?: string;
  message?: Message;
};
type Message = { role?: string; content?: unknown; model?: string };
type ScanState = {
  sessionId: string;
  cwd: string | null;
  named: { title: string; source: TitleSource; at: number | null } | null;
  model: string | null;
  createdAt: number | null;
  updatedAt: number | null;
  firstUserMessageTitle: string | null;
  preview: Preview | null;
};

const OMP_LIST =
  'root="${OMP_CODING_AGENT_DIR:-${PI_CODING_AGENT_DIR:-$HOME/.omp/agent}}"; ' +
  'case "$root" in */sessions) ;; *) root="$root/sessions" ;; esac; ' +
  `ls -1t "$root"/*/*.jsonl 2>/dev/null | head -n ${SESSION_HISTORY__SCAN_COUNT}`;

const OMP_READ = `head -c ${SESSION_HISTORY__HEAD_BYTES} "$1"; printf "\\n"; tail -c ${SESSION_HISTORY__TAIL_BYTES} "$1" | tail -n 2`;

function sessionIdFromFileName(fileName: string): string {
  const name = fileName.replace(/\.jsonl$/, "");
  const match = name.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  return match ? match[0] : name;
}

function partText(part: unknown): string {
  if (typeof part === "string") return part;
  if (part === null || (typeof part !== "object" && typeof part !== "function")) return "";
  return "text" in part && typeof part.text === "string" ? part.text : "";
}
function messageText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content.map(partText).join(" ").trim();
}

const TITLE_RECORD_TYPES = new Set<string>([
  RECORD.session,
  RECORD.sessionInfo,
  RECORD.title,
  RECORD.titleChange,
]);

function titleSourceOf(record: SessionRecord): TitleSource | null {
  if (record.type === RECORD.sessionInfo) return TITLE_SOURCE.user;
  const raw = record.source ?? record.titleSource;
  if (raw === undefined) return TITLE_SOURCE.auto;
  return raw === TITLE_SOURCE.user || raw === TITLE_SOURCE.auto ? raw : null;
}

function titleCandidate(record: SessionRecord): Title | null {
  if (!TITLE_RECORD_TYPES.has(record.type ?? "")) return null;
  if (record.type === RECORD.title && record.v !== 1) return null;
  const value = String(
    (record.type === RECORD.sessionInfo ? record.name : record.title) ?? "",
  ).trim();
  const source = titleSourceOf(record);
  if (!value || source === null) return null;
  const stamp = record.type === RECORD.title ? record.updatedAt : record.timestamp;
  const parsed = stamp ? Date.parse(stamp) : NaN;
  return { title: value, source, at: Number.isFinite(parsed) ? parsed : null };
}

function foldTitle(current: Title | null, record: SessionRecord): Title | null {
  const next = titleCandidate(record);
  if (!next) return current;
  if (current?.source === TITLE_SOURCE.user && next.source !== TITLE_SOURCE.user) return current;
  if (
    current?.source === next.source &&
    current.at !== null &&
    next.at !== null &&
    next.at < current.at
  )
    return current;
  return next;
}

function foldTimeline(
  acc: Pick<ScanState, "createdAt" | "updatedAt">,
  timestamp: string | undefined,
): void {
  const parsed = timestamp ? Date.parse(timestamp) : NaN;
  if (!Number.isFinite(parsed)) return;
  if (acc.createdAt === null || parsed < acc.createdAt) acc.createdAt = parsed;
  if (acc.updatedAt === null || parsed > acc.updatedAt) acc.updatedAt = parsed;
}

function foldSessionRecord(acc: Pick<ScanState, "sessionId" | "cwd">, record: SessionRecord): void {
  if (typeof record.id === "string" && record.id.trim()) acc.sessionId = record.id.trim();
  if (acc.cwd === null && typeof record.cwd === "string" && record.cwd.trim())
    acc.cwd = record.cwd.trim();
}

function foldMessage(
  acc: Pick<ScanState, "firstUserMessageTitle" | "model" | "preview">,
  message: Message,
): void {
  const role = message.role;
  if (role !== ROLE.user && role !== ROLE.assistant) return;
  const text = messageText(message.content);
  if (role === ROLE.user) acc.firstUserMessageTitle ??= text;
  else acc.model = message.model || acc.model;
  if (text) acc.preview = { role, text };
}

function foldRecord(acc: ScanState, record: SessionRecord): void {
  foldTimeline(acc, record.timestamp);
  acc.named = foldTitle(acc.named, record);
  if (record.type === RECORD.session) foldSessionRecord(acc, record);
  else if (record.type === RECORD.modelChange)
    acc.model = record.modelId || record.model || acc.model;
  else if (record.type === RECORD.message && record.message) foldMessage(acc, record.message);
}

function parseRecordLine(line: string): SessionRecord | null {
  if (line.charAt(0) !== "{") return null;
  try {
    const record: SessionRecord | null = JSON.parse(line);
    return record && typeof record === "object" ? record : null;
  } catch {
    return null;
  }
}

function parseOmpSession(path: string, content: string): Session {
  const fileName = path.slice(path.lastIndexOf("/") + 1);
  const acc: ScanState = {
    sessionId: sessionIdFromFileName(fileName),
    cwd: null,
    named: null,
    model: null,
    createdAt: null,
    updatedAt: null,
    firstUserMessageTitle: null,
    preview: null,
  };
  for (const line of content.split("\n")) {
    const record = parseRecordLine(line);
    if (record) foldRecord(acc, record);
  }
  return {
    id: acc.sessionId,
    path,
    cwd: acc.cwd,
    title:
      acc.named?.title || acc.firstUserMessageTitle || `${OMP_LABEL} ${acc.sessionId.slice(0, 8)}`,
    model: typeof acc.model === "string" ? acc.model : null,
    updatedAt: acc.updatedAt ?? acc.createdAt,
    preview: acc.preview,
  };
}

export async function scanSessionHistory(): Promise<Session[]> {
  const listing = await exec("sh", ["-c", OMP_LIST], {
    timeout: SESSION_HISTORY__SCAN_TIMEOUT_MS,
  });
  const paths = listing.stdout.split("\n").filter(Boolean).slice(0, SESSION_HISTORY__SCAN_COUNT);
  const contents = await Promise.all(
    paths.map(async (path): Promise<[string, string]> => {
      try {
        const read = await exec("sh", ["-c", OMP_READ, "read", path], {
          timeout: SESSION_HISTORY__SCAN_TIMEOUT_MS,
        });
        return [path, read.stdout];
      } catch {
        return [path, ""];
      }
    }),
  );
  return contents
    .map(([path, content]) => parseOmpSession(path, content))
    .sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0));
}
