type ProviderExecResult = { code: number; stdout?: string };
export type ProviderExec = (
  command: string,
  args: string[],
  options?: { timeout?: number },
) => Promise<ProviderExecResult>;
export type ProviderWriteServices = {
  appHome: string | (() => string);
  exec: ProviderExec;
  writeTextFile: (path: string, text: string, expected: string | null) => Promise<unknown>;
};

export const PROVIDER_FILE = "model-providers.json";

async function requireMode(
  exec: ProviderExec,
  mode: string,
  path: string,
  message: string,
): Promise<void> {
  const result = await exec("chmod", [mode, path]);
  if (result?.code !== 0) throw new Error(message);
}

const PROVIDER_CHANGED_ERROR = "Provider file changed or could not be installed.";

export async function writeProviderFile(
  { appHome, exec, writeTextFile }: ProviderWriteServices,
  text: string,
  expected?: string | null,
): Promise<void> {
  const home = typeof appHome === "function" ? appHome() : appHome;
  const file = `${home}/${PROVIDER_FILE}`;
  if (expected != null) await requireMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
  try {
    await writeTextFile(file, text, expected ?? null);
  } catch {
    throw new Error(PROVIDER_CHANGED_ERROR);
  }
  await requireMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
}
