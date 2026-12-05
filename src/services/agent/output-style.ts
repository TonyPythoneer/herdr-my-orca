import { exec, home, readTextFile, writeTextFile } from "herdr";

export const styleDir = () => `${home()}/.claude/output-styles`;
export const isValidOutputStyleName = (name: string): boolean => /^[\w-]+$/.test(name);
export const styleTemplate = (name: string): string =>
  `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;

export async function listCustomOutputStyles(): Promise<string[]> {
  const { stdout } = await exec("ls", [styleDir()]).catch(() => ({ stdout: "" }));
  return stdout
    .split("\n")
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.slice(0, -3));
}

export async function ensureOutputStyleFile(name: string): Promise<void> {
  const file = `${styleDir()}/${name}.md`;
  if ((await readTextFile(file).catch(() => null)) === null) {
    await exec("mkdir", ["-p", styleDir()]);
    await writeTextFile(file, styleTemplate(name), null);
  }
}
