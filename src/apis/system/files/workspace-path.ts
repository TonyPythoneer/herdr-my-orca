export type WorkspaceTarget = { cwd: string; on?: unknown; space: unknown };

export type ExecResult = { code: number; stdout?: string; stderr?: string };

export type ShellExec = (
  file: string,
  args: readonly string[],
  options?: { on?: unknown },
) => Promise<ExecResult>;

export const sameWorkspace = (target: WorkspaceTarget, current: unknown): boolean =>
  JSON.stringify({ cwd: target.cwd, on: target.on, space: target.space }) ===
  JSON.stringify(current);

export const hasUnsafePart = (relative: string): boolean =>
  relative.split("/").some((part) => !part || part === "." || part === "..");
