export type LitellmExec = (
  command: string,
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;
export type LitellmHandler = (
  command: string,
  args: string[],
) => { code: number; stdout?: string; stderr?: string };
type LitellmGlobals = typeof globalThis & {
  __herdrExec?: LitellmExec;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string) => Promise<null>;
};

export const litellmGlobals = globalThis as LitellmGlobals;
export const LITELLM_SETTINGS_PATH = "/home/model-gateway.json";
export const litellmCalls: Array<{ command: string; args: string[] }> = [];
export const litellmFiles = new Map<string, string>();
export const litellmRejectingReads = new Set<string>();

export const litellmOk = (stdout = "") => ({ code: 0, stdout, stderr: "" });

export function litellmModels(...ids: string[]) {
  return { code: 0, stdout: `${JSON.stringify({ data: ids.map((id) => ({ id })) })}\n200` };
}

export function resetLitellmHarness(): void {
  litellmCalls.length = 0;
  litellmFiles.clear();
  litellmRejectingReads.clear();
  delete litellmGlobals.__herdrExec;
  delete litellmGlobals.__herdrReadTextFile;
  delete litellmGlobals.__herdrWriteTextFile;
}

export function savedLitellmSettings(value: unknown): void {
  litellmFiles.clear();
  litellmFiles.set(LITELLM_SETTINGS_PATH, JSON.stringify(value));
}

export function replaceLitellmFiles(entries: Iterable<[string, string]>): void {
  litellmFiles.clear();
  for (const [path, text] of entries) litellmFiles.set(path, text);
}

export function fakeLitellmCurlHost(
  curl: (args: string[]) => { code: number; stdout: string },
): void {
  litellmGlobals.__herdrExec = async (command, args) => {
    litellmCalls.push({ command, args });
    if (command === "mktemp") return litellmOk("/home/.litellm-check.1\n");
    if (command === "curl") return { ...curl(args), stderr: "" };
    if (command === "sh") return litellmOk("");
    if (command === "mv") {
      litellmFiles.set(args[1], litellmFiles.get(args[0]) ?? "");
      litellmFiles.delete(args[0]);
      return litellmOk();
    }
    return litellmOk();
  };
  litellmGlobals.__herdrReadTextFile = async (path) => litellmFiles.get(path) ?? null;
  litellmGlobals.__herdrWriteTextFile = async (path, text) => {
    litellmFiles.set(path, text);
    return null;
  };
}

export function fakeLitellmHandlerHost(handler: LitellmHandler): void {
  litellmGlobals.__herdrExec = async (command, args) => {
    litellmCalls.push({ command, args });
    const result = handler(command, args);
    return { code: result.code, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
  };
  litellmGlobals.__herdrReadTextFile = async (path) => {
    if (litellmRejectingReads.has(path)) throw new Error("unreadable");
    return litellmFiles.get(path) ?? null;
  };
  litellmGlobals.__herdrWriteTextFile = async (path, text) => {
    litellmFiles.set(path, text);
    return null;
  };
}

export const litellmBaseHandler: LitellmHandler = (command, args) => {
  if (command === "mktemp") return litellmOk("/home/.litellm-check.1\n");
  if (command === "mv") {
    litellmFiles.set(args[1], litellmFiles.get(args[0]) ?? "");
    litellmFiles.delete(args[0]);
    return litellmOk();
  }
  return litellmOk();
};
